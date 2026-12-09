using SchoolApp.Domain;

namespace SchoolApp.Web.Dtos;

public record UserDto(Guid Id, string FullName, string Email, string? Mobile, AppRole Role,
    Guid? DistrictId, string? DistrictNameEn, OfficeType? Office, bool Locked, DateTime CreatedAt);

public record CreateStaffUserRequest(string FullName, string Email, string Password, AppRole Role, Guid? DistrictId, OfficeType? Office);

public record UpdateStaffUserRequest(string FullName, AppRole Role, Guid? DistrictId, OfficeType? Office);

public record ResetPasswordRequest(string NewPassword);
