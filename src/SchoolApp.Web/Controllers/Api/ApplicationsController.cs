using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SchoolApp.Common;
using SchoolApp.IService;
using SchoolApp.Model.Dtos;

namespace SchoolApp.Web.Controllers.Api;

[ApiController]
[Route("api/applications")]
[Authorize]
public class ApplicationsController : ControllerBase
{
    private readonly IApplicationService _applications;

    public ApplicationsController(IApplicationService applications)
    {
        _applications = applications;
    }

    [HttpPost]
    [Authorize(Roles = nameof(AppRole.Applicant))]
    public async Task<ActionResult<ApplicationDetailDto>> Create(CreateApplicationRequest req)
        => this.ToActionResult(await _applications.CreateAsync(User.Caller(), req));

    [HttpGet("mine")]
    [Authorize(Roles = nameof(AppRole.Applicant))]
    public async Task<ActionResult<List<ApplicationSummaryDto>>> Mine()
        => await _applications.MineAsync(User.Caller());

    [HttpGet]
    [Authorize(Roles = $"{nameof(AppRole.Officer)},{nameof(AppRole.HeadOffice)},{nameof(AppRole.Admin)}")]
    public async Task<ActionResult<List<ApplicationSummaryDto>>> List()
        => await _applications.ListAsync(User.Caller());

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApplicationDetailDto>> Get(Guid id)
        => this.ToActionResult(await _applications.GetAsync(id, User.Caller()));

    [HttpPut("{id:guid}")]
    [Authorize(Roles = nameof(AppRole.Applicant))]
    public async Task<IActionResult> Save(Guid id, SaveApplicationRequest req)
        => this.ToNoContentResult(await _applications.SaveAsync(id, User.Caller(), req));

    [HttpPost("{id:guid}/documents/upload-url")]
    [Authorize(Roles = nameof(AppRole.Applicant))]
    public async Task<ActionResult<RequestUploadUrlResponse>> RequestUploadUrl(Guid id, RequestUploadUrlRequest req)
        => this.ToActionResult(await _applications.RequestUploadUrlAsync(id, User.Caller(), req));

    [HttpDelete("{id:guid}/documents/{docId:guid}")]
    [Authorize(Roles = nameof(AppRole.Applicant))]
    public async Task<IActionResult> DeleteDocument(Guid id, Guid docId)
        => this.ToNoContentResult(await _applications.DeleteDocumentAsync(id, docId, User.Caller()));

    [HttpGet("{id:guid}/documents/{docId:guid}/download-url")]
    public async Task<ActionResult<DownloadUrlResponse>> DownloadUrl(Guid id, Guid docId)
        => this.ToActionResult(await _applications.DownloadUrlAsync(id, docId, User.Caller()));

    [HttpPost("{id:guid}/documents/{docId:guid}/review")]
    [Authorize(Roles = nameof(AppRole.Officer))]
    public async Task<IActionResult> ReviewDocument(Guid id, Guid docId, DocumentReviewRequest req)
        => this.ToNoContentResult(await _applications.ReviewDocumentAsync(id, docId, User.Caller(), req));

    [HttpPost("{id:guid}/payment")]
    [Authorize(Roles = nameof(AppRole.Applicant))]
    public async Task<ActionResult<PaymentResultDto>> Pay(Guid id, ConfirmPaymentRequest req)
        => this.ToActionResult(await _applications.PayAsync(id, User.Caller(), req));

    [HttpPost("{id:guid}/decision")]
    [Authorize(Roles = $"{nameof(AppRole.Officer)},{nameof(AppRole.HeadOffice)}")]
    public async Task<IActionResult> Decide(Guid id, DecisionRequest req)
        => this.ToNoContentResult(await _applications.DecideAsync(id, User.Caller(), req));

    [HttpPost("{id:guid}/transfer")]
    [Authorize(Roles = nameof(AppRole.Officer))]
    public async Task<IActionResult> Transfer(Guid id, TransferRequest req)
        => this.ToNoContentResult(await _applications.TransferAsync(id, User.Caller(), req));

    [HttpPost("{id:guid}/appeal")]
    [Authorize(Roles = nameof(AppRole.Applicant))]
    public async Task<IActionResult> FileAppeal(Guid id, AppealRequest req)
        => this.ToNoContentResult(await _applications.FileAppealAsync(id, User.Caller(), req));
}
