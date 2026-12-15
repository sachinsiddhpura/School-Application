using System.Security.Claims;
using System.Text.Encodings.Web;
using Microsoft.AspNetCore.Authentication;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using SchoolApp.Common;
using SchoolApp.Model.Service;

namespace SchoolApp.Web.Auth;

/// <summary>
/// Replaces the JWT bearer handler: builds the same claim set (role, nameidentifier, "districtId",
/// "office", "name") a bearer token used to carry, but reads them from the session cookie-backed
/// ISession instead - see SessionWrapper and AuthController, which writes the session on login.
/// CurrentUserExtensions and every [Authorize(Roles = ...)] attribute keep working unchanged.
/// </summary>
public class SessionAuthenticationHandler : AuthenticationHandler<AuthenticationSchemeOptions>
{
    public const string SchemeName = "Session";

    public SessionAuthenticationHandler(IOptionsMonitor<AuthenticationSchemeOptions> options, ILoggerFactory logger, UrlEncoder encoder)
        : base(options, logger, encoder)
    {
    }

    protected override Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        var session = Context.Session.GetObject<SessionUserModel>(SessionKeys.CurrentUser);
        if (session is null) return Task.FromResult(AuthenticateResult.NoResult());

        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, session.UserId.ToString()),
            new(ClaimTypes.Email, session.Email),
            new("name", session.FullName),
            new(ClaimTypes.Role, session.Role.ToString())
        };
        if (session.DistrictId.HasValue)
            claims.Add(new Claim("districtId", session.DistrictId.Value.ToString()));
        if (!string.IsNullOrEmpty(session.OfficeCode))
            claims.Add(new Claim("office", session.OfficeCode));

        var identity = new ClaimsIdentity(claims, SchemeName);
        var ticket = new AuthenticationTicket(new ClaimsPrincipal(identity), SchemeName);
        return Task.FromResult(AuthenticateResult.Success(ticket));
    }
}
