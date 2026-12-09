using System.Security.Cryptography;
using System.Text;

namespace SchoolApp.Infrastructure.Storage;

/// <summary>HMAC-SHA256 signing for the local-disk storage provider's time-limited URLs.</summary>
public static class FileUrlSigner
{
    public static string Sign(string objectKey, long expUnixSeconds, string secret)
    {
        using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(secret));
        var hash = hmac.ComputeHash(Encoding.UTF8.GetBytes($"{objectKey}:{expUnixSeconds}"));
        return Convert.ToHexString(hash);
    }

    public static bool Verify(string objectKey, long expUnixSeconds, string signature, string secret)
    {
        if (DateTimeOffset.UtcNow.ToUnixTimeSeconds() > expUnixSeconds) return false;
        var expected = Sign(objectKey, expUnixSeconds, secret);
        return CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(expected), Encoding.UTF8.GetBytes(signature));
    }
}
