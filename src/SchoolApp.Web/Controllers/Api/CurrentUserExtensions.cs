using System.Security.Claims;
using SchoolApp.Domain;

namespace SchoolApp.Web.Controllers.Api;

public static class CurrentUserExtensions
{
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
