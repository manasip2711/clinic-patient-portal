using System.Collections.Concurrent;
using System.Globalization;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using ChiroPortal_Backend.Data;
using ChiroPortal_Backend.Models;

namespace ChiroPortal_Backend.Services;

public interface IAcuitySyncService
{
    /// <summary>Saves one booking that Acuity told us about (webhook). Returns false if Acuity could not be reached.</summary>
    Task<bool> SyncAppointmentAsync(string acuityAppointmentId);

    /// <summary>Asks Acuity for this patient's bookings and saves them (at most once a minute per patient).</summary>
    Task SyncForPatientAsync(int userId);
}

/// <summary>Copies Acuity bookings into our AcuityAppointments table, matched to a patient by email.</summary>
public class AcuitySyncService : IAcuitySyncService
{
    private static readonly ConcurrentDictionary<int, DateTime> LastPatientSync = new();
    private static readonly TimeSpan PatientSyncGap = TimeSpan.FromMinutes(1);

    private readonly AppDbContext _db;
    private readonly IAcuityService _acuity;
    private readonly ILogger<AcuitySyncService> _logger;

    public AcuitySyncService(AppDbContext db, IAcuityService acuity, ILogger<AcuitySyncService> logger)
    {
        _db = db;
        _acuity = acuity;
        _logger = logger;
    }

    public async Task<bool> SyncAppointmentAsync(string acuityAppointmentId)
    {
        var data = await _acuity.GetAppointmentAsync(acuityAppointmentId);
        if (data == null) return false;
        await SaveAsync(new[] { data.Value }, onlyUserId: null);
        return true;
    }

    public async Task SyncForPatientAsync(int userId)
    {
        if (!_acuity.IsConfigured) return;
        var now = DateTime.UtcNow;
        if (LastPatientSync.TryGetValue(userId, out var last) && now - last < PatientSyncGap) return;
        LastPatientSync[userId] = now;

        var email = await _db.Users.Where(u => u.Id == userId).Select(u => u.Email).FirstOrDefaultAsync();
        if (string.IsNullOrWhiteSpace(email)) return;
        await SaveAsync(await _acuity.GetAppointmentsByEmailAsync(email), onlyUserId: userId);
    }

    /// <summary>The parts of an Acuity booking we keep. Null when the booking cannot be read.</summary>
    internal sealed record Booking(string Id, string Email, string Type, string? Calendar, string? CalendarId,
                                   DateOnly Date, TimeOnly Time, int? Duration, bool Canceled);

    /// <summary>Reads one booking from Acuity's JSON, e.g. "datetime": "2026-10-28T09:30:00-0500".</summary>
    internal static Booking? Read(JsonElement a)
    {
        string? Text(string name) => a.TryGetProperty(name, out var v)
            ? v.ValueKind switch { JsonValueKind.String => v.GetString(), JsonValueKind.Number => v.GetRawText(), _ => null }
            : null;

        var id = Text("id");
        var when = Text("datetime");
        if (string.IsNullOrWhiteSpace(id) || string.IsNullOrWhiteSpace(when)) return null;

        // The time is the clinic's own clock time, so keep the date and time as written (ignore the "-0500" part)
        if (when.Length < 16 || !DateTime.TryParseExact(when[..16], "yyyy-MM-dd'T'HH:mm", CultureInfo.InvariantCulture,
                DateTimeStyles.None, out var local)) return null;

        var canceled = a.TryGetProperty("canceled", out var c) && c.ValueKind == JsonValueKind.True;
        int? duration = int.TryParse(Text("duration"), out var d) ? d : null;

        return new Booking(id.Trim(), (Text("email") ?? "").Trim().ToLowerInvariant(),
            Truncate(Text("type"), 200) ?? "Appointment", Truncate(Text("calendar"), 100), Text("calendarID"),
            DateOnly.FromDateTime(local), TimeOnly.FromDateTime(local), duration, canceled);
    }

    private static string? Truncate(string? s, int max) => s == null ? null : s.Length <= max ? s : s[..max];

    private async Task SaveAsync(IEnumerable<JsonElement> items, int? onlyUserId)
    {
        foreach (var item in items)
        {
            var b = Read(item);
            if (b == null) continue;
            if (_acuity.CalendarId != null && b.CalendarId != _acuity.CalendarId) continue;   // another calendar

            // Find the patient by the email used in Acuity (our emails are saved in lowercase)
            var userId = onlyUserId ?? await _db.Users.Where(u => u.Email == b.Email).Select(u => (int?)u.Id).FirstOrDefaultAsync();
            if (userId == null)
            {
                _logger.LogInformation("Acuity booking {Id} has no matching patient account; skipped", b.Id);
                continue;
            }

            var row = await _db.AcuityAppointments.FirstOrDefaultAsync(x => x.AcuityAppointmentId == b.Id);
            if (row == null)
            {
                row = new AcuityAppointment { AcuityAppointmentId = b.Id, UserId = userId.Value, CreatedAtUtc = DateTime.UtcNow };
                _db.AcuityAppointments.Add(row);
            }
            else if (row.UserId != userId.Value) continue;   // never move a booking to another patient

            row.AppointmentType = b.Type;
            row.Calendar = b.Calendar;
            row.Date = b.Date;
            row.Time = b.Time;
            row.DurationMinutes = b.Duration;
            row.Status = b.Canceled ? "Cancelled" : "Confirmed";
            row.UpdatedAtUtc = DateTime.UtcNow;
        }
        await _db.SaveChangesAsync();
    }
}
