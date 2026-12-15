using Microsoft.AspNetCore.Identity;
using SchoolApp.Common;
using SchoolApp.IService;
using SchoolApp.Model.Dtos;
using SchoolApp.Model.Service;

namespace SchoolApp.Service;

public class AccountService : IAccountService
{
    private readonly PasswordHasher<UserModel> _hasher = new();

    private const int MaxFailedAccessAttempts = 5;
    private static readonly TimeSpan LockoutWindow = TimeSpan.FromMinutes(15);

    private const string Columns = @"Id, FullName, Email, NormalizedEmail, UserName, NormalizedUserName,
        PasswordHash, PhoneNumber, PhoneNumberConfirmed, EmailConfirmed, TwoFactorEnabled,
        LockoutEnabled, LockoutEnd, AccessFailedCount, ConcurrencyStamp, SecurityStamp,
        Role, DistrictId, OfficeCode, CreatedAt";

    public async Task<ServiceResult<AuthResponse>> RegisterAsync(RegisterRequest req)
    {
        if (await GetByEmailAsync(req.Email) is not null)
            return ServiceResult<AuthResponse>.Fail(ServiceErrorKind.Conflict, "An account with this email already exists.");

        var errors = ValidatePassword(req.Password);
        if (errors.Count > 0)
            return ServiceResult<AuthResponse>.Fail(ServiceErrorKind.BadRequest, errors);

        var user = new UserModel
        {
            Id = Guid.NewGuid(),
            UserName = req.Email,
            Email = req.Email,
            NormalizedEmail = req.Email.ToUpperInvariant(),
            NormalizedUserName = req.Email.ToUpperInvariant(),
            FullName = req.FullName,
            PhoneNumber = req.Mobile,
            Role = AppRole.Applicant,
            CreatedAt = DateTime.UtcNow
        };
        user.PasswordHash = _hasher.HashPassword(user, req.Password);

        await DapperConnection.ExecuteAsync(
            @"INSERT INTO AspNetUsers
                (Id, FullName, Email, NormalizedEmail, UserName, NormalizedUserName, PasswordHash,
                 PhoneNumber, Role, CreatedAt)
              VALUES
                (@Id, @FullName, @Email, @NormalizedEmail, @UserName, @NormalizedUserName, @PasswordHash,
                 @PhoneNumber, @Role, @CreatedAt)", user);
        return ServiceResult<AuthResponse>.Ok(ToAuthResponse(user));
    }

    public async Task<ServiceResult<AuthResponse>> LoginAsync(LoginRequest req)
    {
        var user = await GetByEmailAsync(req.Email);
        if (user is null)
            return ServiceResult<AuthResponse>.Fail(ServiceErrorKind.Unauthorized, "Invalid email or password.");

        // Checked before the password so an admin-disabled account (locked out until
        // DateTime.MaxValue by IUserService.ToggleLockAsync) never gets a fresh attempt counted
        // against it, and a brute-force lockout from repeated bad guesses below is itself enforced
        // here on the next attempt. The two share the same LockoutEnd column, told apart only by
        // whether it's the sentinel "forever" value, so the message can stay accurate for each.
        if (IsLockedOut(user))
        {
            var msg = user.LockoutEnd == DateTime.MaxValue
                ? "This account has been disabled by an administrator."
                : "Too many failed attempts. This account is temporarily locked - please try again later.";
            return ServiceResult<AuthResponse>.Fail(ServiceErrorKind.Unauthorized, msg);
        }

        if (string.IsNullOrEmpty(user.PasswordHash) ||
            _hasher.VerifyHashedPassword(user, user.PasswordHash, req.Password) == PasswordVerificationResult.Failed)
        {
            var failedCount = user.AccessFailedCount + 1;
            var lockoutEnd = failedCount >= MaxFailedAccessAttempts ? DateTime.UtcNow.Add(LockoutWindow) : (DateTime?)null;
            await UpdateLockoutAsync(user.Id, lockoutEnd, failedCount);
            return ServiceResult<AuthResponse>.Fail(ServiceErrorKind.Unauthorized, "Invalid email or password.");
        }

        if (user.AccessFailedCount != 0 || user.LockoutEnd != null)
            await UpdateLockoutAsync(user.Id, null, 0);

        return ServiceResult<AuthResponse>.Ok(ToAuthResponse(user));
    }

    private static bool IsLockedOut(UserModel user)
        => user.LockoutEnabled && user.LockoutEnd.HasValue && user.LockoutEnd.Value > DateTime.UtcNow;

    /// <summary>Matches the complexity the registration form already advertises (auth.js's RX.password) -
    /// enforcing it only client-side would let a direct API call create a weak-password account.</summary>
    private static List<string> ValidatePassword(string password)
    {
        var errors = new List<string>();
        if (password.Length < 8) errors.Add("Password must be at least 8 characters.");
        if (!password.Any(char.IsUpper)) errors.Add("Password must contain an uppercase letter.");
        if (!password.Any(char.IsLower)) errors.Add("Password must contain a lowercase letter.");
        if (!password.Any(char.IsDigit)) errors.Add("Password must contain a digit.");
        if (password.All(char.IsLetterOrDigit)) errors.Add("Password must contain a non-alphanumeric character.");
        return errors;
    }

    private static AuthResponse ToAuthResponse(UserModel u)
        => new(u.Id, u.FullName, u.Email ?? "", u.Role, u.DistrictId, u.OfficeCode);

    private Task<UserModel?> GetByEmailAsync(string email)
        => DapperConnection.QuerySingleOrDefaultAsync<UserModel>(
            $"SELECT {Columns} FROM AspNetUsers WHERE NormalizedEmail = @Email",
            new { Email = email.ToUpperInvariant() });

    private static Task UpdateLockoutAsync(Guid id, DateTime? lockoutEnd, int accessFailedCount) => DapperConnection.ExecuteAsync(
        "UPDATE AspNetUsers SET LockoutEnd = @LockoutEnd, AccessFailedCount = @AccessFailedCount WHERE Id = @Id",
        new { Id = id, LockoutEnd = lockoutEnd, AccessFailedCount = accessFailedCount });
}
