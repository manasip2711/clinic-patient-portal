using System.Text.Json;

namespace ChiroPortal_Backend.Services;

/// <summary>Talks to the Acuity Scheduling API (https://acuityscheduling.com/api/v1).
/// The keys come from .env: AcuityUserId and AcuityApiKey. Without them, Acuity is simply turned off.</summary>
public interface IAcuityService
{
    bool IsConfigured { get; }

    /// <summary>Only bookings from this calendar are kept (AcuityCalendarId in .env), or null for all calendars.</summary>
    string? CalendarId { get; }

    /// <summary>True when the webhook really came from Acuity (signed with our API key).</summary>
    bool IsValidSignature(string rawBody, string? signature);

    Task<JsonElement?> GetAppointmentAsync(string appointmentId);

    /// <summary>All bookings (also canceled ones) made with this email address.</summary>
    Task<List<JsonElement>> GetAppointmentsByEmailAsync(string email);
}
