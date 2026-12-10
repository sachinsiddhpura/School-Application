using Microsoft.AspNetCore.Identity;

namespace SchoolApp.Domain.Entities;

/// <summary>
/// Extends Identity's user with the portal-specific profile fields. Officers are scoped to one
/// district + office; head office and admin see across all districts.
/// </summary>
public class ApplicationUser : IdentityUser<Guid>
{
    public string FullName { get; set; } = string.Empty;
    public AppRole Role { get; set; }

    public Guid? DistrictId { get; set; }
    public District? District { get; set; }
    /// <summary>The stable Code of a MasterOption of type Office - see OfficeRoutingRule.</summary>
    public string? OfficeCode { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
