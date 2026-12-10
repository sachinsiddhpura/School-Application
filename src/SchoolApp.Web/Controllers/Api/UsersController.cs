using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SchoolApp.Domain;
using SchoolApp.Domain.Entities;
using SchoolApp.Infrastructure;
using SchoolApp.Web.Dtos;

namespace SchoolApp.Web.Controllers.Api;

/// <summary>
/// Admin-only user and role management: creating staff accounts (Officer / HeadOffice / Admin),
/// assigning an officer's district + office - which is what grants them approve/reject
/// rights for that district's applications, via ApplicationsController's routing checks - locking
/// an account out, and resetting a password. Applicants self-register through AuthController and
/// are not managed here.
/// </summary>
[ApiController]
[Route("api/admin/users")]
[Authorize(Roles = nameof(AppRole.Admin))]
public class UsersController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly UserManager<ApplicationUser> _users;

    public UsersController(AppDbContext db, UserManager<ApplicationUser> users)
    {
        _db = db;
        _users = users;
    }

    [HttpGet]
    public async Task<ActionResult<List<UserDto>>> List()
    {
        var users = await _db.Users.Include(u => u.District).OrderBy(u => u.Role).ThenBy(u => u.FullName).ToListAsync();
        var result = new List<UserDto>();
        foreach (var u in users)
            result.Add(await ToDto(u));
        return result;
    }

    [HttpPost]
    public async Task<ActionResult<UserDto>> Create(CreateStaffUserRequest req)
    {
        if (req.Role == AppRole.Applicant)
            return BadRequest(new { error = "Applicants self-register; use this to create staff accounts only." });
        if (req.Role == AppRole.Officer && (req.DistrictId is null || string.IsNullOrEmpty(req.Office)))
            return BadRequest(new { error = "An officer needs a district and an office." });
        string? officeCode = null;
        if (req.Role == AppRole.Officer)
        {
            officeCode = await ResolveOfficeCode(req.Office);
            if (officeCode is null) return BadRequest(new { error = "Unknown office." });
        }
        if (await _users.FindByEmailAsync(req.Email) is not null)
            return Conflict(new { error = "An account with this email already exists." });

        var user = new ApplicationUser
        {
            UserName = req.Email,
            Email = req.Email,
            EmailConfirmed = true,
            FullName = req.FullName,
            Role = req.Role,
            DistrictId = req.Role == AppRole.Officer ? req.DistrictId : null,
            OfficeCode = officeCode
        };
        var result = await _users.CreateAsync(user, req.Password);
        if (!result.Succeeded)
            return BadRequest(new { errors = result.Errors.Select(e => e.Description) });

        await _users.AddToRoleAsync(user, req.Role.ToString());
        return Ok(await ToDto(user));
    }

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, UpdateStaffUserRequest req)
    {
        var user = await _users.FindByIdAsync(id.ToString());
        if (user is null) return NotFound();
        if (req.Role == AppRole.Applicant)
            return BadRequest(new { error = "This endpoint manages staff accounts only." });
        if (req.Role == AppRole.Officer && (req.DistrictId is null || string.IsNullOrEmpty(req.Office)))
            return BadRequest(new { error = "An officer needs a district and an office." });
        string? officeCode = null;
        if (req.Role == AppRole.Officer)
        {
            officeCode = await ResolveOfficeCode(req.Office);
            if (officeCode is null) return BadRequest(new { error = "Unknown office." });
        }

        if (user.Role != req.Role)
        {
            await _users.RemoveFromRoleAsync(user, user.Role.ToString());
            await _users.AddToRoleAsync(user, req.Role.ToString());
        }
        user.FullName = req.FullName;
        user.Role = req.Role;
        user.DistrictId = req.Role == AppRole.Officer ? req.DistrictId : null;
        user.OfficeCode = officeCode;
        await _users.UpdateAsync(user);
        return NoContent();
    }

    [HttpPost("{id:guid}/reset-password")]
    public async Task<IActionResult> ResetPassword(Guid id, ResetPasswordRequest req)
    {
        var user = await _users.FindByIdAsync(id.ToString());
        if (user is null) return NotFound();
        await _users.RemovePasswordAsync(user);
        var result = await _users.AddPasswordAsync(user, req.NewPassword);
        if (!result.Succeeded) return BadRequest(new { errors = result.Errors.Select(e => e.Description) });
        return NoContent();
    }

    [HttpPost("{id:guid}/toggle-lock")]
    public async Task<ActionResult<UserDto>> ToggleLock(Guid id)
    {
        var user = await _users.FindByIdAsync(id.ToString());
        if (user is null) return NotFound();
        var locked = await _users.IsLockedOutAsync(user);
        user.LockoutEnabled = true;
        await _users.SetLockoutEndDateAsync(user, locked ? null : DateTimeOffset.MaxValue);
        return Ok(await ToDto(user));
    }

    /// <summary>
    /// Permanently removes an account - only once it has left no audit trail to lose. A user who
    /// has ever submitted an application (ApplicantId) or decided one (Decision.DecidedByUserId)
    /// can't be deleted at the database level (both are Restrict foreign keys, by design - see
    /// AppDbContext); this just turns that into a clear error instead of a raw SQL failure. For
    /// anyone with a real history, disable the account (toggle-lock) instead.
    /// </summary>
    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id)
    {
        if (id == User.UserId()) return BadRequest(new { error = "You can't delete your own account." });
        var user = await _users.FindByIdAsync(id.ToString());
        if (user is null) return NotFound();

        if (await _db.Applications.AnyAsync(a => a.ApplicantId == id))
            return Conflict(new { error = "This account has submitted applications and can't be deleted; disable it instead." });
        if (await _db.Decisions.AnyAsync(d => d.DecidedByUserId == id))
            return Conflict(new { error = "This account has decided applications and can't be deleted; disable it instead." });

        var result = await _users.DeleteAsync(user);
        if (!result.Succeeded) return BadRequest(new { errors = result.Errors.Select(e => e.Description) });
        return NoContent();
    }

    private async Task<UserDto> ToDto(ApplicationUser u)
    {
        District? district = u.DistrictId is null ? null : await _db.Districts.FindAsync(u.DistrictId.Value);
        return new UserDto(u.Id, u.FullName, u.Email ?? "", u.PhoneNumber, u.Role, u.DistrictId, district?.NameEn,
            u.OfficeCode, await _users.IsLockedOutAsync(u), u.CreatedAt);
    }

    /// <summary>Resolves to the Office option's own Code (never trusting the request's casing
    /// as-is - see ApplicationsController.Transfer for why that matters), or null if unknown.</summary>
    private async Task<string?> ResolveOfficeCode(string? requested)
        => await _db.MasterOptions.Where(o => o.Type == MasterOptionType.Office && o.Code == requested && o.IsActive)
            .Select(o => o.Code).FirstOrDefaultAsync();
}
