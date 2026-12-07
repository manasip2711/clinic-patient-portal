using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;

namespace ChiroPortal_Backend.Models;

[Index(nameof(UserId), nameof(Kind), nameof(UpdatedAtUtc))]
public class PortalForm
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public User? User { get; set; }
    public int? EncounterId { get; set; }
    public ClinicalEncounter? Encounter { get; set; }
    [MaxLength(60)] public string Kind { get; set; } = "";
    [MaxLength(30)] public string FormVersion { get; set; } = "2026-10-14";
    public string AnswersJson { get; set; } = "{}";
    public bool IsSubmitted { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? SubmittedAtUtc { get; set; }
    [Timestamp] public byte[] RowVersion { get; set; } = [];
}

[Index(nameof(UserId), nameof(StartedAtUtc))]
public class ClinicalEncounter
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public User? User { get; set; }
    public int? AppointmentId { get; set; }
    public Appointment? Appointment { get; set; }
    public int CreatedById { get; set; }
    public DateTime StartedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? CompletedAtUtc { get; set; }
    /// <summary>"NewPatient" or "FollowUp". Set when the doctor checks the patient in on the Patient list.</summary>
    [MaxLength(20)] public string? VisitType { get; set; }
    /// <summary>When the new-patient steps 1 to 7 (History ... Clinical services) were finished for this visit.</summary>
    public DateTime? IntakeCompletedAtUtc { get; set; }
}

[Index(nameof(UserId), nameof(Kind), nameof(CreatedAtUtc))]
public class PortalReport
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public User? User { get; set; }
    public int? EncounterId { get; set; }
    public ClinicalEncounter? Encounter { get; set; }
    [MaxLength(60)] public string Kind { get; set; } = "";
    [MaxLength(120)] public string Title { get; set; } = "";
    public string DocumentJson { get; set; } = "{}";
    public int CreatedById { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? ReleasedAtUtc { get; set; }
    public int? ReleasedById { get; set; }
    [Timestamp] public byte[] RowVersion { get; set; } = [];
}

[Index(nameof(EncounterId), IsUnique = true)]
public class ClinicalNote
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public User? User { get; set; }
    public int EncounterId { get; set; }
    public ClinicalEncounter? Encounter { get; set; }
    [MaxLength(16000)] public string Subjective { get; set; } = "";
    [MaxLength(16000)] public string Objective { get; set; } = "";
    [MaxLength(16000)] public string Assessment { get; set; } = "";
    [MaxLength(16000)] public string Plan { get; set; } = "";
    public string TranscriptJson { get; set; } = "[]";
    [MaxLength(100)] public string? AudioFileName { get; set; }
    [MaxLength(80)] public string? AudioContentType { get; set; }
    public double AudioSeconds { get; set; }
    public bool RecordingConsentConfirmed { get; set; }
    public DateTime? RecordingConsentAtUtc { get; set; }
    public int UpdatedById { get; set; }
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? SignedAtUtc { get; set; }
    public int? SignedById { get; set; }
    /// <summary>Pain today, treatments given, plan details and "confirmed with the patient" (doctor portal SOAP note), as JSON text.</summary>
    public string ExtrasJson { get; set; } = "{}";
    /// <summary>True while a signed note is open again through "Edit SOAP note".</summary>
    public bool IsReopened { get; set; }
    /// <summary>Last time the note was edited and signed again. SignedAtUtc keeps the first signature.</summary>
    public DateTime? ResignedAtUtc { get; set; }
    public int? ResignedById { get; set; }
    [Timestamp] public byte[] RowVersion { get; set; } = [];
}

public class PortalAuditEvent
{
    public long Id { get; set; }
    public int ActorUserId { get; set; }
    public int PatientUserId { get; set; }
    [MaxLength(60)] public string Action { get; set; } = "";
    public int? RecordId { get; set; }
    public DateTime AtUtc { get; set; } = DateTime.UtcNow;
}
