namespace SchoolApp.Domain.Entities;

/// <summary>
/// One uploaded document. The file bytes live in object storage (GSDC in production, MinIO in
/// dev); this row only keeps the storage key and review state. See IDocumentStorageService.
/// </summary>
public class ApplicationDocument
{
    public Guid Id { get; set; }

    public Guid ApplicationId { get; set; }
    public SchoolApplication? Application { get; set; }

    /// <summary>Field key from the form definition, e.g. "na_record_doc", "bu_certificate_doc".</summary>
    public string DocKey { get; set; } = string.Empty;
    public string SectionKey { get; set; } = string.Empty;

    public string FileName { get; set; } = string.Empty;
    public string ContentType { get; set; } = string.Empty;
    public long SizeBytes { get; set; }

    /// <summary>Object key in the document storage bucket.</summary>
    public string StorageKey { get; set; } = string.Empty;

    public DocumentReviewStatus ReviewStatus { get; set; } = DocumentReviewStatus.Pending;
    public string? RejectReason { get; set; }
    public string? RejectRemarks { get; set; }
    public Guid? ReviewedByUserId { get; set; }
    public DateTime? ReviewedAt { get; set; }

    public DateTime UploadedAt { get; set; } = DateTime.UtcNow;
}
