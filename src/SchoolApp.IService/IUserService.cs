using SchoolApp.Common;
using SchoolApp.Model.Dtos;

namespace SchoolApp.IService;

/// <summary>Admin-only staff user management (Officer / HeadOffice / Admin accounts). Applicants
/// self-register through IAccountService and are not managed here.</summary>
public interface IUserService
{
    Task<List<UserDto>> ListAsync();
    Task<ServiceResult<UserDto>> CreateAsync(CreateStaffUserRequest req);
    Task<ServiceResult<object?>> UpdateAsync(Guid id, UpdateStaffUserRequest req);
    Task<ServiceResult<object?>> ResetPasswordAsync(Guid id, ResetPasswordRequest req);
    Task<ServiceResult<UserDto>> ToggleLockAsync(Guid id);
    Task<ServiceResult<object?>> DeleteAsync(Guid id, Guid requestingUserId);
}
