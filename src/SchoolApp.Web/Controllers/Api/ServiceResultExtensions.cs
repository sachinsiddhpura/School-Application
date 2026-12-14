using Microsoft.AspNetCore.Mvc;
using SchoolApp.Common;

namespace SchoolApp.Web.Controllers.Api;

/// <summary>Maps a Service-layer ServiceResult to the matching ActionResult, so every controller
/// action is a thin call into the Service layer plus one of these two lines.</summary>
public static class ServiceResultExtensions
{
    public static ActionResult<T> ToActionResult<T>(this ControllerBase c, ServiceResult<T> result)
        => result.Success ? c.Ok(result.Value) : ErrorResult(c, result);

    /// <summary>For writes that return no body on success (PUT/DELETE-style endpoints).</summary>
    public static IActionResult ToNoContentResult<T>(this ControllerBase c, ServiceResult<T> result)
        => result.Success ? c.NoContent() : ErrorResult(c, result);

    private static ActionResult ErrorResult<T>(ControllerBase c, ServiceResult<T> result) => result.ErrorKind switch
    {
        ServiceErrorKind.NotFound => c.NotFound(),
        ServiceErrorKind.Forbidden => c.Forbid(),
        ServiceErrorKind.Unauthorized => c.Unauthorized(new { error = result.Error }),
        ServiceErrorKind.Conflict => c.Conflict(new { error = result.Error }),
        _ => c.BadRequest(result.Errors is not null ? new { errors = result.Errors } : new { error = result.Error })
    };
}
