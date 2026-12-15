using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SchoolApp.Common;
using SchoolApp.IService;
using SchoolApp.Model.Dtos;

namespace SchoolApp.Web.Controllers.Api;

/// <summary>Taluka master, mirroring the POC's admin "Masters" tab. Read is public (needed for
/// registration and the application form); writes are admin-only.</summary>
[ApiController]
[Route("api/masters")]
public class TalukaMasterController : ControllerBase
{
    private readonly ITalukaMasterService _talukas;

    public TalukaMasterController(ITalukaMasterService talukas)
    {
        _talukas = talukas;
    }

    [HttpGet("districts/{districtId:guid}/talukas")]
    public async Task<ActionResult<List<TalukaDto>>> List(Guid districtId) => await _talukas.ListAsync(districtId);

    [HttpPost("districts/{districtId:guid}/talukas")]
    [Authorize(Roles = nameof(AppRole.Admin))]
    public async Task<ActionResult<TalukaDto>> Create(Guid districtId, UpsertTalukaRequest req)
        => this.ToActionResult(await _talukas.CreateAsync(districtId, req));

    [HttpPut("talukas/{id:guid}")]
    [Authorize(Roles = nameof(AppRole.Admin))]
    public async Task<IActionResult> Update(Guid id, UpsertTalukaRequest req)
        => this.ToNoContentResult(await _talukas.UpdateAsync(id, req));

    [HttpDelete("talukas/{id:guid}")]
    [Authorize(Roles = nameof(AppRole.Admin))]
    public async Task<IActionResult> Delete(Guid id)
        => this.ToNoContentResult(await _talukas.DeleteAsync(id));
}
