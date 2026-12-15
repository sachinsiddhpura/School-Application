using SchoolApp.Common;
using SchoolApp.IService;
using SchoolApp.Model.Dtos;
using SchoolApp.Model.Master;

namespace SchoolApp.Service;

public class TalukaMasterService : ITalukaMasterService
{
    public async Task<List<TalukaDto>> ListAsync(Guid districtId)
        => (await DapperConnection.QueryAsync<Taluka>(
            "SELECT Id, DistrictId, NameEn, NameGu FROM Talukas WHERE DistrictId = @DistrictId ORDER BY NameEn",
            new { DistrictId = districtId })).Select(ToDto).ToList();

    public async Task<ServiceResult<TalukaDto>> CreateAsync(Guid districtId, UpsertTalukaRequest req)
    {
        var districtExists = await DapperConnection.ExecuteScalarAsync<int>(
            "SELECT COUNT(*) FROM Districts WHERE Id = @Id", new { Id = districtId }) > 0;
        if (!districtExists)
            return ServiceResult<TalukaDto>.Fail(ServiceErrorKind.NotFound, "Not found.");

        var t = new Taluka { Id = Guid.NewGuid(), DistrictId = districtId, NameEn = req.NameEn, NameGu = req.NameGu };
        await DapperConnection.ExecuteAsync(
            "INSERT INTO Talukas (Id, DistrictId, NameEn, NameGu) VALUES (@Id, @DistrictId, @NameEn, @NameGu)", t);
        return ServiceResult<TalukaDto>.Ok(ToDto(t));
    }

    public async Task<ServiceResult<object?>> UpdateAsync(Guid id, UpsertTalukaRequest req)
    {
        if (await GetEntityAsync(id) is null) return ServiceResult<object?>.Fail(ServiceErrorKind.NotFound, "Not found.");
        await DapperConnection.ExecuteAsync(
            "UPDATE Talukas SET NameEn = @NameEn, NameGu = @NameGu WHERE Id = @Id",
            new { Id = id, req.NameEn, req.NameGu });
        return ServiceResult.Ok();
    }

    public async Task<ServiceResult<object?>> DeleteAsync(Guid id)
    {
        var inUse = await DapperConnection.ExecuteScalarAsync<int>(
            "SELECT COUNT(*) FROM Applications WHERE TalukaId = @Id", new { Id = id }) > 0;
        if (inUse)
            return ServiceResult<object?>.Fail(ServiceErrorKind.Conflict, "Taluka is used by an application and cannot be deleted.");
        if (await GetEntityAsync(id) is null) return ServiceResult<object?>.Fail(ServiceErrorKind.NotFound, "Not found.");
        await DapperConnection.ExecuteAsync("DELETE FROM Talukas WHERE Id = @Id", new { Id = id });
        return ServiceResult.Ok();
    }

    private Task<Taluka?> GetEntityAsync(Guid id)
        => DapperConnection.QuerySingleOrDefaultAsync<Taluka>(
            "SELECT Id, DistrictId, NameEn, NameGu FROM Talukas WHERE Id = @Id", new { Id = id });

    private static TalukaDto ToDto(Taluka t) => new(t.Id, t.DistrictId, t.NameEn, t.NameGu);
}
