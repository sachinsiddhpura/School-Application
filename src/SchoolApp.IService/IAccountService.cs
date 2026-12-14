using SchoolApp.Common;
using SchoolApp.Model.Dtos;

namespace SchoolApp.IService;

/// <summary>Registration and login - the session/lockout equivalent of the old JWT-issuing AuthController logic.</summary>
public interface IAccountService
{
    /// <summary>Public self-registration always creates an Applicant account.</summary>
    Task<ServiceResult<AuthResponse>> RegisterAsync(RegisterRequest req);

    Task<ServiceResult<AuthResponse>> LoginAsync(LoginRequest req);
}
