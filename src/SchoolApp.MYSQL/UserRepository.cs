using SchoolApp.Common;
using SchoolApp.Model.Service;

namespace SchoolApp.MYSQL;

/// <summary>
/// Data access for the AspNetUsers table (name kept from the previous ASP.NET Identity schema -
/// no data migration was needed when Identity itself was removed from the stack).
/// </summary>
public class UserRepository
{
    private const string Columns = @"Id, FullName, Email, NormalizedEmail, UserName, NormalizedUserName,
        PasswordHash, PhoneNumber, PhoneNumberConfirmed, EmailConfirmed, TwoFactorEnabled,
        LockoutEnabled, LockoutEnd, AccessFailedCount, ConcurrencyStamp, SecurityStamp,
        Role, DistrictId, OfficeCode, CreatedAt";

    public Task<UserModel?> GetByIdAsync(Guid id)
        => DapperConnection.QuerySingleOrDefaultAsync<UserModel>(
            $"SELECT {Columns} FROM AspNetUsers WHERE Id = @Id", new { Id = id });

    public Task<UserModel?> GetByEmailAsync(string email)
        => DapperConnection.QuerySingleOrDefaultAsync<UserModel>(
            $"SELECT {Columns} FROM AspNetUsers WHERE NormalizedEmail = @Email",
            new { Email = email.ToUpperInvariant() });

    public async Task<List<UserModel>> ListAllAsync()
        => (await DapperConnection.QueryAsync<UserModel>(
            $"SELECT {Columns} FROM AspNetUsers ORDER BY Role, FullName")).ToList();

    public Task<int> CountByOfficeCodeAsync(string officeCode)
        => DapperConnection.ExecuteScalarAsync<int>(
            "SELECT COUNT(*) FROM AspNetUsers WHERE OfficeCode = @OfficeCode", new { OfficeCode = officeCode });

    public Task InsertAsync(UserModel u) => DapperConnection.ExecuteAsync(
        @"INSERT INTO AspNetUsers
            (Id, FullName, Email, NormalizedEmail, UserName, NormalizedUserName, PasswordHash,
             PhoneNumber, PhoneNumberConfirmed, EmailConfirmed, TwoFactorEnabled,
             LockoutEnabled, LockoutEnd, AccessFailedCount, ConcurrencyStamp, SecurityStamp,
             Role, DistrictId, OfficeCode, CreatedAt)
          VALUES
            (@Id, @FullName, @Email, @NormalizedEmail, @UserName, @NormalizedUserName, @PasswordHash,
             @PhoneNumber, @PhoneNumberConfirmed, @EmailConfirmed, @TwoFactorEnabled,
             @LockoutEnabled, @LockoutEnd, @AccessFailedCount, @ConcurrencyStamp, @SecurityStamp,
             @Role, @DistrictId, @OfficeCode, @CreatedAt)", u);

    public Task UpdateProfileAsync(Guid id, string fullName, AppRole role, Guid? districtId, string? officeCode) => DapperConnection.ExecuteAsync(
        "UPDATE AspNetUsers SET FullName = @FullName, Role = @Role, DistrictId = @DistrictId, OfficeCode = @OfficeCode WHERE Id = @Id",
        new { Id = id, FullName = fullName, Role = role, DistrictId = districtId, OfficeCode = officeCode });

    public Task UpdatePasswordAsync(Guid id, string passwordHash) => DapperConnection.ExecuteAsync(
        "UPDATE AspNetUsers SET PasswordHash = @PasswordHash, SecurityStamp = @Stamp WHERE Id = @Id",
        new { Id = id, PasswordHash = passwordHash, Stamp = Guid.NewGuid().ToString("N") });

    public Task UpdateLockoutAsync(Guid id, DateTime? lockoutEnd, int accessFailedCount) => DapperConnection.ExecuteAsync(
        "UPDATE AspNetUsers SET LockoutEnd = @LockoutEnd, AccessFailedCount = @AccessFailedCount WHERE Id = @Id",
        new { Id = id, LockoutEnd = lockoutEnd, AccessFailedCount = accessFailedCount });

    public Task DeleteAsync(Guid id) => DapperConnection.ExecuteAsync(
        "DELETE FROM AspNetUsers WHERE Id = @Id", new { Id = id });
}
