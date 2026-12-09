using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using SchoolApp.Domain;
using SchoolApp.Domain.Entities;
using SchoolApp.Web.Auth;
using SchoolApp.Web.Dtos;

namespace SchoolApp.Web.Controllers.Api;

[ApiController]
[Route("api/auth")]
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
        return Ok(new AuthResponse(_jwt.CreateToken(user), user.Id, user.FullName, user.Email!, user.Role, user.DistrictId, user.OfficeType));
    }

    [HttpPost("login")]
    public async Task<ActionResult<AuthResponse>> Login(LoginRequest req)
    {
        var user = await _users.FindByEmailAsync(req.Email);
        if (user is null || !await _users.CheckPasswordAsync(user, req.Password))
            return Unauthorized(new { error = "Invalid email or password." });
        if (await _users.IsLockedOutAsync(user))
            return Unauthorized(new { error = "This account has been disabled by an administrator." });

        return Ok(new AuthResponse(_jwt.CreateToken(user), user.Id, user.FullName, user.Email!, user.Role, user.DistrictId, user.OfficeType));
    }
}
