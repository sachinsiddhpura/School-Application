using SchoolApp.Common;

namespace SchoolApp.Model.Service;

/// <summary>
/// A portal account row (table: AspNetUsers, kept as-is from the previous ASP.NET Identity schema
/// so no data migration was needed when Identity itself was removed). Officers are scoped to one
/// district + office; head office and admin see across all districts.
/// </summary>
public class UserModel
{
    public Guid Id { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string? Email { get; set; }
    public string? NormalizedEmail { get; set; }
    public string? UserName { get; set; }
    public string? NormalizedUserName { get; set; }
    public string? PasswordHash { get; set; }
    public string? PhoneNumber { get; set; }
    public bool PhoneNumberConfirmed { get; set; }
    public bool EmailConfirmed { get; set; }
    public bool TwoFactorEnabled { get; set; }
    public bool LockoutEnabled { get; set; } = true;
    /// <summary>UTC. A sentinel of DateTime.MaxValue means "disabled by an administrator" (see
    /// AccountService.Login) rather than a temporary brute-force lockout.</summary>
    public DateTime? LockoutEnd { get; set; }
    public int AccessFailedCount { get; set; }
    public string ConcurrencyStamp { get; set; } = Guid.NewGuid().ToString();
    public string SecurityStamp { get; set; } = Guid.NewGuid().ToString("N");

    public AppRole Role { get; set; }
    public Guid? DistrictId { get; set; }
    /// <summary>The stable Code of a MasterOption of type Office - see OfficeRoutingRule.</summary>
    public string? OfficeCode { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

/// <summary>Written into the session on login (see SessionWrapper) - the session-cookie equivalent
/// of what used to be the JWT's claims payload.</summary>
public class SessionUserModel
{
    public Guid UserId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public AppRole Role { get; set; }
    public Guid? DistrictId { get; set; }
    public string? OfficeCode { get; set; }
}
