using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace SchoolApp.Security;

/// <summary>AES-CBC reversible encryption with a random key per call (never a hardcoded one).
/// Not currently used anywhere in the app - added for project-layout parity with the reference
/// project's Security layer, available if a future feature needs reversible field encryption.</summary>
public static class AESHelper
{
    private const int IvLength = 16;

    public static EncryptionResult Encrypt(string plainText)
    {
        var randomKey = GenerateRandomKey();
        var iv = GenerateIvFromKey(randomKey);

        using var aes = Aes.Create();
        aes.Key = Encoding.UTF8.GetBytes(randomKey);
        aes.IV = iv;
        aes.Mode = CipherMode.CBC;
        aes.Padding = PaddingMode.PKCS7;

        using var encryptor = aes.CreateEncryptor();
        var plainBytes = Encoding.UTF8.GetBytes(plainText);
        var encryptedBytes = encryptor.TransformFinalBlock(plainBytes, 0, plainBytes.Length);

        return new EncryptionResult(Convert.ToBase64String(encryptedBytes), randomKey);
    }

    public static string Decrypt(string encryptedDataBase64, string key)
    {
        var iv = GenerateIvFromKey(key);

        using var aes = Aes.Create();
        aes.Key = Encoding.UTF8.GetBytes(key);
        aes.IV = iv;
        aes.Mode = CipherMode.CBC;
        aes.Padding = PaddingMode.PKCS7;

        using var decryptor = aes.CreateDecryptor();
        var encryptedBytes = Convert.FromBase64String(encryptedDataBase64);
        var decryptedBytes = decryptor.TransformFinalBlock(encryptedBytes, 0, encryptedBytes.Length);

        return Encoding.UTF8.GetString(decryptedBytes);
    }

    public static T? DecryptToObject<T>(string encryptedDataBase64, string key)
        => JsonSerializer.Deserialize<T>(Decrypt(encryptedDataBase64, key));

    private static byte[] GenerateIvFromKey(string key)
        => SHA256.HashData(Encoding.UTF8.GetBytes(key))[..IvLength];

    private static string GenerateRandomKey()
        => Guid.NewGuid().ToString("N");
}
