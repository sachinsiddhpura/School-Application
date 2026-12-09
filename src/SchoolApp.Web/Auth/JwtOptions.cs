namespace SchoolApp.Web.Auth;

/// <summary>Bound from the "Jwt" config section.</summary>
public class JwtOptions
{
    public string Issuer { get; set; } = "SchoolApp";
    public string Audience { get; set; } = "SchoolApp";
    /// <summary>Dev-only default; production MUST override via environment variable / secret store.</summary>
    public string SigningKey { get; set; } = "dev-signing-key-change-me-dev-signing-key-change-me";
    public int AccessTokenMinutes { get; set; } = 60;
}
