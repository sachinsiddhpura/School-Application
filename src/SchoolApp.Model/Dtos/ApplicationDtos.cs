using SchoolApp.Common;

namespace SchoolApp.Model.Dtos;

public record CreateApplicationRequest(ApplicationType Type, string SchoolName, string Medium, string SchoolType,
    AreaType AreaType, Guid DistrictId, Guid? TalukaId, Guid? VillageId);

public record SaveApplicationRequest(string FormDataJson, int CurrentStep, int ReachedStep, string? SchoolName, decimal? FeeAmount,
    string? Medium, string? SchoolType, Guid? DistrictId, Guid? TalukaId, Guid? VillageId, AreaType? AreaType);

public record ApplicationSummaryDto(Guid Id, string? AppNo, ApplicationType Type, ApplicationStatus Status,
    string SchoolName, string? TrustName, string DistrictNameEn, decimal FeeAmount, DateTime CreatedAt, DateTime? SubmittedAt,
    bool IsTransferred, string? FromOfficeCode, string? FromDistrictNameEn, string? TransferReason);

public record ApplicationDetailDto(Guid Id, string? AppNo, ApplicationType Type, ApplicationStatus Status,
    string SchoolName, string Medium, string SchoolType, AreaType AreaType,
    Guid DistrictId, Guid? TalukaId, Guid? VillageId, decimal FeeAmount,
    int CurrentStep, int ReachedStep, string FormDataJson,
    Guid RouteDistrictId, string RouteOffice,
    DateTime CreatedAt, DateTime? SubmittedAt, List<ApplicationDocumentDto> Documents,
    List<DecisionDto> Decisions, AppealDto? Appeal, List<PaymentDto> Payments,
    List<TransferDto> Transfers, List<HistoryDto> History);

public record ApplicationDocumentDto(Guid Id, string DocKey, string SectionKey, string FileName, string ContentType,
    long SizeBytes, DocumentReviewStatus ReviewStatus, string? RejectReason, string? RejectRemarks, DateTime UploadedAt);

public record DecisionDto(Guid Id, DecisionKind Kind, DecisionOutcome Outcome, string DecidedByName,
    string? Office, string OrderNo, DateTime OutwardDate, string DetailsJson, DateTime DecidedAt);

public record AppealDto(Guid Id, string No, int Seq, string Representative, string Grounds, DateTime FiledAt, DecisionDto? Decision);

public record PaymentDto(Guid Id, decimal Amount, string Method, PaymentStatus Status, string TransactionNo, string? ReceiptNo, DateTime? PaidAt);

public record TransferDto(Guid Id, Guid FromDistrictId, string FromOffice, Guid ToDistrictId, string ToOffice,
    string Reason, string TransferredByName, DateTime TransferredAt);

public record HistoryDto(Guid Id, string Event, string? Note, string ByName, DateTime At);

public record RequestUploadUrlRequest(string DocKey, string SectionKey, string FileName, string ContentType, long SizeBytes);
public record RequestUploadUrlResponse(Guid DocumentId, string UploadUrl, string ObjectKey);
public record DownloadUrlResponse(string Url);

public record ConfirmPaymentRequest(string Method, decimal Amount);
public record PaymentResultDto(ApplicationDetailDto Application, string TransactionNo, string ReceiptNo);

public record DocumentReviewRequest(DocumentReviewStatus Status, string? RejectReason, string? RejectRemarks);

public record DecisionRequest(DecisionOutcome Outcome, string OrderNo, DateTime OutwardDate, string DetailsJson);

public record TransferRequest(Guid ToDistrictId, string ToOffice, string Reason);

public record AppealRequest(string Representative, string Grounds);
