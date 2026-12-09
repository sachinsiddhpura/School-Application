namespace SchoolApp.Infrastructure.Storage;

/// <summary>
/// Local-disk stand-in for GSDC object storage, used in development so the app doesn't depend on
/// a third-party registry (MinIO's Docker Hub / Quay images both require login as of this
/// writing). Presigned semantics are reproduced with HMAC-signed, time-limited URLs served by
/// FilesController, instead of real S3 presigning - same security property (a bearer-token-free,
/// expiring link), different implementation. Swap IDocumentStorageService's registration back to
/// S3DocumentStorageService for GSDC in production; nothing else changes.
/// </summary>
public class LocalFileStorageOptions
{
    public string RootPath { get; set; } = "/src/data/documents";
    public string PublicBaseUrl { get; set; } = "http://localhost:8080";
    public string SigningKey { get; set; } = "dev-only-file-signing-key-change-me";
}
