using System.ComponentModel.DataAnnotations;

namespace ChiroPortal_Backend.Models;

/// <summary>Proof that a patient agreed to a consent form: which form, which version, who, and when.</summary>
public class ConsentRecord
{
    public int Id { get; set; }

    public int UserId { get; set; }
    public User? User { get; set; }

    [MaxLength(100)]
    public string FormName { get; set; } = string.Empty;

    /// <summary>Matches "version" in the frontend file src/constants/consentForm.js</summary>
    [MaxLength(30)]
    public string FormVersion { get; set; } = string.Empty;

    /// <summary>The full name the patient typed as their signature.</summary>
    [MaxLength(160)]
    public string SignedName { get; set; } = string.Empty;

    public DateTime SignedAtUtc { get; set; } = DateTime.UtcNow;

    [MaxLength(64)]
    public string? IpAddress { get; set; }

    
    /// <summary>The patient's HIPAA choices (how we may contact them, who else may receive messages,
    /// what may be shared and why), saved as JSON text exactly as they were ticked.</summary>
    public string? AuthorizationJson { get; set; }
}
