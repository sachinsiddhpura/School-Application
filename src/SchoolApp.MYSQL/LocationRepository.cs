using SchoolApp.Common;
using SchoolApp.Model.Master;

namespace SchoolApp.MYSQL;

/// <summary>Data access for the District/Taluka/Village hierarchy (tables: Districts, Talukas, Villages).</summary>
public class LocationRepository
{
    // ---------- districts ----------

    public async Task<List<District>> ListDistrictsAsync()
        => (await DapperConnection.QueryAsync<District>(
            "SELECT Id, NameEn, NameGu, IsCorporation FROM Districts ORDER BY NameEn")).ToList();

    public Task<District?> GetDistrictAsync(Guid id)
        => DapperConnection.QuerySingleOrDefaultAsync<District>(
            "SELECT Id, NameEn, NameGu, IsCorporation FROM Districts WHERE Id = @Id", new { Id = id });

    public async Task<bool> DistrictNameExistsAsync(string nameEn)
        => await DapperConnection.ExecuteScalarAsync<int>(
            "SELECT COUNT(*) FROM Districts WHERE NameEn = @NameEn", new { NameEn = nameEn }) > 0;

    public Task InsertDistrictAsync(District d) => DapperConnection.ExecuteAsync(
        "INSERT INTO Districts (Id, NameEn, NameGu, IsCorporation) VALUES (@Id, @NameEn, @NameGu, @IsCorporation)", d);

    public Task UpdateDistrictAsync(District d) => DapperConnection.ExecuteAsync(
        "UPDATE Districts SET NameEn = @NameEn, NameGu = @NameGu, IsCorporation = @IsCorporation WHERE Id = @Id", d);

    public Task DeleteDistrictAsync(Guid id) => DapperConnection.ExecuteAsync(
        "DELETE FROM Districts WHERE Id = @Id", new { Id = id });

    // ---------- talukas ----------

    public async Task<List<Taluka>> ListTalukasAsync(Guid districtId)
        => (await DapperConnection.QueryAsync<Taluka>(
            "SELECT Id, DistrictId, NameEn, NameGu FROM Talukas WHERE DistrictId = @DistrictId ORDER BY NameEn",
            new { DistrictId = districtId })).ToList();

    public Task<Taluka?> GetTalukaAsync(Guid id)
        => DapperConnection.QuerySingleOrDefaultAsync<Taluka>(
            "SELECT Id, DistrictId, NameEn, NameGu FROM Talukas WHERE Id = @Id", new { Id = id });

    public Task InsertTalukaAsync(Taluka t) => DapperConnection.ExecuteAsync(
        "INSERT INTO Talukas (Id, DistrictId, NameEn, NameGu) VALUES (@Id, @DistrictId, @NameEn, @NameGu)", t);

    public Task UpdateTalukaAsync(Taluka t) => DapperConnection.ExecuteAsync(
        "UPDATE Talukas SET NameEn = @NameEn, NameGu = @NameGu WHERE Id = @Id", t);

    public Task DeleteTalukaAsync(Guid id) => DapperConnection.ExecuteAsync(
        "DELETE FROM Talukas WHERE Id = @Id", new { Id = id });

    // ---------- villages ----------

    public async Task<List<Village>> ListVillagesAsync(Guid talukaId)
        => (await DapperConnection.QueryAsync<Village>(
            "SELECT Id, TalukaId, NameEn, NameGu FROM Villages WHERE TalukaId = @TalukaId ORDER BY NameEn",
            new { TalukaId = talukaId })).ToList();

    public Task<Village?> GetVillageAsync(Guid id)
        => DapperConnection.QuerySingleOrDefaultAsync<Village>(
            "SELECT Id, TalukaId, NameEn, NameGu FROM Villages WHERE Id = @Id", new { Id = id });

    public Task InsertVillageAsync(Village v) => DapperConnection.ExecuteAsync(
        "INSERT INTO Villages (Id, TalukaId, NameEn, NameGu) VALUES (@Id, @TalukaId, @NameEn, @NameGu)", v);

    public Task UpdateVillageAsync(Village v) => DapperConnection.ExecuteAsync(
        "UPDATE Villages SET NameEn = @NameEn, NameGu = @NameGu WHERE Id = @Id", v);

    public Task DeleteVillageAsync(Guid id) => DapperConnection.ExecuteAsync(
        "DELETE FROM Villages WHERE Id = @Id", new { Id = id });
}
