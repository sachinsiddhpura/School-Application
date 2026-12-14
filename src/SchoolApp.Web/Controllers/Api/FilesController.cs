using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SchoolApp.IService;

namespace SchoolApp.Web.Controllers.Api;

/// <summary>
/// Serves the local-disk storage provider's signed upload/download URLs (dev-only stand-in for
/// GSDC's S3-compatible endpoint). Not used when DocumentStorage:Provider is "S3": then the
/// browser talks to the bucket directly and this controller is unreachable. Authentication here is
/// the signature itself (time-limited, tied to one object key), matching how a real presigned URL
/// would be the only credential required - all of that verification lives in IFileService.
/// </summary>
[ApiController]
[Route("api/files")]
[AllowAnonymous]
public class FilesController : ControllerBase
{
    private readonly IFileService _files;

    public FilesController(IFileService files)
    {
        _files = files;
    }

    [HttpPut("upload")]
    [RequestSizeLimit(60L * 1024 * 1024)]
    public async Task<IActionResult> Upload([FromQuery] string key, [FromQuery] long exp, [FromQuery] string sig)
    {
        var result = _files.VerifyUpload(key, exp, sig);
        if (!result.Success) return this.ToNoContentResult(result);

        await using var fs = new FileStream(result.Value!, FileMode.Create, FileAccess.Write);
        await Request.Body.CopyToAsync(fs);
        return Ok();
    }

    [HttpGet("download")]
    public async Task<IActionResult> Download([FromQuery] string key, [FromQuery] long exp, [FromQuery] string sig)
    {
        var result = await _files.VerifyDownloadAsync(key, exp, sig);
        if (!result.Success) return this.ToNoContentResult(result);

        return PhysicalFile(result.Value!.Path, result.Value.ContentType, result.Value.FileName);
    }
}
