using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SchoolApp.Common;
using SchoolApp.IService;
using SchoolApp.Model.Dtos;

namespace SchoolApp.Web.Controllers.Api;

/// <summary>Admin-editable form dropdown options (medium, category, act, document rejection
/// reasons, office) and office routing (which office handles Urban vs. Rural applications).</summary>
[ApiController]
[Route("api/masters")]
public class MasterOptionController : ControllerBase
{
    private readonly IMasterOptionService _options;

    public MasterOptionController(IMasterOptionService options)
    {
        _options = options;
    }

    [HttpGet("options")]
    public async Task<ActionResult<List<MasterOptionDto>>> Options() => await _options.ActiveAsync();

    [HttpGet("options/all")]
    [Authorize(Roles = nameof(AppRole.Admin))]
    public async Task<ActionResult<List<MasterOptionDto>>> AllOptions() => await _options.AllAsync();

    [HttpPost("options")]
    [Authorize(Roles = nameof(AppRole.Admin))]
    public async Task<ActionResult<MasterOptionDto>> CreateOption(CreateMasterOptionRequest req)
        => await _options.CreateAsync(req);

    [HttpPut("options/{id:guid}")]
    [Authorize(Roles = nameof(AppRole.Admin))]
    public async Task<IActionResult> UpdateOption(Guid id, UpdateMasterOptionRequest req)
        => this.ToNoContentResult(await _options.UpdateAsync(id, req));

    [HttpDelete("options/{id:guid}")]
    [Authorize(Roles = nameof(AppRole.Admin))]
    public async Task<IActionResult> DeleteOption(Guid id)
        => this.ToNoContentResult(await _options.DeleteAsync(id));

    [HttpGet("office-routing")]
    public async Task<ActionResult<OfficeRoutingDto>> OfficeRouting() => await _options.OfficeRoutingAsync();

    [HttpPut("office-routing")]
    [Authorize(Roles = nameof(AppRole.Admin))]
    public async Task<IActionResult> UpdateOfficeRouting(UpdateOfficeRoutingRequest req)
        => this.ToNoContentResult(await _options.UpdateOfficeRoutingAsync(req));
}
