namespace SchoolApp.Security;

/// <summary>An AES-CBC ciphertext paired with the random key that produced it. The key is
/// generated fresh per call, not hardcoded, so it must be stored alongside the ciphertext by the
/// caller (e.g. in the same database row) to allow decryption later.</summary>
public record EncryptionResult(string CipherTextBase64, string Key);
