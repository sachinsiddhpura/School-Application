using SchoolApp.Common;
using SchoolApp.Model.Dtos;
using SchoolApp.Model.Service;

namespace SchoolApp.IService;

/// <summary>
/// Core application workflow: create/save the wizard draft, document upload bookkeeping, payment
/// (which submits the application), officer/head-office decisions, transfers between offices, and
/// appeals. Every method that needs to know who's calling and what they're allowed to see takes a
/// <see cref="UserSessionModel"/> for that caller - the Service layer has no HttpContext of its own.
/// </summary>
public interface IApplicationService
{
    Task<ServiceResult<ApplicationDetailDto>> CreateAsync(UserSessionModel caller, CreateApplicationRequest req);
    Task<List<ApplicationSummaryDto>> MineAsync(UserSessionModel caller);
    Task<List<ApplicationSummaryDto>> ListAsync(UserSessionModel caller);
    Task<ServiceResult<ApplicationDetailDto>> GetAsync(Guid id, UserSessionModel caller);
    Task<ServiceResult<object?>> SaveAsync(Guid id, UserSessionModel caller, SaveApplicationRequest req);

    Task<ServiceResult<RequestUploadUrlResponse>> RequestUploadUrlAsync(Guid id, UserSessionModel caller, RequestUploadUrlRequest req);
    Task<ServiceResult<object?>> DeleteDocumentAsync(Guid id, Guid docId, UserSessionModel caller);
    Task<ServiceResult<DownloadUrlResponse>> DownloadUrlAsync(Guid id, Guid docId, UserSessionModel caller);
    Task<ServiceResult<object?>> ReviewDocumentAsync(Guid id, Guid docId, UserSessionModel caller, DocumentReviewRequest req);

    Task<ServiceResult<PaymentResultDto>> PayAsync(Guid id, UserSessionModel caller, ConfirmPaymentRequest req);

    Task<ServiceResult<object?>> DecideAsync(Guid id, UserSessionModel caller, DecisionRequest req);
    Task<ServiceResult<object?>> TransferAsync(Guid id, UserSessionModel caller, TransferRequest req);
    Task<ServiceResult<object?>> FileAppealAsync(Guid id, UserSessionModel caller, AppealRequest req);
}
