using Microsoft.AspNetCore.Identity;
using SchoolApp.Common;
using SchoolApp.IService;
using SchoolApp.Model.Dtos;
using SchoolApp.Model.Master;
using SchoolApp.Model.Service;
using SchoolApp.MYSQL;

namespace SchoolApp.Service;

/// <summary>
/// Admin-only user and role management: creating staff accounts (Officer / HeadOffice / Admin),
/// assigning an officer's district + office - which is what grants them approve/reject rights for
/// that district's applications, via IApplicationService's routing checks - locking an account
/// out, and resetting a password. Applicants self-register through IAccountService and are not
/// managed here.
/// </summary>
public class UserService : IUserService
{
    private readonly UserRepository _users;
    private readonly LocationRepository _locations;
    private readonly MasterOptionRepository _options;
    private readonly ApplicationRepository _applications;
    private readonly DecisionRepository _decisions;
    private readonly PasswordHasher<UserModel> _hasher = new();

    public UserService(UserRepository users, LocationRepository locations, MasterOptionRepository options,
        ApplicationRepository applications, DecisionRepository decisions)
    {
        _users = users;
        _locations = locations;
        _options = options;
        _applications = applications;
        _decisions = decisions;
    }

    public async Task<List<UserDto>> ListAsync()
    {
        var users = await _users.ListAllAsync();
        var result = new List<UserDto>();
        foreach (var u in users) result.Add(await ToDtoAsync(u));
        return result;
    }

    public async Task<ServiceResult<UserDto>> CreateAsync(CreateStaffUserRequest req)
    {
        if (req.Role == AppRole.Applicant)
            return ServiceResult<UserDto>.Fail(ServiceErrorKind.BadRequest, "Applicants self-register; use this to create staff accounts only.");
        if (req.Role == AppRole.Officer && (req.DistrictId is null || string.IsNullOrEmpty(req.Office)))
            return ServiceResult<UserDto>.Fail(ServiceErrorKind.BadRequest, "An officer needs a district and an office.");

        string? officeCode = null;
        if (req.Role == AppRole.Officer)
        {
            officeCode = await _options.GetActiveCodeAsync(MasterOptionType.Office, req.Office!);
            if (officeCode is null) return ServiceResult<UserDto>.Fail(ServiceErrorKind.BadRequest, "Unknown office.");
        }
        if (await _users.GetByEmailAsync(req.Email) is not null)
            return ServiceResult<UserDto>.Fail(ServiceErrorKind.Conflict, "An account with this email already exists.");

        var user = new UserModel
        {
            Id = Guid.NewGuid(),
            UserName = req.Email,
            Email = req.Email,
            NormalizedEmail = req.Email.ToUpperInvariant(),
            NormalizedUserName = req.Email.ToUpperInvariant(),
            EmailConfirmed = true,
            FullName = req.FullName,
            Role = req.Role,
            DistrictId = req.Role == AppRole.Officer ? req.DistrictId : null,
            OfficeCode = officeCode,
            CreatedAt = DateTime.UtcNow
        };
        user.PasswordHash = _hasher.HashPassword(user, req.Password);
        await _users.InsertAsync(user);
        return ServiceResult<UserDto>.Ok(await ToDtoAsync(user));
    }

    public async Task<ServiceResult<object?>> UpdateAsync(Guid id, UpdateStaffUserRequest req)
    {
        var user = await _users.GetByIdAsync(id);
        if (user is null) return ServiceResult<object?>.Fail(ServiceErrorKind.NotFound, "Not found.");
        if (req.Role == AppRole.Applicant)
            return ServiceResult<object?>.Fail(ServiceErrorKind.BadRequest, "This endpoint manages staff accounts only.");
        if (req.Role == AppRole.Officer && (req.DistrictId is null || string.IsNullOrEmpty(req.Office)))
            return ServiceResult<object?>.Fail(ServiceErrorKind.BadRequest, "An officer needs a district and an office.");

        string? officeCode = null;
        if (req.Role == AppRole.Officer)
        {
            officeCode = await _options.GetActiveCodeAsync(MasterOptionType.Office, req.Office!);
            if (officeCode is null) return ServiceResult<object?>.Fail(ServiceErrorKind.BadRequest, "Unknown office.");
        }

        await _users.UpdateProfileAsync(id, req.FullName, req.Role, req.Role == AppRole.Officer ? req.DistrictId : null, officeCode);
        return ServiceResult.Ok();
    }

    public async Task<ServiceResult<object?>> ResetPasswordAsync(Guid id, ResetPasswordRequest req)
    {
        var user = await _users.GetByIdAsync(id);
        if (user is null) return ServiceResult<object?>.Fail(ServiceErrorKind.NotFound, "Not found.");
        var hash = _hasher.HashPassword(user, req.NewPassword);
        await _users.UpdatePasswordAsync(id, hash);
        return ServiceResult.Ok();
    }

    public async Task<ServiceResult<UserDto>> ToggleLockAsync(Guid id)
    {
        var user = await _users.GetByIdAsync(id);
        if (user is null) return ServiceResult<UserDto>.Fail(ServiceErrorKind.NotFound, "Not found.");
        var locked = user.LockoutEnd.HasValue && user.LockoutEnd.Value > DateTime.UtcNow;
        var newEnd = locked ? (DateTime?)null : DateTime.MaxValue;
        await _users.UpdateLockoutAsync(id, newEnd, user.AccessFailedCount);
        user.LockoutEnd = newEnd;
        return ServiceResult<UserDto>.Ok(await ToDtoAsync(user));
    }

    /// <summary>
    /// Permanently removes an account - only once it has left no audit trail to lose. A user who
    /// has ever submitted an application or decided one can't be deleted (this just turns that
    /// into a clear error instead of letting a foreign-key-less raw delete silently orphan rows).
    /// For anyone with a real history, disable the account (ToggleLockAsync) instead.
    /// </summary>
    public async Task<ServiceResult<object?>> DeleteAsync(Guid id, Guid requestingUserId)
    {
        if (id == requestingUserId) return ServiceResult<object?>.Fail(ServiceErrorKind.BadRequest, "You can't delete your own account.");
        var user = await _users.GetByIdAsync(id);
        if (user is null) return ServiceResult<object?>.Fail(ServiceErrorKind.NotFound, "Not found.");

        if (await _applications.AnyByApplicantAsync(id))
            return ServiceResult<object?>.Fail(ServiceErrorKind.Conflict, "This account has submitted applications and can't be deleted; disable it instead.");
        if (await _decisions.AnyDecidedByAsync(id))
            return ServiceResult<object?>.Fail(ServiceErrorKind.Conflict, "This account has decided applications and can't be deleted; disable it instead.");

        await _users.DeleteAsync(id);
        return ServiceResult.Ok();
    }

    private async Task<UserDto> ToDtoAsync(UserModel u)
    {
        District? district = u.DistrictId is null ? null : await _locations.GetDistrictAsync(u.DistrictId.Value);
        var locked = u.LockoutEnd.HasValue && u.LockoutEnd.Value > DateTime.UtcNow;
        return new UserDto(u.Id, u.FullName, u.Email ?? "", u.PhoneNumber, u.Role, u.DistrictId, district?.NameEn,
            u.OfficeCode, locked, u.CreatedAt);
    }
}
