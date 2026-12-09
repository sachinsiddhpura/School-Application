using Microsoft.Extensions.Options;

namespace SchoolApp.Infrastructure.Storage;

public class LocalFileDocumentStorageService : IDocumentStorageService
{
    private readonly LocalFileStorageOptions _options;

    public LocalFileDocumentStorageService(IOptions<LocalFileStorageOptions> options)
    {
        _options = options.Value;
        Directory.CreateDirectory(_options.RootPath);
    }

    public string BuildObjectKey(Guid applicationId, string docKey, string fileName)
        => $"applications/{applicationId:N}/{docKey}/{Guid.NewGuid():N}-{fileName}";

    public Task<Uri> GetUploadUrlAsync(string objectKey, string contentType, TimeSpan expiry, CancellationToken ct = default)
        => Task.FromResult(BuildSignedUrl("upload", objectKey, expiry));

    public Task<Uri> GetDownloadUrlAsync(string objectKey, TimeSpan expiry, CancellationToken ct = default)
        => Task.FromResult(BuildSignedUrl("download", objectKey, expiry));

    public Task DeleteAsync(string objectKey, CancellationToken ct = default)
    {
        var path = ResolvePath(objectKey);
        if (File.Exists(path)) File.Delete(path);
        return Task.CompletedTask;
    }

    private Uri BuildSignedUrl(string action, string objectKey, TimeSpan expiry)
    {
        var exp = DateTimeOffset.UtcNow.Add(expiry).ToUnixTimeSeconds();
        var sig = FileUrlSigner.Sign(objectKey, exp, _options.SigningKey);
        var url = $"{_options.PublicBaseUrl}/api/files/{action}?key={Uri.EscapeDataString(objectKey)}&exp={exp}&sig={sig}";
        return new Uri(url);
    }

    public string ResolvePath(string objectKey)
    {
        // objectKey is server-generated (BuildObjectKey) and re-validated against the signature
        // before this is called from FilesController, so there is no untrusted path input here.
        var root = Path.GetFullPath(_options.RootPath);
        var full = Path.GetFullPath(Path.Combine(root, objectKey));
        if (!full.StartsWith(root, StringComparison.Ordinal))
            throw new InvalidOperationException("Invalid object key.");
        return full;
    }
}
