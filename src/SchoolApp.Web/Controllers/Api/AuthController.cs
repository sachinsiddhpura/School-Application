using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using SchoolApp.Domain;
using SchoolApp.Domain.Entities;
using SchoolApp.Web.Auth;
using SchoolApp.Web.Dtos;

namespace SchoolApp.Web.Controllers.Api;

[ApiController]
[Route("api/auth")]
[EnableRateLimiting("auth")]
public class AuthController : ControllerBase
{
    private readonly UserManager<ApplicationUser> _users;
    private readonly JwtTokenService _jwt;

    public AuthController(UserManager<ApplicationUser> users, JwtTokenService jwt)
    {
        _users = users;
        _jwt = jwt;
    }

    /// <summary>Public self-registration always creates an Applicant account. Staff accounts
    /// (officer / head office / admin) are created separately by an administrator.</summary>
    [HttpPost("register")]
    public async Task<ActionResult<AuthResponse>> Register(RegisterRequest req)
    {
        if (await _users.FindByEmailAsync(req.Email) is not null)
            return Conflict(new { error = "An account with this email already exists." });

        var user = new ApplicationUser
        {
            UserName = req.Email,
            Email = req.Email,
            FullName = req.FullName,
            PhoneNumber = req.Mobile,
            Role = AppRole.Applicant
        };
        var result = await _users.CreateAsync(user, req.Password);
        if (!result.Succeeded)
            return BadRequest(new { errors = result.Errors.Select(e => e.Description) });

        await _users.AddToRoleAsync(user, AppRole.Applicant.ToString());
        return Ok(new AuthResponse(_jwt.CreateToken(user), user.Id, user.FullName, user.Email!, user.Role, user.DistrictId, user.OfficeCode));
    }

    [HttpPost("login")]
    public async Task<ActionResult<AuthResponse>> Login(LoginRequest req)
    {
        var user = await _users.FindByEmailAsync(req.Email);
        if (user is null)
            return Unauthorized(new { error = "Invalid email or password." });

        // Checked before the password so an admin-disabled account (locked out until
        // DateTimeOffset.MaxValue by UsersController.ToggleLock) never gets a fresh attempt counted
        // against it, and a brute-force lockout from repeated bad guesses below is itself enforced
        // here on the next attempt. The two share the same LockoutEnd mechanism, told apart only by
        // whether it's the sentinel "forever" value, so the message can stay accurate for each.
        if (await _users.IsLockedOutAsync(user))
        {
            var until = await _users.GetLockoutEndDateAsync(user);
            var msg = until == DateTimeOffset.MaxValue
                ? "This account has been disabled by an administrator."
                : "Too many failed attempts. This account is temporarily locked - please try again later.";
            return Unauthorized(new { error = msg });
        }

        if (!await _users.CheckPasswordAsync(user, req.Password))
        {
            // Without this, IsLockedOutAsync above could never go true - CheckPasswordAsync alone
            // (unlike SignInManager.CheckPasswordSignInAsync) does not track failed attempts, so
            // login had no brute-force protection at all despite the lockout check already present.
            await _users.AccessFailedAsync(user);
            return Unauthorized(new { error = "Invalid email or password." });
        }
        await _users.ResetAccessFailedCountAsync(user);

        return Ok(new AuthResponse(_jwt.CreateToken(user), user.Id, user.FullName, user.Email!, user.Role, user.DistrictId, user.OfficeCode));
    }
}
