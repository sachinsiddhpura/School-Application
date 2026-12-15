using SchoolApp.Common;
using SchoolApp.IService;
using SchoolApp.Model.Dtos;
using SchoolApp.Model.Master;

namespace SchoolApp.Service;

/// <summary>Admin-editable form dropdown options (table: MasterOptions) and office routing
/// (table: OfficeRoutingRules) - see IMasterOptionService for why these stay in one class.</summary>
public class MasterOptionService : IMasterOptionService
{
    // ---------- options (read) ----------

    public async Task<List<MasterOptionDto>> ActiveAsync()
        => (await DapperConnection.QueryAsync<MasterOption>(
            "SELECT Id, Type, Code, NameEn, NameGu, SortOrder, IsActive FROM MasterOptions WHERE IsActive = 1 ORDER BY Type, SortOrder"))
            .Select(ToDto).ToList();

    public async Task<List<MasterOptionDto>> AllAsync()
        => (await DapperConnection.QueryAsync<MasterOption>(
            "SELECT Id, Type, Code, NameEn, NameGu, SortOrder, IsActive FROM MasterOptions ORDER BY Type, SortOrder"))
            .Select(ToDto).ToList();

    public Task<string?> GetActiveCodeAsync(MasterOptionType type, string code)
        => DapperConnection.QuerySingleOrDefaultAsync<string>(
            "SELECT Code FROM MasterOptions WHERE Type = @Type AND Code = @Code AND IsActive = 1",
            new { Type = type, Code = code });

    // ---------- options (write) ----------

    public async Task<MasterOptionDto> CreateAsync(CreateMasterOptionRequest req)
    {
        var code = await UniqueCodeAsync(req.Type, req.NameEn);
        var o = new MasterOption { Id = Guid.NewGuid(), Type = req.Type, Code = code, NameEn = req.NameEn, NameGu = req.NameGu, SortOrder = req.SortOrder, IsActive = true };
        await DapperConnection.ExecuteAsync(
            @"INSERT INTO MasterOptions (Id, Type, Code, NameEn, NameGu, SortOrder, IsActive)
              VALUES (@Id, @Type, @Code, @NameEn, @NameGu, @SortOrder, @IsActive)", o);
        return ToDto(o);
    }

    public async Task<ServiceResult<object?>> UpdateAsync(Guid id, UpdateMasterOptionRequest req)
    {
        var o = await GetAsync(id);
        if (o is null) return ServiceResult<object?>.Fail(ServiceErrorKind.NotFound, "Not found.");
        await DapperConnection.ExecuteAsync(
            "UPDATE MasterOptions SET NameEn = @NameEn, NameGu = @NameGu, SortOrder = @SortOrder, IsActive = @IsActive WHERE Id = @Id",
            new { Id = id, req.NameEn, req.NameGu, req.SortOrder, req.IsActive });
        return ServiceResult.Ok();
    }

    public async Task<ServiceResult<object?>> DeleteAsync(Guid id)
    {
        var o = await GetAsync(id);
        if (o is null) return ServiceResult<object?>.Fail(ServiceErrorKind.NotFound, "Not found.");
        if (o.Type == MasterOptionType.Office)
        {
            var usedByRouting = await DapperConnection.ExecuteScalarAsync<int>(
                "SELECT COUNT(*) FROM OfficeRoutingRules WHERE OfficeCode = @Code", new { o.Code }) > 0;
            if (usedByRouting)
                return ServiceResult<object?>.Fail(ServiceErrorKind.Conflict, "This office currently handles Urban or Rural applications; repoint office routing before deleting it.");
            var usedByStaff = await DapperConnection.ExecuteScalarAsync<int>(
                "SELECT COUNT(*) FROM AspNetUsers WHERE OfficeCode = @Code", new { o.Code }) > 0;
            if (usedByStaff)
                return ServiceResult<object?>.Fail(ServiceErrorKind.Conflict, "This office has a staff account assigned to it and can't be deleted.");
        }
        await DapperConnection.ExecuteAsync("DELETE FROM MasterOptions WHERE Id = @Id", new { Id = id });
        return ServiceResult.Ok();
    }

    private Task<MasterOption?> GetAsync(Guid id)
        => DapperConnection.QuerySingleOrDefaultAsync<MasterOption>(
            "SELECT Id, Type, Code, NameEn, NameGu, SortOrder, IsActive FROM MasterOptions WHERE Id = @Id", new { Id = id });

    /// <summary>
    /// A stable, URL-safe code derived from the English label (e.g. "Marathi" -> "marathi"), unique
    /// within its type - this is the value actually stored in application data, so it's generated
    /// once at creation and never changes, even if the label is edited later.
    /// </summary>
    private async Task<string> UniqueCodeAsync(MasterOptionType type, string nameEn)
    {
        var baseCode = new string(nameEn.Where(char.IsLetterOrDigit).ToArray()).ToLowerInvariant();
        if (baseCode.Length == 0) baseCode = "option";
        var code = baseCode;
        var n = 1;
        while (await DapperConnection.ExecuteScalarAsync<int>(
                   "SELECT COUNT(*) FROM MasterOptions WHERE Type = @Type AND Code = @Code", new { Type = type, Code = code }) > 0)
            code = baseCode + (++n);
        return code;
    }

    private static MasterOptionDto ToDto(MasterOption o)
        => new(o.Id, o.Type, o.Code, o.NameEn, o.NameGu, o.SortOrder, o.IsActive);

    // ---------- office routing ----------

    public async Task<string> RouteOfficeCodeAsync(AreaType areaType)
    {
        var code = await DapperConnection.QuerySingleOrDefaultAsync<string>(
            "SELECT OfficeCode FROM OfficeRoutingRules WHERE AreaType = @AreaType", new { AreaType = areaType });
        return code ?? (areaType == AreaType.Urban ? "deo" : "dpeo");
    }

    public async Task<OfficeRoutingDto> OfficeRoutingAsync()
        => new(await RouteOfficeCodeAsync(AreaType.Urban), await RouteOfficeCodeAsync(AreaType.Rural));

    public async Task<ServiceResult<object?>> UpdateOfficeRoutingAsync(UpdateOfficeRoutingRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.Urban) || string.IsNullOrWhiteSpace(req.Rural))
            return ServiceResult<object?>.Fail(ServiceErrorKind.BadRequest, "Both Urban and Rural need an office.");
        if (await GetActiveCodeAsync(MasterOptionType.Office, req.Urban) is null)
            return ServiceResult<object?>.Fail(ServiceErrorKind.BadRequest, "Unknown office for Urban.");
        if (await GetActiveCodeAsync(MasterOptionType.Office, req.Rural) is null)
            return ServiceResult<object?>.Fail(ServiceErrorKind.BadRequest, "Unknown office for Rural.");

        await SetRoutingOfficeAsync(AreaType.Urban, req.Urban);
        await SetRoutingOfficeAsync(AreaType.Rural, req.Rural);
        return ServiceResult.Ok();
    }

    private static Task SetRoutingOfficeAsync(AreaType areaType, string officeCode) => DapperConnection.ExecuteAsync(
        @"INSERT INTO OfficeRoutingRules (AreaType, OfficeCode) VALUES (@AreaType, @OfficeCode)
          ON DUPLICATE KEY UPDATE OfficeCode = @OfficeCode",
        new { AreaType = areaType, OfficeCode = officeCode });
}
