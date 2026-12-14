using Microsoft.AspNetCore.Identity;
using SchoolApp.Common;
using SchoolApp.IService;
using SchoolApp.Model.Dtos;
using SchoolApp.Model.Master;
using SchoolApp.Model.Service;
using SchoolApp.MYSQL;

namespace SchoolApp.Service;

/// <summary>District / taluka / village master, plus admin-editable form dropdown options and
/// office routing, mirroring the POC's admin "Masters" tab.</summary>
public class MasterService : IMasterService
{
    private readonly LocationRepository _locations;
    private readonly MasterOptionRepository _options;
    private readonly ApplicationRepository _applications;
    private readonly UserRepository _users;
    private readonly PasswordHasher<UserModel> _hasher = new();

    private const string DefaultOfficerPassword = "Officer@123";

    public MasterService(LocationRepository locations, MasterOptionRepository options,
        ApplicationRepository applications, UserRepository users)
    {
        _locations = locations;
        _options = options;
        _applications = applications;
        _users = users;
    }

    // ---------- districts / talukas / villages (read) ----------

    public async Task<List<DistrictDto>> DistrictsAsync()
        => (await _locations.ListDistrictsAsync()).Select(d => new DistrictDto(d.Id, d.NameEn, d.NameGu, d.IsCorporation)).ToList();

    public async Task<List<TalukaDto>> TalukasAsync(Guid districtId)
        => (await _locations.ListTalukasAsync(districtId)).Select(t => new TalukaDto(t.Id, t.DistrictId, t.NameEn, t.NameGu)).ToList();

    public async Task<List<VillageDto>> VillagesAsync(Guid talukaId)
        => (await _locations.ListVillagesAsync(talukaId)).Select(v => new VillageDto(v.Id, v.TalukaId, v.NameEn, v.NameGu)).ToList();

    // ---------- districts (write) ----------

    public async Task<ServiceResult<DistrictDto>> CreateDistrictAsync(UpsertDistrictRequest req)
    {
        if (await _locations.DistrictNameExistsAsync(req.NameEn))
            return ServiceResult<DistrictDto>.Fail(ServiceErrorKind.Conflict, "A district with this name already exists.");

        var d = new District { Id = Guid.NewGuid(), NameEn = req.NameEn, NameGu = req.NameGu, IsCorporation = req.IsCorporation };
        await _locations.InsertDistrictAsync(d);

        // Matches the POC: adding a district also creates its officer login(s), for whichever
        // offices currently handle Urban/Rural (an admin may have repointed these away from the
        // original DEO/DPEO). A corporation district's schools are always Urban, so only the
        // Urban office's login makes sense there.
        var slug = new string(d.NameEn.Where(char.IsLetter).ToArray()).ToLowerInvariant();
        var urbanOffice = await RouteOfficeCodeAsync(AreaType.Urban);
        await EnsureOfficerAsync($"{urbanOffice}.{slug}@demo.in", $"{urbanOffice.ToUpperInvariant()} {d.NameEn} (Demo)", d.Id, urbanOffice);
        if (!d.IsCorporation)
        {
            var ruralOffice = await RouteOfficeCodeAsync(AreaType.Rural);
            await EnsureOfficerAsync($"{ruralOffice}.{slug}@demo.in", $"{ruralOffice.ToUpperInvariant()} {d.NameEn} (Demo)", d.Id, ruralOffice);
        }

        return ServiceResult<DistrictDto>.Ok(new DistrictDto(d.Id, d.NameEn, d.NameGu, d.IsCorporation));
    }

    public async Task<ServiceResult<object?>> UpdateDistrictAsync(Guid id, UpsertDistrictRequest req)
    {
        var d = await _locations.GetDistrictAsync(id);
        if (d is null) return ServiceResult<object?>.Fail(ServiceErrorKind.NotFound, "Not found.");
        d.NameEn = req.NameEn; d.NameGu = req.NameGu; d.IsCorporation = req.IsCorporation;
        await _locations.UpdateDistrictAsync(d);
        return ServiceResult.Ok();
    }

    public async Task<ServiceResult<object?>> DeleteDistrictAsync(Guid id)
    {
        if (await _applications.AnyByDistrictAsync(id))
            return ServiceResult<object?>.Fail(ServiceErrorKind.Conflict, "District is used by an application and cannot be deleted.");
        var d = await _locations.GetDistrictAsync(id);
        if (d is null) return ServiceResult<object?>.Fail(ServiceErrorKind.NotFound, "Not found.");
        await _locations.DeleteDistrictAsync(id);
        return ServiceResult.Ok();
    }

    // ---------- talukas (write) ----------

    public async Task<ServiceResult<TalukaDto>> CreateTalukaAsync(Guid districtId, UpsertTalukaRequest req)
    {
        if (await _locations.GetDistrictAsync(districtId) is null)
            return ServiceResult<TalukaDto>.Fail(ServiceErrorKind.NotFound, "Not found.");
        var t = new Taluka { Id = Guid.NewGuid(), DistrictId = districtId, NameEn = req.NameEn, NameGu = req.NameGu };
        await _locations.InsertTalukaAsync(t);
        return ServiceResult<TalukaDto>.Ok(new TalukaDto(t.Id, t.DistrictId, t.NameEn, t.NameGu));
    }

    public async Task<ServiceResult<object?>> UpdateTalukaAsync(Guid id, UpsertTalukaRequest req)
    {
        var t = await _locations.GetTalukaAsync(id);
        if (t is null) return ServiceResult<object?>.Fail(ServiceErrorKind.NotFound, "Not found.");
        t.NameEn = req.NameEn; t.NameGu = req.NameGu;
        await _locations.UpdateTalukaAsync(t);
        return ServiceResult.Ok();
    }

    public async Task<ServiceResult<object?>> DeleteTalukaAsync(Guid id)
    {
        if (await _applications.AnyByTalukaAsync(id))
            return ServiceResult<object?>.Fail(ServiceErrorKind.Conflict, "Taluka is used by an application and cannot be deleted.");
        var t = await _locations.GetTalukaAsync(id);
        if (t is null) return ServiceResult<object?>.Fail(ServiceErrorKind.NotFound, "Not found.");
        await _locations.DeleteTalukaAsync(id);
        return ServiceResult.Ok();
    }

    // ---------- villages (write) ----------

    public async Task<ServiceResult<VillageDto>> CreateVillageAsync(Guid talukaId, UpsertVillageRequest req)
    {
        if (await _locations.GetTalukaAsync(talukaId) is null)
            return ServiceResult<VillageDto>.Fail(ServiceErrorKind.NotFound, "Not found.");
        var v = new Village { Id = Guid.NewGuid(), TalukaId = talukaId, NameEn = req.NameEn, NameGu = req.NameGu };
        await _locations.InsertVillageAsync(v);
        return ServiceResult<VillageDto>.Ok(new VillageDto(v.Id, v.TalukaId, v.NameEn, v.NameGu));
    }

    public async Task<ServiceResult<object?>> UpdateVillageAsync(Guid id, UpsertVillageRequest req)
    {
        var v = await _locations.GetVillageAsync(id);
        if (v is null) return ServiceResult<object?>.Fail(ServiceErrorKind.NotFound, "Not found.");
        v.NameEn = req.NameEn; v.NameGu = req.NameGu;
        await _locations.UpdateVillageAsync(v);
        return ServiceResult.Ok();
    }

    public async Task<ServiceResult<object?>> DeleteVillageAsync(Guid id)
    {
        if (await _applications.AnyByVillageAsync(id))
            return ServiceResult<object?>.Fail(ServiceErrorKind.Conflict, "Village is used by an application and cannot be deleted.");
        var v = await _locations.GetVillageAsync(id);
        if (v is null) return ServiceResult<object?>.Fail(ServiceErrorKind.NotFound, "Not found.");
        await _locations.DeleteVillageAsync(id);
        return ServiceResult.Ok();
    }

    // ---------- form dropdown options ----------

    public async Task<List<MasterOptionDto>> OptionsAsync()
        => (await _options.ListActiveAsync()).Select(ToDto).ToList();

    public async Task<List<MasterOptionDto>> AllOptionsAsync()
        => (await _options.ListAllAsync()).Select(ToDto).ToList();

    public async Task<MasterOptionDto> CreateOptionAsync(CreateMasterOptionRequest req)
    {
        var code = await UniqueCodeAsync(req.Type, req.NameEn);
        var o = new MasterOption { Id = Guid.NewGuid(), Type = req.Type, Code = code, NameEn = req.NameEn, NameGu = req.NameGu, SortOrder = req.SortOrder };
        await _options.InsertAsync(o);
        return ToDto(o);
    }

    public async Task<ServiceResult<object?>> UpdateOptionAsync(Guid id, UpdateMasterOptionRequest req)
    {
        var o = await _options.GetAsync(id);
        if (o is null) return ServiceResult<object?>.Fail(ServiceErrorKind.NotFound, "Not found.");
        o.NameEn = req.NameEn; o.NameGu = req.NameGu; o.SortOrder = req.SortOrder; o.IsActive = req.IsActive;
        await _options.UpdateAsync(o);
        return ServiceResult.Ok();
    }

    public async Task<ServiceResult<object?>> DeleteOptionAsync(Guid id)
    {
        var o = await _options.GetAsync(id);
        if (o is null) return ServiceResult<object?>.Fail(ServiceErrorKind.NotFound, "Not found.");
        if (o.Type == MasterOptionType.Office)
        {
            if (await _options.RoutingUsesOfficeAsync(o.Code))
                return ServiceResult<object?>.Fail(ServiceErrorKind.Conflict, "This office currently handles Urban or Rural applications; repoint office routing before deleting it.");
            if (await _users.CountByOfficeCodeAsync(o.Code) > 0)
                return ServiceResult<object?>.Fail(ServiceErrorKind.Conflict, "This office has a staff account assigned to it and can't be deleted.");
        }
        await _options.DeleteAsync(id);
        return ServiceResult.Ok();
    }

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
        while (await _options.CodeExistsAsync(type, code))
            code = baseCode + (++n);
        return code;
    }

    private static MasterOptionDto ToDto(MasterOption o)
        => new(o.Id, o.Type, o.Code, o.NameEn, o.NameGu, o.SortOrder, o.IsActive);

    // ---------- office routing ----------

    private async Task<string> RouteOfficeCodeAsync(AreaType areaType)
        => await _options.GetRoutingOfficeAsync(areaType) ?? (areaType == AreaType.Urban ? "deo" : "dpeo");

    public async Task<OfficeRoutingDto> OfficeRoutingAsync()
        => new(await RouteOfficeCodeAsync(AreaType.Urban), await RouteOfficeCodeAsync(AreaType.Rural));

    public async Task<ServiceResult<object?>> UpdateOfficeRoutingAsync(UpdateOfficeRoutingRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.Urban) || string.IsNullOrWhiteSpace(req.Rural))
            return ServiceResult<object?>.Fail(ServiceErrorKind.BadRequest, "Both Urban and Rural need an office.");
        if (await _options.GetActiveCodeAsync(MasterOptionType.Office, req.Urban) is null)
            return ServiceResult<object?>.Fail(ServiceErrorKind.BadRequest, "Unknown office for Urban.");
        if (await _options.GetActiveCodeAsync(MasterOptionType.Office, req.Rural) is null)
            return ServiceResult<object?>.Fail(ServiceErrorKind.BadRequest, "Unknown office for Rural.");

        await _options.SetRoutingOfficeAsync(AreaType.Urban, req.Urban);
        await _options.SetRoutingOfficeAsync(AreaType.Rural, req.Rural);
        return ServiceResult.Ok();
    }

    private async Task EnsureOfficerAsync(string email, string fullName, Guid districtId, string officeCode)
    {
        if (await _users.GetByEmailAsync(email) is not null) return;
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
        await _users.InsertAsync(user);
    }
}
