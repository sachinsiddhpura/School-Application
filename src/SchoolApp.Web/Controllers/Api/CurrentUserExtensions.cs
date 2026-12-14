using System.Security.Claims;
using SchoolApp.Common;
using SchoolApp.Model.Service;

namespace SchoolApp.Web.Controllers.Api;

public static class CurrentUserExtensions
{
    /// <summary>Bundles the claims below into the context object every IApplicationService /
    /// IUserService method takes, since the Service layer has no ClaimsPrincipal of its own.</summary>
    public static UserSessionModel Caller(this ClaimsPrincipal user) => new()
    {
        UserId = user.UserId(),
        FullName = user.Name(),
        Email = user.FindFirstValue(ClaimTypes.Email) ?? "",
        Role = user.Role(),
        DistrictId = user.DistrictId(),
        OfficeCode = user.OfficeCode()
    };

    public static Guid UserId(this ClaimsPrincipal user)
        => Guid.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier) ?? user.FindFirstValue("sub")!);

    public static AppRole Role(this ClaimsPrincipal user)
        => Enum.Parse<AppRole>(user.FindFirstValue(ClaimTypes.Role)!);

    public static Guid? DistrictId(this ClaimsPrincipal user)
    {
        var v = user.FindFirstValue("districtId");
        return v is null ? null : Guid.Parse(v);
    }

    public static string? OfficeCode(this ClaimsPrincipal user) => user.FindFirstValue("office");

    public static string Name(this ClaimsPrincipal user) => user.FindFirstValue("name") ?? "";
}
