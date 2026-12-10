using System.Text;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using SchoolApp.Domain.Entities;
using SchoolApp.Infrastructure;
using SchoolApp.Infrastructure.Storage;
using SchoolApp.Web.Auth;
using SchoolApp.Web.Seed;

var builder = WebApplication.CreateBuilder(args);

var connectionString = builder.Configuration.GetConnectionString("Default")
    ?? throw new InvalidOperationException("Missing ConnectionStrings:Default");

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseMySql(connectionString, ServerVersion.AutoDetect(connectionString)));

builder.Services
    .AddIdentityCore<ApplicationUser>(o =>
    {
        // Matches the complexity the registration form already advertises (auth.js's RX.password) -
        // enforcing it only client-side would let a direct API call create a weak-password account.
        o.Password.RequiredLength = 8;
        o.Password.RequireNonAlphanumeric = true;
        o.Password.RequireUppercase = true;
        o.Password.RequireLowercase = true;
        o.Password.RequireDigit = true;
        o.User.RequireUniqueEmail = true;
        // Brute-force protection for login (see AuthController.Login's AccessFailedAsync/
        // ResetAccessFailedCountAsync calls, which is what actually counts attempts - these options
        // alone are inert without that).
        o.Lockout.AllowedForNewUsers = true;
        o.Lockout.MaxFailedAccessAttempts = 5;
        o.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(15);
    })
    .AddRoles<IdentityRole<Guid>>()
    .AddEntityFrameworkStores<AppDbContext>()
    .AddSignInManager();

builder.Services.Configure<JwtOptions>(builder.Configuration.GetSection("Jwt"));
builder.Services.Configure<S3DocumentStorageOptions>(builder.Configuration.GetSection("DocumentStorage"));
builder.Services.Configure<LocalFileStorageOptions>(builder.Configuration.GetSection("DocumentStorage"));
builder.Services.AddSingleton<JwtTokenService>();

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

var jwt = builder.Configuration.GetSection("Jwt").Get<JwtOptions>() ?? new JwtOptions();
builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
})
.AddJwtBearer(options =>
{
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true,
        ValidIssuer = jwt.Issuer,
        ValidateAudience = true,
        ValidAudience = jwt.Audience,
        ValidateIssuerSigningKey = true,
        IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt.SigningKey)),
        ValidateLifetime = true,
        ClockSkew = TimeSpan.FromMinutes(1)
    };
});
builder.Services.AddAuthorization();

// Per-IP throttling on login/register (see AuthController's [EnableRateLimiting("auth")]) - a
// second layer in front of the per-account lockout above, since that only engages once an
// attacker has guessed which emails exist; this limits the guessing itself, including against
// accounts that don't exist (user enumeration / distributed credential stuffing).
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
    .AddJsonOptions(o => o.JsonSerializerOptions.Converters.Add(new System.Text.Json.Serialization.JsonStringEnumConverter()));
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    db.Database.Migrate();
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
app.UseAuthentication();
app.UseAuthorization();

app.MapControllerRoute(
    name: "default",
    pattern: "{controller=Home}/{action=Index}/{id?}");

app.Run();
