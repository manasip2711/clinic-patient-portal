using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Text;
using Microsoft.EntityFrameworkCore;
using ChiroPortal_Backend.Data;

namespace ChiroPortal_Backend.Services;

/// <summary>
/// "Forgot your password?": e-mails a one-time link that expires, then lets the person choose a new password.
///
/// The link needs NO database table. It holds the user id and the expiry time, signed with a secret key AND the
/// user's current password hash. So the link:
///   - expires after <see cref="LinkLifetime"/>,
///   - stops working as soon as the password is changed (it can be used only once),
///   - cannot be made up or edited by anyone without the server's secret key.
/// </summary>
public class PasswordResetService
{
    public static readonly TimeSpan LinkLifetime = TimeSpan.FromMinutes(30);
    private const int MaxRequestsPerEmail = 3;      // per 15 minutes, so nobody can flood a patient's inbox
    private const int MaxRequestsPerComputer = 10;  // per 15 minutes
    private static readonly TimeSpan RequestWindow = TimeSpan.FromMinutes(15);
    private static readonly ConcurrentDictionary<string, List<DateTime>> Requests = new();

    private readonly AppDbContext _db;
    private readonly IEmailSender _email;
    private readonly ILogger<PasswordResetService> _logger;

    public PasswordResetService(AppDbContext db, IEmailSender email, ILogger<PasswordResetService> logger)
    {
        _db = db;
        _email = email;
        _logger = logger;
    }

    /// <summary>
    /// Sends the reset e-mail if the address has an account. Always "succeeds" for the caller, so the page never
    /// reveals which e-mail addresses are registered. Returns false only when too many requests were made.
    /// </summary>
    public async Task<bool> RequestAsync(string email, string? ipAddress)
    {
        email = email.Trim().ToLowerInvariant();
        if (!Allow("email:" + email, MaxRequestsPerEmail) || !Allow("ip:" + (ipAddress ?? "unknown"), MaxRequestsPerComputer))
            return false;

        var user = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Email == email);
        if (user == null || !user.IsAccessGranted) return true;   // same answer as when the e-mail exists

        var link = $"{FrontendBaseUrl()}/?view=reset-password&token={Uri.EscapeDataString(CreateToken(user.Id, user.PasswordHash))}";
        var body =
            $"Hello {user.FirstName},\n\n" +
            "We received a request to reset the password for your Demo Chiropractic Clinic account.\n\n" +
            $"To choose a new password, open this link within {LinkLifetime.TotalMinutes:0} minutes:\n{link}\n\n" +
            "If you did not ask for this, you can ignore this e-mail. Your password will not change.\n\n" +
            "Need help? Call the office at 555-010-0100.\n";

        if (!_email.IsConfigured)
        {
            // Local testing only: e-mail is not set up yet, so show the link in the backend window instead.
            _logger.LogWarning("E-mail is not set up (SmtpHost/SmtpFrom in .env). Password reset link for user {UserId}: {Link}", user.Id, link);
            return true;
        }
        try
        {
            await _email.SendAsync(user.Email, "Reset your Demo Chiropractic Clinic password", body);
        }
        catch (Exception ex)
        {
            // Never tell the visitor; the office can check the backend log.
            _logger.LogError(ex, "Could not send the password reset e-mail to user {UserId}", user.Id);
        }
        return true;
    }

    /// <summary>Sets the new password when the link is genuine and still valid. Returns an error message, or null.</summary>
    public async Task<string?> ResetAsync(string token, string newPassword)
    {
        const string invalid = "This reset link is not valid any more. Please ask for a new one.";
        if (!TryReadToken(token, out var userId, out var expires, out var signature)) return invalid;
        if (DateTimeOffset.UtcNow > expires) return "This reset link has expired. Please ask for a new one.";

        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId);
        if (user == null || !user.IsAccessGranted) return invalid;

        var expected = Sign(userId, expires, user.PasswordHash);
        if (!CryptographicOperations.FixedTimeEquals(expected, signature)) return invalid;   // wrong, edited, or already used

        user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(newPassword);
        await _db.SaveChangesAsync();
        _logger.LogInformation("Password reset for user {UserId}", user.Id);
        return null;
    }

    // ── the link's token: base64url("userId.expiresUnix") + "." + base64url(signature) ──

    private static string CreateToken(int userId, string passwordHash)
    {
        var expires = DateTimeOffset.UtcNow.Add(LinkLifetime);
        var payload = Encoding.UTF8.GetBytes($"{userId}.{expires.ToUnixTimeSeconds()}");
        return $"{Base64Url(payload)}.{Base64Url(Sign(userId, expires, passwordHash))}";
    }

    private static bool TryReadToken(string token, out int userId, out DateTimeOffset expires, out byte[] signature)
    {
        userId = 0; expires = default; signature = [];
        var parts = (token ?? "").Split('.');
        if (parts.Length != 2) return false;
        try
        {
            var payload = Encoding.UTF8.GetString(FromBase64Url(parts[0])).Split('.');
            signature = FromBase64Url(parts[1]);
            if (payload.Length != 2 || !int.TryParse(payload[0], out userId) || !long.TryParse(payload[1], out var unix)) return false;
            expires = DateTimeOffset.FromUnixTimeSeconds(unix);
            return true;
        }
        catch (FormatException) { return false; }
        catch (ArgumentOutOfRangeException) { return false; }
    }

    private static byte[] Sign(int userId, DateTimeOffset expires, string passwordHash)
    {
        // A key of its own, made from the JWT secret (so no new setting is needed)
        var secret = Environment.GetEnvironmentVariable("JwtSecretKey") ?? throw new InvalidOperationException("JwtSecretKey is not set.");
        var key = HMACSHA256.HashData(Encoding.UTF8.GetBytes(secret), Encoding.UTF8.GetBytes("space-chiro password reset"));
        return HMACSHA256.HashData(key, Encoding.UTF8.GetBytes($"{userId}.{expires.ToUnixTimeSeconds()}.{passwordHash}"));
    }

    private static string Base64Url(byte[] bytes) => Convert.ToBase64String(bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_');

    private static byte[] FromBase64Url(string text)
    {
        var s = text.Replace('-', '+').Replace('_', '/');
        return Convert.FromBase64String(s.PadRight(s.Length + (4 - s.Length % 4) % 4, '='));
    }

    // The website address used in the e-mail: the first of FrontendUrls in .env, else the local site
    private static string FrontendBaseUrl() =>
        (Environment.GetEnvironmentVariable("FrontendUrls") ?? "")
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(url => url.TrimEnd('/'))
            .FirstOrDefault() ?? "http://localhost:3000";

    // At most "max" requests per key in the last 15 minutes
    private static bool Allow(string key, int max)
    {
        var now = DateTime.UtcNow;
        var times = Requests.GetOrAdd(key, _ => new List<DateTime>());
        lock (times)
        {
            times.RemoveAll(t => now - t > RequestWindow);
            if (times.Count >= max) return false;
            times.Add(now);
            return true;
        }
    }
}
