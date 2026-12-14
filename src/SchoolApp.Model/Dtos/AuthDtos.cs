using SchoolApp.Common;

namespace SchoolApp.Model.Dtos;

public record RegisterRequest(string FullName, string Email, string Mobile, string Password);

public record LoginRequest(string Email, string Password);

public record AuthResponse(Guid UserId, string FullName, string Email, AppRole Role, Guid? DistrictId, string? Office);
