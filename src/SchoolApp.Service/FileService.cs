using Microsoft.Extensions.Options;
using SchoolApp.Common;
using SchoolApp.Common.Storage;
using SchoolApp.IService;
using SchoolApp.MYSQL;

namespace SchoolApp.Service;

/// <summary>
/// Verifies the local-disk storage provider's signed upload/download links (dev-only stand-in for
/// GSDC's S3-compatible endpoint - see LocalFileDocumentStorageService) and resolves them to an
/// actual file path, keeping FilesController a thin HTTP-to-disk bridge. Not used when
/// DocumentStorage:Provider is "S3": then the browser talks to the bucket directly.
/// </summary>
public class FileService : IFileService
{
    private readonly LocalFileStorageOptions _options;
    private readonly LocalFileDocumentStorageService _storage;
    private readonly DocumentRepository _documents;

    public FileService(IOptions<LocalFileStorageOptions> options, LocalFileDocumentStorageService storage, DocumentRepository documents)
    {
        _options = options.Value;
        _storage = storage;
        _documents = documents;
    }

    public ServiceResult<string> VerifyUpload(string key, long exp, string sig)
    {
        if (!FileUrlSigner.Verify(key, exp, sig, _options.SigningKey))
            return ServiceResult<string>.Fail(ServiceErrorKind.Unauthorized, "Invalid or expired upload link.");
        var path = _storage.ResolvePath(key);
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        return ServiceResult<string>.Ok(path);
    }

    public async Task<ServiceResult<FileDownloadInfo>> VerifyDownloadAsync(string key, long exp, string sig)
    {
        if (!FileUrlSigner.Verify(key, exp, sig, _options.SigningKey))
            return ServiceResult<FileDownloadInfo>.Fail(ServiceErrorKind.Unauthorized, "Invalid or expired download link.");

        var path = _storage.ResolvePath(key);
        if (!File.Exists(path)) return ServiceResult<FileDownloadInfo>.Fail(ServiceErrorKind.NotFound, "Not found.");

        var doc = await _documents.GetByStorageKeyAsync(key);
        var contentType = doc?.ContentType ?? "application/octet-stream";
        var fileName = doc?.FileName ?? Path.GetFileName(path);
        return ServiceResult<FileDownloadInfo>.Ok(new FileDownloadInfo(path, contentType, fileName));
    }
}
