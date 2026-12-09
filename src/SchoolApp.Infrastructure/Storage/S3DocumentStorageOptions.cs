namespace SchoolApp.Infrastructure.Storage;

/// <summary>
/// Bound from the "DocumentStorage" config section. For GSDC in production, set ServiceUrl to
/// GSDC's S3-compatible endpoint and the real access/secret key; for local dev this points at
/// the MinIO container started by docker-compose.
/// </summary>
public class S3DocumentStorageOptions
{
    /// <summary>Endpoint the app server itself uses to reach the bucket (e.g. "http://minio:9000" inside Docker).</summary>
    public string ServiceUrl { get; set; } = "http://minio:9000";

    /// <summary>
    /// Endpoint used only to SIGN presigned URLs handed to the browser. SigV4 signs the request's
    /// Host header, so this must be the host the browser will actually connect to (e.g.
    /// "http://localhost:9000" in local dev, since the app container and the browser reach MinIO
    /// through different hostnames) - signing with the internal host would make MinIO reject the
    /// browser's request as a signature mismatch. In production (GSDC), both are typically the
    /// same public endpoint, so this can be left blank to fall back to ServiceUrl.
    /// </summary>
    public string? PublicServiceUrl { get; set; }

    public string AccessKey { get; set; } = "minioadmin";
    public string SecretKey { get; set; } = "minioadmin";
    public string BucketName { get; set; } = "school-app-documents";
    public string Region { get; set; } = "us-east-1";
    /// <summary>MinIO and most on-prem S3-compatible stores need path-style URLs (host/bucket/key).</summary>
    public bool ForcePathStyle { get; set; } = true;
}
