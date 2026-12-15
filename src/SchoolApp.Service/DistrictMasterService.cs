using Microsoft.AspNetCore.Identity;
using SchoolApp.Common;
using SchoolApp.IService;
using SchoolApp.Model.Dtos;
using SchoolApp.Model.Master;
using SchoolApp.Model.Service;

namespace SchoolApp.Service;

public class DistrictMasterService : IDistrictMasterService
{
    private readonly IMasterOptionService _options;
    private readonly PasswordHasher<UserModel> _hasher = new();

    private const string DefaultOfficerPassword = "Officer@123";

    public DistrictMasterService(IMasterOptionService options)
    {
        _options = options;
    }

    public async Task<List<DistrictDto>> ListAsync()
        => (await DapperConnection.QueryAsync<District>(
            "SELECT Id, NameEn, NameGu, IsCorporation FROM Districts ORDER BY NameEn")).Select(ToDto).ToList();

    public async Task<DistrictDto?> GetAsync(Guid id)
    {
        var d = await GetEntityAsync(id);
        return d is null ? null : ToDto(d);
    }

    public async Task<ServiceResult<DistrictDto>> CreateAsync(UpsertDistrictRequest req)
    {
        var exists = await DapperConnection.ExecuteScalarAsync<int>(
            "SELECT COUNT(*) FROM Districts WHERE NameEn = @NameEn", new { req.NameEn }) > 0;
        if (exists)
            return ServiceResult<DistrictDto>.Fail(ServiceErrorKind.Conflict, "A district with this name already exists.");

        var d = new District { Id = Guid.NewGuid(), NameEn = req.NameEn, NameGu = req.NameGu, IsCorporation = req.IsCorporation };
        await DapperConnection.ExecuteAsync(
            "INSERT INTO Districts (Id, NameEn, NameGu, IsCorporation) VALUES (@Id, @NameEn, @NameGu, @IsCorporation)", d);

        // Matches the POC: adding a district also creates its officer login(s), for whichever
        // offices currently handle Urban/Rural (an admin may have repointed these away from the
        // original DEO/DPEO). A corporation district's schools are always Urban, so only the
        // Urban office's login makes sense there.
        var slug = new string(d.NameEn.Where(char.IsLetter).ToArray()).ToLowerInvariant();
        var urbanOffice = await _options.RouteOfficeCodeAsync(AreaType.Urban);
        await EnsureOfficerAsync($"{urbanOffice}.{slug}@demo.in", $"{urbanOffice.ToUpperInvariant()} {d.NameEn} (Demo)", d.Id, urbanOffice);
        if (!d.IsCorporation)
        {
            var ruralOffice = await _options.RouteOfficeCodeAsync(AreaType.Rural);
            await EnsureOfficerAsync($"{ruralOffice}.{slug}@demo.in", $"{ruralOffice.ToUpperInvariant()} {d.NameEn} (Demo)", d.Id, ruralOffice);
        }

        return ServiceResult<DistrictDto>.Ok(ToDto(d));
    }

    public async Task<ServiceResult<object?>> UpdateAsync(Guid id, UpsertDistrictRequest req)
    {
        var d = await GetEntityAsync(id);
        if (d is null) return ServiceResult<object?>.Fail(ServiceErrorKind.NotFound, "Not found.");
        await DapperConnection.ExecuteAsync(
            "UPDATE Districts SET NameEn = @NameEn, NameGu = @NameGu, IsCorporation = @IsCorporation WHERE Id = @Id",
            new { Id = id, req.NameEn, req.NameGu, req.IsCorporation });
        return ServiceResult.Ok();
    }

    public async Task<ServiceResult<object?>> DeleteAsync(Guid id)
    {
        var inUse = await DapperConnection.ExecuteScalarAsync<int>(
            "SELECT COUNT(*) FROM Applications WHERE DistrictId = @Id", new { Id = id }) > 0;
        if (inUse)
            return ServiceResult<object?>.Fail(ServiceErrorKind.Conflict, "District is used by an application and cannot be deleted.");
        if (await GetEntityAsync(id) is null)
            return ServiceResult<object?>.Fail(ServiceErrorKind.NotFound, "Not found.");
        await DapperConnection.ExecuteAsync("DELETE FROM Districts WHERE Id = @Id", new { Id = id });
        return ServiceResult.Ok();
    }

    private Task<District?> GetEntityAsync(Guid id)
        => DapperConnection.QuerySingleOrDefaultAsync<District>(
            "SELECT Id, NameEn, NameGu, IsCorporation FROM Districts WHERE Id = @Id", new { Id = id });

    private static DistrictDto ToDto(District d) => new(d.Id, d.NameEn, d.NameGu, d.IsCorporation);

    private async Task EnsureOfficerAsync(string email, string fullName, Guid districtId, string officeCode)
    {
        var exists = await DapperConnection.ExecuteScalarAsync<int>(
            "SELECT COUNT(*) FROM AspNetUsers WHERE NormalizedEmail = @Email", new { Email = email.ToUpperInvariant() }) > 0;
        if (exists) return;

        var user = new UserModel
        {
            Id = Guid.NewGuid(),
            UserName = email,
            Email = email,
            NormalizedEmail = email.ToUpperInvariant(),
            NormalizedUserName = email.ToUpperInvariant(),
            EmailConfirmed = true,
            FullName = fullName,
            Role = AppRole.Officer,
            DistrictId = districtId,
            OfficeCode = officeCode,
            CreatedAt = DateTime.UtcNow
        };
        user.PasswordHash = _hasher.HashPassword(user, DefaultOfficerPassword);

        await DapperConnection.ExecuteAsync(
            @"INSERT INTO AspNetUsers
                (Id, FullName, Email, NormalizedEmail, UserName, NormalizedUserName, PasswordHash,
                 EmailConfirmed, Role, DistrictId, OfficeCode, CreatedAt)
              VALUES
                (@Id, @FullName, @Email, @NormalizedEmail, @UserName, @NormalizedUserName, @PasswordHash,
                 @EmailConfirmed, @Role, @DistrictId, @OfficeCode, @CreatedAt)", user);
    }
}
