using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SchoolApp.Common;
using SchoolApp.IService;
using SchoolApp.Model.Dtos;

namespace SchoolApp.Web.Controllers.Api;

/// <summary>
/// Admin-only user and role management: creating staff accounts (Officer / HeadOffice / Admin),
/// assigning an officer's district + office, locking an account out, and resetting a password.
/// Applicants self-register through AuthController and are not managed here.
/// </summary>
[ApiController]
[Route("api/admin/users")]
[Authorize(Roles = nameof(AppRole.Admin))]
public class UsersController : ControllerBase
{
    private readonly IUserService _users;

    public UsersController(IUserService users)
    {
        _users = users;
    }

    [HttpGet]
    public async Task<ActionResult<List<UserDto>>> List() => await _users.ListAsync();

    [HttpPost]
    public async Task<ActionResult<UserDto>> Create(CreateStaffUserRequest req)
        => this.ToActionResult(await _users.CreateAsync(req));

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, UpdateStaffUserRequest req)
        => this.ToNoContentResult(await _users.UpdateAsync(id, req));

    [HttpPost("{id:guid}/reset-password")]
    public async Task<IActionResult> ResetPassword(Guid id, ResetPasswordRequest req)
        => this.ToNoContentResult(await _users.ResetPasswordAsync(id, req));

    [HttpPost("{id:guid}/toggle-lock")]
    public async Task<ActionResult<UserDto>> ToggleLock(Guid id)
        => this.ToActionResult(await _users.ToggleLockAsync(id));

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id)
        => this.ToNoContentResult(await _users.DeleteAsync(id, User.UserId()));
}
