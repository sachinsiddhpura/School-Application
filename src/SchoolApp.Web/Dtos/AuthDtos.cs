using SchoolApp.Domain;

namespace SchoolApp.Web.Dtos;

public record RegisterRequest(string FullName, string Email, string Mobile, string Password);

public record LoginRequest(string Email, string Password);

public record AuthResponse(string Token, Guid UserId, string FullName, string Email, AppRole Role, Guid? DistrictId, OfficeType? Office);
