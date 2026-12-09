namespace SchoolApp.Infrastructure.Storage;

/// <summary>
/// Document repository / object storage abstraction. In production this targets GSDC's
/// S3-compatible bucket; in dev it targets a local MinIO container with the same protocol,
/// so no code changes are needed between environments - only configuration.
/// </summary>
public interface IDocumentStorageService
{
    /// <summary>A presigned URL the browser can PUT the file bytes to directly, bypassing the app server.</summary>
    Task<Uri> GetUploadUrlAsync(string objectKey, string contentType, TimeSpan expiry, CancellationToken ct = default);

    /// <summary>A presigned, time-limited URL to GET (view/download) a stored document.</summary>
    Task<Uri> GetDownloadUrlAsync(string objectKey, TimeSpan expiry, CancellationToken ct = default);

    Task DeleteAsync(string objectKey, CancellationToken ct = default);

    /// <summary>Builds a storage key that groups documents by application and field, e.g. "applications/{appId}/{docKey}/{fileName}".</summary>
    string BuildObjectKey(Guid applicationId, string docKey, string fileName);
}
