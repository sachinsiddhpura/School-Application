using SchoolApp.Common;
using SchoolApp.Model.Dtos;
using SchoolApp.Model.Service;

namespace SchoolApp.IService;

/// <summary>
/// Core application workflow: create/save the wizard draft, document upload bookkeeping, payment
/// (which submits the application), officer/head-office decisions, transfers between offices, and
/// appeals. Every method that needs to know who's calling and what they're allowed to see takes a
/// <see cref="SessionUserModel"/> for that caller - the Service layer has no HttpContext of its own.
/// </summary>
public interface IApplicationService
{
    Task<ServiceResult<ApplicationDetailDto>> CreateAsync(SessionUserModel caller, CreateApplicationRequest req);
    Task<List<ApplicationSummaryDto>> MineAsync(SessionUserModel caller);
    Task<List<ApplicationSummaryDto>> ListAsync(SessionUserModel caller);
    Task<ServiceResult<ApplicationDetailDto>> GetAsync(Guid id, SessionUserModel caller);
    Task<ServiceResult<object?>> SaveAsync(Guid id, SessionUserModel caller, SaveApplicationRequest req);

    Task<ServiceResult<RequestUploadUrlResponse>> RequestUploadUrlAsync(Guid id, SessionUserModel caller, RequestUploadUrlRequest req);
    Task<ServiceResult<object?>> DeleteDocumentAsync(Guid id, Guid docId, SessionUserModel caller);
    Task<ServiceResult<DownloadUrlResponse>> DownloadUrlAsync(Guid id, Guid docId, SessionUserModel caller);
    Task<ServiceResult<object?>> ReviewDocumentAsync(Guid id, Guid docId, SessionUserModel caller, DocumentReviewRequest req);

    Task<ServiceResult<PaymentResultDto>> PayAsync(Guid id, SessionUserModel caller, ConfirmPaymentRequest req);

    Task<ServiceResult<object?>> DecideAsync(Guid id, SessionUserModel caller, DecisionRequest req);
    Task<ServiceResult<object?>> TransferAsync(Guid id, SessionUserModel caller, TransferRequest req);
    Task<ServiceResult<object?>> FileAppealAsync(Guid id, SessionUserModel caller, AppealRequest req);

    // ---------- cross-feature existence checks, used by IUserService's account-delete guard ----------
    Task<bool> AnyByApplicantAsync(Guid applicantId);
    Task<bool> AnyDecidedByAsync(Guid userId);
}
