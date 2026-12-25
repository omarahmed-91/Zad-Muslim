
using System.Security.Cryptography;

namespace ZadMuslim.Services;

public static class PasswordService
{
    private const int SaltSize = 16;
    private const int HashSize = 48;
    private const int Iterations = 100000;

    public static string Hash(string password)
    {
        byte[] salt = RandomNumberGenerator.GetBytes(SaltSize);

        byte[] hash = Rfc2898DeriveBytes.Pbkdf2(
            password,
            salt,
            Iterations,
            HashAlgorithmName.SHA256,
            HashSize
        );

        byte[] result = new byte[SaltSize + HashSize];

        Buffer.BlockCopy(salt, 0, result, 0, SaltSize);
        Buffer.BlockCopy(hash, 0, result, SaltSize, HashSize);

        return Convert.ToBase64String(result);
    }

    public static bool Verify(string password, string stored)
    {
        if (string.IsNullOrWhiteSpace(stored))
            return false;

        byte[] data;

        try
        {
            data = Convert.FromBase64String(stored);
        }
        catch (FormatException)
        {
            return false;
        }

        if (data.Length != SaltSize + HashSize)
            return false;

        byte[] salt = new byte[SaltSize];
        Buffer.BlockCopy(data, 0, salt, 0, SaltSize);

        byte[] expected = new byte[HashSize];
        Buffer.BlockCopy(data, SaltSize, expected, 0, HashSize);

        byte[] actual = Rfc2898DeriveBytes.Pbkdf2(
            password,
            salt,
            Iterations,
            HashAlgorithmName.SHA256,
            HashSize
        );

        return CryptographicOperations.FixedTimeEquals(
            expected,
            actual
        );
    }
}
