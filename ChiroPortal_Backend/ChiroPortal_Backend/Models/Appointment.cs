namespace ChiroPortal_Backend.Models;

public enum VisitType { NewPatient, FollowUp }
public enum AppointmentStatus { Requested, Confirmed, Cancelled, Completed, CheckedIn, NoShow }

public class Appointment
{
    public int Id { get; set; }

    public int PatientId { get; set; }
    public Patient? Patient { get; set; }
    // Same account link used by the colleague's patient dashboard.
    public int? UserId { get; set; }
    public User? User { get; set; }

    public int? ServiceId { get; set; }
    public Service? Service { get; set; }

    public DateOnly Date { get; set; }
    public TimeOnly Time { get; set; }
    public VisitType VisitType { get; set; }
    public AppointmentStatus Status { get; set; } = AppointmentStatus.Requested;
    public string? Notes { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? CheckedInAtUtc { get; set; }
    public DateTime? NoShowAtUtc { get; set; }
}
