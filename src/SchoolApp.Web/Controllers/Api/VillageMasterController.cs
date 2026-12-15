using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SchoolApp.Common;
using SchoolApp.IService;
using SchoolApp.Model.Dtos;

namespace SchoolApp.Web.Controllers.Api;

/// <summary>Village master, mirroring the POC's admin "Masters" tab. Read is public (needed for
/// registration and the application form); writes are admin-only.</summary>
[ApiController]
[Route("api/masters")]
public class VillageMasterController : ControllerBase
{
    private readonly IVillageMasterService _villages;

    public VillageMasterController(IVillageMasterService villages)
    {
        _villages = villages;
    }

    [HttpGet("talukas/{talukaId:guid}/villages")]
    public async Task<ActionResult<List<VillageDto>>> List(Guid talukaId) => await _villages.ListAsync(talukaId);

    [HttpPost("talukas/{talukaId:guid}/villages")]
    [Authorize(Roles = nameof(AppRole.Admin))]
    public async Task<ActionResult<VillageDto>> Create(Guid talukaId, UpsertVillageRequest req)
        => this.ToActionResult(await _villages.CreateAsync(talukaId, req));

    [HttpPut("villages/{id:guid}")]
    [Authorize(Roles = nameof(AppRole.Admin))]
    public async Task<IActionResult> Update(Guid id, UpsertVillageRequest req)
        => this.ToNoContentResult(await _villages.UpdateAsync(id, req));

    [HttpDelete("villages/{id:guid}")]
    [Authorize(Roles = nameof(AppRole.Admin))]
    public async Task<IActionResult> Delete(Guid id)
        => this.ToNoContentResult(await _villages.DeleteAsync(id));
}
