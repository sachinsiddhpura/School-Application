using SchoolApp.Common;
using SchoolApp.IService;
using SchoolApp.Model.Dtos;
using SchoolApp.Model.Master;

namespace SchoolApp.Service;

public class VillageMasterService : IVillageMasterService
{
    public async Task<List<VillageDto>> ListAsync(Guid talukaId)
        => (await DapperConnection.QueryAsync<Village>(
            "SELECT Id, TalukaId, NameEn, NameGu FROM Villages WHERE TalukaId = @TalukaId ORDER BY NameEn",
            new { TalukaId = talukaId })).Select(ToDto).ToList();

    public async Task<ServiceResult<VillageDto>> CreateAsync(Guid talukaId, UpsertVillageRequest req)
    {
        var talukaExists = await DapperConnection.ExecuteScalarAsync<int>(
            "SELECT COUNT(*) FROM Talukas WHERE Id = @Id", new { Id = talukaId }) > 0;
        if (!talukaExists)
            return ServiceResult<VillageDto>.Fail(ServiceErrorKind.NotFound, "Not found.");

        var v = new Village { Id = Guid.NewGuid(), TalukaId = talukaId, NameEn = req.NameEn, NameGu = req.NameGu };
        await DapperConnection.ExecuteAsync(
            "INSERT INTO Villages (Id, TalukaId, NameEn, NameGu) VALUES (@Id, @TalukaId, @NameEn, @NameGu)", v);
        return ServiceResult<VillageDto>.Ok(ToDto(v));
    }

    public async Task<ServiceResult<object?>> UpdateAsync(Guid id, UpsertVillageRequest req)
    {
        if (await GetEntityAsync(id) is null) return ServiceResult<object?>.Fail(ServiceErrorKind.NotFound, "Not found.");
        await DapperConnection.ExecuteAsync(
            "UPDATE Villages SET NameEn = @NameEn, NameGu = @NameGu WHERE Id = @Id",
            new { Id = id, req.NameEn, req.NameGu });
        return ServiceResult.Ok();
    }

    public async Task<ServiceResult<object?>> DeleteAsync(Guid id)
    {
        var inUse = await DapperConnection.ExecuteScalarAsync<int>(
            "SELECT COUNT(*) FROM Applications WHERE VillageId = @Id", new { Id = id }) > 0;
        if (inUse)
            return ServiceResult<object?>.Fail(ServiceErrorKind.Conflict, "Village is used by an application and cannot be deleted.");
        if (await GetEntityAsync(id) is null) return ServiceResult<object?>.Fail(ServiceErrorKind.NotFound, "Not found.");
        await DapperConnection.ExecuteAsync("DELETE FROM Villages WHERE Id = @Id", new { Id = id });
        return ServiceResult.Ok();
    }

    private Task<Village?> GetEntityAsync(Guid id)
        => DapperConnection.QuerySingleOrDefaultAsync<Village>(
            "SELECT Id, TalukaId, NameEn, NameGu FROM Villages WHERE Id = @Id", new { Id = id });

    private static VillageDto ToDto(Village v) => new(v.Id, v.TalukaId, v.NameEn, v.NameGu);
}
