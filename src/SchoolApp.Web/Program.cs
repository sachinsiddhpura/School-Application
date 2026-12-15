using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.HttpOverrides;
using MySqlConnector;
using SchoolApp.Common;
using SchoolApp.Common.Storage;
using SchoolApp.IService;
using SchoolApp.Service;
using SchoolApp.Web.Auth;
using SchoolApp.Web.Seed;

var builder = WebApplication.CreateBuilder(args);

var rawConnectionString = builder.Configuration.GetConnectionString("Default")
    ?? throw new InvalidOperationException("Missing ConnectionStrings:Default");
// GuidFormat=Char36 matches how the schema stores Guid columns (char(36) text - the same format
// EF Core/Pomelo used before this restructuring) - without it MySqlConnector would read/write
// Guids as raw binary and every query in SchoolApp.Service would silently return nothing.
var mysqlConnectionString = new MySqlConnectionStringBuilder(rawConnectionString) { GuidFormat = MySqlGuidFormat.Char36 }.ConnectionString;
DapperConnection.ConnectionString = mysqlConnectionString;
ErrorLogger.LogDirectory = Path.Combine(builder.Environment.ContentRootPath, "logs");

// IIS sub-application support (e.g. hosted at /SchoolApp instead of the site root) - see
// PathBase's comment in appsettings.json. Must be read before AddSession below, since the
// session cookie has to be scoped to the same path the app is actually served from.
var pathBase = builder.Configuration["PathBase"]?.TrimEnd('/') ?? "";

builder.Services.Configure<LocalFileStorageOptions>(builder.Configuration.GetSection("DocumentStorage"));
builder.Services.Configure<S3DocumentStorageOptions>(builder.Configuration.GetSection("DocumentStorage"));

// "Local" (default, dev): disk-backed storage served by FilesController's signed URLs.
// "S3": GSDC's (or any) S3-compatible bucket, browser talks to it directly via presigned URLs.
if (builder.Configuration["DocumentStorage:Provider"] == "S3")
{
    builder.Services.AddSingleton<IDocumentStorageService, S3DocumentStorageService>();
}
else
{
    builder.Services.AddSingleton<LocalFileDocumentStorageService>();
    builder.Services.AddSingleton<IDocumentStorageService>(sp => sp.GetRequiredService<LocalFileDocumentStorageService>());
}

// ---------- business logic (SchoolApp.Service) ----------
builder.Services.AddScoped<IAccountService, AccountService>();
builder.Services.AddScoped<IUserService, UserService>();
builder.Services.AddScoped<IMasterOptionService, MasterOptionService>();
builder.Services.AddScoped<IDistrictMasterService, DistrictMasterService>();
builder.Services.AddScoped<ITalukaMasterService, TalukaMasterService>();
builder.Services.AddScoped<IVillageMasterService, VillageMasterService>();
builder.Services.AddScoped<IApplicationService, ApplicationService>();
builder.Services.AddScoped<IFileService, FileService>();

// ---------- session (replaces the old JWT bearer scheme - see SessionAuthenticationHandler) ----------
builder.Services.AddDistributedMemoryCache();
builder.Services.AddSession(o =>
{
    o.IdleTimeout = TimeSpan.FromHours(8);
    o.Cookie.HttpOnly = true;
    o.Cookie.IsEssential = true;
    if (pathBase != "")
    {
        o.Cookie.Path = pathBase;
    }
});

// Trust X-Forwarded-For/-Proto from whatever sits in front of Kestrel (IIS's ASP.NET Core Module
// in out-of-process mode, or any other reverse proxy) so RemoteIpAddress/Scheme reflect the real
// client instead of the proxy - the "auth" rate limiter above partitions by RemoteIpAddress, so
// without this every request would look like it came from the proxy and share one bucket.
builder.Services.Configure<ForwardedHeadersOptions>(o =>
{
    o.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    // IIS/the reverse proxy runs on the same host, not through an untrusted network hop, so the
    // default "only trust loopback" restriction would drop its headers - clear it instead of
    // trying to enumerate the proxy's address up front.
    o.KnownNetworks.Clear();
    o.KnownProxies.Clear();
});

builder.Services.AddAuthentication(SessionAuthenticationHandler.SchemeName)
    .AddScheme<AuthenticationSchemeOptions, SessionAuthenticationHandler>(SessionAuthenticationHandler.SchemeName, options => { });
builder.Services.AddAuthorization();

// Per-IP throttling on login/register (see AuthController's [EnableRateLimiting("auth")]) - a
// second layer in front of the per-account lockout in AccountService.LoginAsync, since that only
// engages once an attacker has guessed which emails exist; this limits the guessing itself,
// including against accounts that don't exist (user enumeration / distributed credential stuffing).
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    // Matches every other endpoint's { error: "..." } error shape, which the frontend's api()
    // helper (site.js) already knows how to surface in an alert - without this a 429 has no body,
    // and the user would just see a generic "Something went wrong" instead of the real reason.
    options.OnRejected = async (context, token) =>
    {
        context.HttpContext.Response.ContentType = "application/json";
        await context.HttpContext.Response.WriteAsync(
            "{\"error\":\"Too many attempts. Please wait a minute and try again.\"}", token);
    };
    // Partitioned by caller IP (not a single shared bucket) so one abusive client can't exhaust
    // the quota for everyone else trying to log in.
    options.AddPolicy("auth", httpContext => RateLimitPartition.GetFixedWindowLimiter(
        partitionKey: httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        factory: _ => new FixedWindowRateLimiterOptions { Window = TimeSpan.FromMinutes(1), PermitLimit = 10, QueueLimit = 0 }));
});

builder.Services.AddControllersWithViews()
    .AddJsonOptions(o => o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

var app = builder.Build();

// Must run before anything that reads the scheme/client IP (rate limiting, auth, logging).
app.UseForwardedHeaders();
if (pathBase != "")
{
    app.UsePathBase(pathBase);
}

// CREATE TABLE IF NOT EXISTS for every table (see Seed/schema.sql), then the same demo data as
// before - the Dapper/raw-SQL replacement for EF Core's db.Database.Migrate() + DevSeeder.
await SchemaInitializer.ApplyAsync(app.Environment);
using (var scope = app.Services.CreateScope())
{
    await DevSeeder.SeedAsync(scope.ServiceProvider);
}

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}
else
{
    app.UseExceptionHandler("/Home/Error");
}

// Basic hardening headers on every response - cheap, and safe even behind whatever reverse proxy
// fronts this in production (unlike HTTPS redirection/HSTS, which depend on how TLS is terminated
// there and are left to that deployment's own config instead of being forced here).
app.Use(async (context, next) =>
{
    context.Response.Headers["X-Content-Type-Options"] = "nosniff";
    context.Response.Headers["X-Frame-Options"] = "DENY";
    context.Response.Headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
    await next();
});

app.UseStaticFiles();
app.UseRouting();

app.UseRateLimiter();
// Must run before UseAuthentication(): SessionAuthenticationHandler reads HttpContext.Session.
app.UseSession();
app.UseAuthentication();
app.UseAuthorization();

app.MapControllerRoute(
    name: "default",
    pattern: "{controller=Home}/{action=Index}/{id?}");

app.Run();
