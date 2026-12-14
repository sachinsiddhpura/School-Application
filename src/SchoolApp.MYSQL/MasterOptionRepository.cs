using SchoolApp.Common;
using SchoolApp.Model.Master;

namespace SchoolApp.MYSQL;

/// <summary>Data access for admin-editable form dropdown options (table: MasterOptions) and office
/// routing (table: OfficeRoutingRules).</summary>
public class MasterOptionRepository
{
    public async Task<List<MasterOption>> ListActiveAsync()
        => (await DapperConnection.QueryAsync<MasterOption>(
            "SELECT Id, Type, Code, NameEn, NameGu, SortOrder, IsActive FROM MasterOptions WHERE IsActive = 1 ORDER BY Type, SortOrder")).ToList();

    public async Task<List<MasterOption>> ListAllAsync()
        => (await DapperConnection.QueryAsync<MasterOption>(
            "SELECT Id, Type, Code, NameEn, NameGu, SortOrder, IsActive FROM MasterOptions ORDER BY Type, SortOrder")).ToList();

    public Task<MasterOption?> GetAsync(Guid id)
        => DapperConnection.QuerySingleOrDefaultAsync<MasterOption>(
            "SELECT Id, Type, Code, NameEn, NameGu, SortOrder, IsActive FROM MasterOptions WHERE Id = @Id", new { Id = id });

    public Task<string?> GetActiveCodeAsync(MasterOptionType type, string code)
        => DapperConnection.QuerySingleOrDefaultAsync<string>(
            "SELECT Code FROM MasterOptions WHERE Type = @Type AND Code = @Code AND IsActive = 1",
            new { Type = type, Code = code });

    public async Task<bool> CodeExistsAsync(MasterOptionType type, string code)
        => await DapperConnection.ExecuteScalarAsync<int>(
            "SELECT COUNT(*) FROM MasterOptions WHERE Type = @Type AND Code = @Code", new { Type = type, Code = code }) > 0;

    public Task InsertAsync(MasterOption o) => DapperConnection.ExecuteAsync(
        @"INSERT INTO MasterOptions (Id, Type, Code, NameEn, NameGu, SortOrder, IsActive)
          VALUES (@Id, @Type, @Code, @NameEn, @NameGu, @SortOrder, @IsActive)", o);

    public Task UpdateAsync(MasterOption o) => DapperConnection.ExecuteAsync(
        "UPDATE MasterOptions SET NameEn = @NameEn, NameGu = @NameGu, SortOrder = @SortOrder, IsActive = @IsActive WHERE Id = @Id", o);

    public Task DeleteAsync(Guid id) => DapperConnection.ExecuteAsync(
        "DELETE FROM MasterOptions WHERE Id = @Id", new { Id = id });

    // ---------- office routing ----------

    public Task<string?> GetRoutingOfficeAsync(AreaType areaType)
        => DapperConnection.QuerySingleOrDefaultAsync<string>(
            "SELECT OfficeCode FROM OfficeRoutingRules WHERE AreaType = @AreaType", new { AreaType = areaType });

    public async Task<bool> RoutingUsesOfficeAsync(string officeCode)
        => await DapperConnection.ExecuteScalarAsync<int>(
            "SELECT COUNT(*) FROM OfficeRoutingRules WHERE OfficeCode = @OfficeCode", new { OfficeCode = officeCode }) > 0;

    public Task SetRoutingOfficeAsync(AreaType areaType, string officeCode) => DapperConnection.ExecuteAsync(
        @"INSERT INTO OfficeRoutingRules (AreaType, OfficeCode) VALUES (@AreaType, @OfficeCode)
          ON DUPLICATE KEY UPDATE OfficeCode = @OfficeCode",
        new { AreaType = areaType, OfficeCode = officeCode });
}
