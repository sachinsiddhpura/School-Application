using SchoolApp.Common;

namespace SchoolApp.IService;

/// <summary>Resolves the local-disk storage provider's signed upload/download links to an actual
/// file path, keeping the signature check and document lookup out of FilesController.</summary>
public interface IFileService
{
    ServiceResult<string> VerifyUpload(string key, long exp, string sig);
    Task<ServiceResult<FileDownloadInfo>> VerifyDownloadAsync(string key, long exp, string sig);
}

public record FileDownloadInfo(string Path, string ContentType, string FileName);
