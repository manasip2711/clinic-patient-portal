using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace ChiroPortal_Backend.Services;

public class AcuityService : IAcuityService
{
    private readonly HttpClient _http;
    private readonly ILogger<AcuityService> _logger;
    private readonly string? _apiKey;

    public AcuityService(HttpClient http, IConfiguration config, ILogger<AcuityService> logger)
    {
        _http = http;
        _logger = logger;

        // Same style as the rest of Program.cs: .env first, then appsettings.json ("Acuity": { ... })
        var userId = Environment.GetEnvironmentVariable("AcuityUserId") ?? config["Acuity:UserId"];
        _apiKey = Environment.GetEnvironmentVariable("AcuityApiKey") ?? config["Acuity:ApiKey"];
        var calendar = Environment.GetEnvironmentVariable("AcuityCalendarId") ?? config["Acuity:CalendarId"];
        CalendarId = string.IsNullOrWhiteSpace(calendar) ? null : calendar.Trim();

        IsConfigured = !string.IsNullOrWhiteSpace(userId) && !string.IsNullOrWhiteSpace(_apiKey);
        if (IsConfigured)
        {
            // Acuity uses "Basic" sign-in: user id and API key
            var token = Convert.ToBase64String(Encoding.ASCII.GetBytes($"{userId!.Trim()}:{_apiKey!.Trim()}"));
            _http.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Basic", token);
        }
    }

    public bool IsConfigured { get; }
    public string? CalendarId { get; }

    public bool IsValidSignature(string rawBody, string? signature)
    {
        if (!IsConfigured || string.IsNullOrWhiteSpace(signature)) return false;
        return SignatureMatches(rawBody, signature, _apiKey!.Trim());
    }

    /// <summary>Acuity signs each webhook: base64( HMAC-SHA256( raw body, API key ) ) in the "x-acuity-signature" header.</summary>
    internal static bool SignatureMatches(string rawBody, string signature, string apiKey)
    {
        using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(apiKey));
        var expected = Convert.ToBase64String(hmac.ComputeHash(Encoding.UTF8.GetBytes(rawBody)));
        // Compare in constant time, so the signature cannot be guessed piece by piece
        return CryptographicOperations.FixedTimeEquals(Encoding.ASCII.GetBytes(expected), Encoding.ASCII.GetBytes(signature.Trim()));
    }

    public async Task<JsonElement?> GetAppointmentAsync(string appointmentId)
    {
        if (!IsConfigured || !long.TryParse(appointmentId, out _)) return null;
        try
        {
            using var response = await _http.GetAsync($"appointments/{appointmentId}?excludeForms=true");
            if (!response.IsSuccessStatusCode)
            {
                _logger.LogWarning("Acuity returned {Status} for appointment {Id}", (int)response.StatusCode, appointmentId);
                return null;
            }
            using var doc = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
            return doc.RootElement.Clone();
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or JsonException)
        {
            _logger.LogWarning(ex, "Could not reach Acuity for appointment {Id}", appointmentId);
            return null;
        }
    }

    public async Task<List<JsonElement>> GetAppointmentsByEmailAsync(string email)
    {
        var list = new List<JsonElement>();
        if (!IsConfigured || string.IsNullOrWhiteSpace(email)) return list;
        try
        {
            // showall = upcoming, past and canceled bookings
            var url = $"appointments?email={Uri.EscapeDataString(email.Trim())}&showall=true&max=100&excludeForms=true";
            if (CalendarId != null) url += $"&calendarID={Uri.EscapeDataString(CalendarId)}";
            using var response = await _http.GetAsync(url);
            if (!response.IsSuccessStatusCode)
            {
                _logger.LogWarning("Acuity returned {Status} when listing appointments", (int)response.StatusCode);
                return list;
            }
            using var doc = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
            if (doc.RootElement.ValueKind == JsonValueKind.Array)
                list.AddRange(doc.RootElement.EnumerateArray().Select(e => e.Clone()));
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or JsonException)
        {
            _logger.LogWarning(ex, "Could not reach Acuity to list appointments");
        }
        return list;
    }
}
