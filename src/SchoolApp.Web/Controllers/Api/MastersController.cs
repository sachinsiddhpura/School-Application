using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SchoolApp.Common;
using SchoolApp.IService;
using SchoolApp.Model.Dtos;

namespace SchoolApp.Web.Controllers.Api;

/// <summary>District / taluka / village master, mirroring the POC's admin "Masters" tab.
/// Read endpoints are public (needed for registration and the application form); writes are admin-only.</summary>
[ApiController]
[Route("api/masters")]
public class MastersController : ControllerBase
{
    private readonly IMasterService _masters;

    public MastersController(IMasterService masters)
    {
        _masters = masters;
    }

    [HttpGet("districts")]
    public async Task<ActionResult<List<DistrictDto>>> Districts() => await _masters.DistrictsAsync();

    [HttpGet("districts/{districtId:guid}/talukas")]
    public async Task<ActionResult<List<TalukaDto>>> Talukas(Guid districtId) => await _masters.TalukasAsync(districtId);

    [HttpGet("talukas/{talukaId:guid}/villages")]
    public async Task<ActionResult<List<VillageDto>>> Villages(Guid talukaId) => await _masters.VillagesAsync(talukaId);

    // ---------- form dropdown options (medium, category, act, document rejection reasons) ----------

    [HttpGet("options")]
    public async Task<ActionResult<List<MasterOptionDto>>> Options() => await _masters.OptionsAsync();

    [HttpGet("options/all")]
    [Authorize(Roles = nameof(AppRole.Admin))]
    public async Task<ActionResult<List<MasterOptionDto>>> AllOptions() => await _masters.AllOptionsAsync();

    [HttpPost("options")]
    [Authorize(Roles = nameof(AppRole.Admin))]
    public async Task<ActionResult<MasterOptionDto>> CreateOption(CreateMasterOptionRequest req)
        => await _masters.CreateOptionAsync(req);

    [HttpPut("options/{id:guid}")]
    [Authorize(Roles = nameof(AppRole.Admin))]
    public async Task<IActionResult> UpdateOption(Guid id, UpdateMasterOptionRequest req)
        => this.ToNoContentResult(await _masters.UpdateOptionAsync(id, req));

    [HttpDelete("options/{id:guid}")]
    [Authorize(Roles = nameof(AppRole.Admin))]
    public async Task<IActionResult> DeleteOption(Guid id)
        => this.ToNoContentResult(await _masters.DeleteOptionAsync(id));

    [HttpPost("districts")]
    [Authorize(Roles = nameof(AppRole.Admin))]
    public async Task<ActionResult<DistrictDto>> CreateDistrict(UpsertDistrictRequest req)
        => this.ToActionResult(await _masters.CreateDistrictAsync(req));

    [HttpPut("districts/{id:guid}")]
    [Authorize(Roles = nameof(AppRole.Admin))]
    public async Task<IActionResult> UpdateDistrict(Guid id, UpsertDistrictRequest req)
        => this.ToNoContentResult(await _masters.UpdateDistrictAsync(id, req));

    [HttpDelete("districts/{id:guid}")]
    [Authorize(Roles = nameof(AppRole.Admin))]
    public async Task<IActionResult> DeleteDistrict(Guid id)
        => this.ToNoContentResult(await _masters.DeleteDistrictAsync(id));

    [HttpPost("districts/{districtId:guid}/talukas")]
    [Authorize(Roles = nameof(AppRole.Admin))]
    public async Task<ActionResult<TalukaDto>> CreateTaluka(Guid districtId, UpsertTalukaRequest req)
        => this.ToActionResult(await _masters.CreateTalukaAsync(districtId, req));

    [HttpPut("talukas/{id:guid}")]
    [Authorize(Roles = nameof(AppRole.Admin))]
    public async Task<IActionResult> UpdateTaluka(Guid id, UpsertTalukaRequest req)
        => this.ToNoContentResult(await _masters.UpdateTalukaAsync(id, req));

    [HttpDelete("talukas/{id:guid}")]
    [Authorize(Roles = nameof(AppRole.Admin))]
    public async Task<IActionResult> DeleteTaluka(Guid id)
        => this.ToNoContentResult(await _masters.DeleteTalukaAsync(id));

    [HttpPost("talukas/{talukaId:guid}/villages")]
    [Authorize(Roles = nameof(AppRole.Admin))]
    public async Task<ActionResult<VillageDto>> CreateVillage(Guid talukaId, UpsertVillageRequest req)
        => this.ToActionResult(await _masters.CreateVillageAsync(talukaId, req));

    [HttpPut("villages/{id:guid}")]
    [Authorize(Roles = nameof(AppRole.Admin))]
    public async Task<IActionResult> UpdateVillage(Guid id, UpsertVillageRequest req)
        => this.ToNoContentResult(await _masters.UpdateVillageAsync(id, req));

    [HttpDelete("villages/{id:guid}")]
    [Authorize(Roles = nameof(AppRole.Admin))]
    public async Task<IActionResult> DeleteVillage(Guid id)
        => this.ToNoContentResult(await _masters.DeleteVillageAsync(id));

    // ---------- office routing: which office (by Code) handles Urban vs. Rural applications ----------

    [HttpGet("office-routing")]
    public async Task<ActionResult<OfficeRoutingDto>> OfficeRouting() => await _masters.OfficeRoutingAsync();

    [HttpPut("office-routing")]
    [Authorize(Roles = nameof(AppRole.Admin))]
    public async Task<IActionResult> UpdateOfficeRouting(UpdateOfficeRoutingRequest req)
        => this.ToNoContentResult(await _masters.UpdateOfficeRoutingAsync(req));
}
