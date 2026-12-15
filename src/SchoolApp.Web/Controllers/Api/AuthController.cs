using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using SchoolApp.Common;
using SchoolApp.IService;
using SchoolApp.Model.Dtos;
using SchoolApp.Model.Service;

namespace SchoolApp.Web.Controllers.Api;

[ApiController]
[Route("api/auth")]
[EnableRateLimiting("auth")]
public class AuthController : ControllerBase
{
    private readonly IAccountService _account;

    public AuthController(IAccountService account)
    {
        _account = account;
    }

    /// <summary>Public self-registration always creates an Applicant account. Staff accounts
    /// (officer / head office / admin) are created separately by an administrator.</summary>
    [HttpPost("register")]
    public async Task<ActionResult<AuthResponse>> Register(RegisterRequest req)
    {
        var result = await _account.RegisterAsync(req);
        if (result.Success) SignIn(result.Value!);
        return this.ToActionResult(result);
    }

    [HttpPost("login")]
    public async Task<ActionResult<AuthResponse>> Login(LoginRequest req)
    {
        var result = await _account.LoginAsync(req);
        if (result.Success) SignIn(result.Value!);
        return this.ToActionResult(result);
    }

    /// <summary>
    /// Actually invalidates the server-side session - unlike the old JWT scheme (where "logout"
    /// was purely client-side, since a bearer token was never sent unless the client chose to), a
    /// session rides on a cookie the browser keeps sending on its own, so the client must call this
    /// to really end it (see site.js's logout handler).
    /// </summary>
    [HttpPost("logout")]
    public IActionResult Logout()
    {
        HttpContext.Session.Clear();
        return NoContent();
    }

    private void SignIn(AuthResponse auth)
        => HttpContext.Session.Set(SessionKeys.CurrentUser, new SessionUserModel
        {
            UserId = auth.UserId,
            FullName = auth.FullName,
            Email = auth.Email,
            Role = auth.Role,
            DistrictId = auth.DistrictId,
            OfficeCode = auth.Office
        });
}
