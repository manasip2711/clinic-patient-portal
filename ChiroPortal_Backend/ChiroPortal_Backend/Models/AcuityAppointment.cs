using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;

namespace ChiroPortal_Backend.Models;

/// <summary>
/// A visit the patient booked online in Acuity Scheduling (the same booking service the earlier fitness portal uses).
/// Acuity tells us about new, moved and canceled bookings (webhook), and the patient portal also asks Acuity
/// for the patient's bookings when it opens. The patient is matched by the email address used in Acuity.
/// </summary>
[Index(nameof(AcuityAppointmentId), IsUnique = true)]
public class AcuityAppointment
{
    public int Id { get; set; }

    public int UserId { get; set; }
    public User? User { get; set; }

    /// <summary>Acuity's own number for the booking.</summary>
    [MaxLength(30)] public string AcuityAppointmentId { get; set; } = string.Empty;

    /// <summary>The appointment type chosen in Acuity, e.g. "New Patient Visit".</summary>
    [MaxLength(200)] public string AppointmentType { get; set; } = string.Empty;

    [MaxLength(100)] public string? Calendar { get; set; }

    /// <summary>Date and time at the clinic (as Acuity shows them).</summary>
    public DateOnly Date { get; set; }
    public TimeOnly Time { get; set; }
    public int? DurationMinutes { get; set; }

    /// <summary>"Confirmed" or "Cancelled" (Acuity bookings are confirmed straight away).</summary>
    [MaxLength(20)] public string Status { get; set; } = "Confirmed";

    /// <summary>When the patient checked in for this appointment.</summary>
    public DateTime? CheckedInAtUtc { get; set; }

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
}
