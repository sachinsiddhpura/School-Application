using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using SchoolApp.Infrastructure;
using SchoolApp.Infrastructure.Storage;

namespace SchoolApp.Web.Controllers.Api;

/// <summary>
/// Serves the local-disk storage provider's signed upload/download URLs (dev-only stand-in for
/// GSDC's S3-compatible endpoint - see LocalFileDocumentStorageService). Not used when
/// DocumentStorage:Provider is "S3": then the browser talks to the bucket directly and this
/// controller is unreachable, since IDocumentStorageService never hands out /api/files/* URLs.
/// Authentication here is the signature itself (time-limited, tied to one object key), matching
/// how a real presigned URL would be the only credential required.
/// </summary>
[ApiController]
[Route("api/files")]
[AllowAnonymous]
public class FilesController : ControllerBase
{
    private readonly LocalFileStorageOptions _options;
    private readonly LocalFileDocumentStorageService _storage;
    private readonly AppDbContext _db;

    public FilesController(IOptions<LocalFileStorageOptions> options, LocalFileDocumentStorageService storage, AppDbContext db)
    {
        _options = options.Value;
        _storage = storage;
        _db = db;
    }

    [HttpPut("upload")]
    [RequestSizeLimit(60L * 1024 * 1024)]
    public async Task<IActionResult> Upload([FromQuery] string key, [FromQuery] long exp, [FromQuery] string sig)
    {
        if (!FileUrlSigner.Verify(key, exp, sig, _options.SigningKey))
            return Unauthorized(new { error = "Invalid or expired upload link." });

        var path = _storage.ResolvePath(key);
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        await using var fs = new FileStream(path, FileMode.Create, FileAccess.Write);
        await Request.Body.CopyToAsync(fs);
        return Ok();
    }

    [HttpGet("download")]
    public async Task<IActionResult> Download([FromQuery] string key, [FromQuery] long exp, [FromQuery] string sig)
    {
        if (!FileUrlSigner.Verify(key, exp, sig, _options.SigningKey))
            return Unauthorized(new { error = "Invalid or expired download link." });

        var path = _storage.ResolvePath(key);
        if (!System.IO.File.Exists(path)) return NotFound();

        var doc = await _db.Documents.FirstOrDefaultAsync(d => d.StorageKey == key);
        var contentType = doc?.ContentType ?? "application/octet-stream";
        var fileName = doc?.FileName ?? Path.GetFileName(path);
        return PhysicalFile(path, contentType, fileName);
    }
}
