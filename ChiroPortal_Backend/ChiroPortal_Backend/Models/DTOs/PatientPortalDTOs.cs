using System.ComponentModel.DataAnnotations;

namespace ChiroPortal_Backend.Models.DTOs;

/// <summary>A patient's own details: read on the "My details" page and sent back when they save changes.
/// Email is shown but cannot be changed here.</summary>
public class PatientDetails
{
    [Required, StringLength(80)] public string FirstName { get; set; } = string.Empty;
    [StringLength(1)] public string? MiddleInitial { get; set; }
    [Required, StringLength(80)] public string LastName { get; set; } = string.Empty;
    [Required] public DateOnly? DateOfBirth { get; set; }
    [Required, StringLength(30)] public string Gender { get; set; } = string.Empty;
    [StringLength(30)] public string? MaritalStatus { get; set; }
    [StringLength(60)] public string? Race { get; set; }
    [Required, StringLength(200)] public string Address { get; set; } = string.Empty;
    [Required, StringLength(100)] public string City { get; set; } = string.Empty;
    [Required, StringLength(2, MinimumLength = 2)] public string State { get; set; } = string.Empty;
    [Required, StringLength(10, MinimumLength = 5)] public string Zip { get; set; } = string.Empty;
    [Required, StringLength(30, MinimumLength = 10)] public string Phone { get; set; } = string.Empty;
    [StringLength(30)] public string? HomePhone { get; set; }
    [StringLength(30)] public string? WorkPhone { get; set; }

    /// <summary>Text message appointment reminders allowed? (null when saving = leave it as it is)</summary>
    public bool? SmsReminders { get; set; }

    /// <summary>Shown only. Ignored when saving.</summary>
    public string? Email { get; set; }

    public InsuranceInput? Primary { get; set; }
    public InsuranceInput? Secondary { get; set; }
}

/// <summary>The numbers shown on the dashboard tiles.</summary>
public class PatientSummary
{
    public bool HasOpenVisitToday { get; set; }
    public string FirstName { get; set; } = string.Empty;
    public int DocumentCount { get; set; }
    public bool HasConsentRenewal { get; set; }
    public int ConsentCount { get; set; }
    public DateTime? HealthLastSavedUtc { get; set; }
    public DateTime? FitnessLastSavedUtc { get; set; }
    public bool CanBookNew { get; set; }
    public bool CanBookFollowUp { get; set; }
}

public class PatientDocumentDto
{
    public int Id { get; set; }
    public string DocumentType { get; set; } = string.Empty;
    public string ContentType { get; set; } = string.Empty;
    public long SizeBytes { get; set; }
    public DateTime UploadedAt { get; set; }
}

public class ConsentRecordDto
{
    public int Id { get; set; }
    public string FormName { get; set; } = string.Empty;
    public string FormVersion { get; set; } = string.Empty;
    public string SignedName { get; set; } = string.Empty;
    public DateTime SignedAtUtc { get; set; }
    public bool RenewalRequested { get; set; }
    public string? AuthorizationJson { get; set; }
}

public class PatientAppointmentDto
{
    public int Id { get; set; }
    public DateOnly Date { get; set; }
    public TimeOnly Time { get; set; }
    public string VisitType { get; set; } = string.Empty;   // NewPatient / FollowUp
    public string Status { get; set; } = string.Empty;      // Requested / Confirmed / Cancelled / Completed
    public string? ServiceTitle { get; set; }
    public bool IsUpcoming { get; set; }                    // later than now (clinic time) and not cancelled
    public string Source { get; set; } = "Clinic";          // "Clinic" (booked on our site) or "Acuity" (booked online in Acuity)
}

public class QuestionnaireDto
{
    public int Id { get; set; }
    public string Kind { get; set; } = string.Empty;
    public string AnswersJson { get; set; } = string.Empty;
    public DateTime SubmittedAtUtc { get; set; }
    public string Format { get; set; } = "table";
}

public class QuestionnaireSaveRequest
{
    [Required, StringLength(20000)] public string AnswersJson { get; set; } = string.Empty;
}

public class DocumentUploadRequest
{
    /// <summary>"PhotoId", "InsuranceCard" (front of the card) or "InsuranceCardBack"</summary>
    [Required, StringLength(30)] public string DocumentType { get; set; } = string.Empty;
    [Required] public IFormFile? File { get; set; }
}
