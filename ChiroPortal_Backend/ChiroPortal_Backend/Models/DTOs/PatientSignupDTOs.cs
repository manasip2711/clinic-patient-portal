using System.ComponentModel.DataAnnotations;

namespace ChiroPortal_Backend.Models.DTOs;

/// <summary>
/// Everything the sign-up sends in ONE request (multipart form: text fields + photos).
/// Field names must match what the frontend puts in FormData (src/pages/auth/PatientSignUp.jsx).
/// </summary>
public class PatientSignupRequest
{
    // ── Step 1: personal info ──
    [Required, StringLength(80)] public string FirstName { get; set; } = string.Empty;
    [Required, StringLength(80)] public string LastName { get; set; } = string.Empty;
    [Required] public DateOnly? DateOfBirth { get; set; }
    [Required, StringLength(30, MinimumLength = 10)] public string Phone { get; set; } = string.Empty;
    [Required, EmailAddress, StringLength(200)] public string Email { get; set; } = string.Empty;
    [Required, StringLength(100, MinimumLength = 8, ErrorMessage = "Password must be at least 8 characters.")]
    public string Password { get; set; } = string.Empty;

    // ── Added: more personal info ──
    [StringLength(1)] public string? MiddleInitial { get; set; }
    [Required, StringLength(30)] public string Gender { get; set; } = string.Empty;
    [StringLength(30)] public string? MaritalStatus { get; set; }
    [StringLength(60)] public string? Race { get; set; }
    [Required, StringLength(200)] public string Address { get; set; } = string.Empty;
    [Required, StringLength(100)] public string City { get; set; } = string.Empty;
    [Required, StringLength(2, MinimumLength = 2)] public string State { get; set; } = string.Empty;
    [Required, StringLength(10, MinimumLength = 5)] public string Zip { get; set; } = string.Empty;
    [StringLength(30)] public string? HomePhone { get; set; }
    [StringLength(30)] public string? WorkPhone { get; set; }

    /// <summary>"Text me appointment reminders" box. Ticked on the form unless the patient unticks it;
    /// if it is not sent at all, it counts as NO (no texts without permission).</summary>
    public bool SmsReminders { get; set; }

    // ── Added: insurance. The form sends "primary.company", "primary.subscriberId", ... ──
    public InsuranceInput? Primary { get; set; }
    public InsuranceInput? Secondary { get; set; }

    // ── Added: the HIPAA choices as JSON text ──
    [StringLength(8000)] public string? AuthorizationJson { get; set; }

    // ── Step 2: card photos (both optional) ──
    public IFormFile? PhotoId { get; set; }
    public IFormFile? InsuranceCard { get; set; }      // front of the insurance card
    public IFormFile? InsuranceCardBack { get; set; }  // back of the insurance card
    public IFormFile? SecondaryInsuranceCard { get; set; }      // front of the secondary insurance card
    public IFormFile? SecondaryInsuranceCardBack { get; set; }  // back of the secondary insurance card

    // ── Step 3: consent ──
    [Required, StringLength(100)] public string ConsentFormName { get; set; } = string.Empty;
    [Required, StringLength(30)] public string ConsentFormVersion { get; set; } = string.Empty;
    [Required, StringLength(160, MinimumLength = 2)] public string SignedName { get; set; } = string.Empty;

    // ── Added: the second form, the informed consent ──
    [Required, StringLength(100)] public string InformedConsentFormName { get; set; } = string.Empty;
    [Required, StringLength(30)] public string InformedConsentFormVersion { get; set; } = string.Empty;
    [Required, StringLength(160, MinimumLength = 2)] public string InformedConsentSignedName { get; set; } = string.Empty;

    // ── Added 2026-11: the telehealth consent is its own form, signed with the same signature ──
    [StringLength(100)] public string? TelehealthConsentFormName { get; set; }
    [StringLength(30)] public string? TelehealthConsentFormVersion { get; set; }
}

/// <summary>One insurance plan as typed in the sign-up. Checked in PatientSignupService.</summary>
public class InsuranceInput
{
    /// <summary>"None" means the patient has no insurance.</summary>
    [StringLength(100)] public string? Company { get; set; }
    [StringLength(30)] public string? Relationship { get; set; }
    [StringLength(50)] public string? InsuranceType { get; set; }
    [StringLength(50)] public string? SubscriberId { get; set; }
    [StringLength(50)] public string? GroupNumber { get; set; }
    [StringLength(80)] public string? GuarantorFirstName { get; set; }
    [StringLength(80)] public string? GuarantorLastName { get; set; }
    public DateOnly? GuarantorDateOfBirth { get; set; }
    [StringLength(200)] public string? GuarantorAddress { get; set; }
    [StringLength(100)] public string? GuarantorCity { get; set; }
    [StringLength(2)] public string? GuarantorState { get; set; }
    [StringLength(10)] public string? GuarantorZip { get; set; }
    [StringLength(30)] public string? GuarantorPhone { get; set; }
}

public class PatientSignupResponse
{
    public int Id { get; set; }
    public string Message { get; set; } = string.Empty;
}

public enum PatientSignupResult { Created, EmailTaken, Invalid }