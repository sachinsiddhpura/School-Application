using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SchoolApp.Common;
using SchoolApp.IService;
using SchoolApp.Model.Dtos;

namespace SchoolApp.Web.Controllers.Api;

/// <summary>District master, mirroring the POC's admin "Masters" tab. Read is public (needed for
/// registration and the application form); writes are admin-only.</summary>
[ApiController]
[Route("api/masters/districts")]
public class DistrictMasterController : ControllerBase
{
    private readonly IDistrictMasterService _districts;

    public DistrictMasterController(IDistrictMasterService districts)
    {
        _districts = districts;
    }

    [HttpGet]
    public async Task<ActionResult<List<DistrictDto>>> List() => await _districts.ListAsync();

    [HttpPost]
    [Authorize(Roles = nameof(AppRole.Admin))]
    public async Task<ActionResult<DistrictDto>> Create(UpsertDistrictRequest req)
        => this.ToActionResult(await _districts.CreateAsync(req));

    [HttpPut("{id:guid}")]
    [Authorize(Roles = nameof(AppRole.Admin))]
    public async Task<IActionResult> Update(Guid id, UpsertDistrictRequest req)
        => this.ToNoContentResult(await _districts.UpdateAsync(id, req));

    [HttpDelete("{id:guid}")]
    [Authorize(Roles = nameof(AppRole.Admin))]
    public async Task<IActionResult> Delete(Guid id)
        => this.ToNoContentResult(await _districts.DeleteAsync(id));
}
