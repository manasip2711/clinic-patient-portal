using System.ComponentModel.DataAnnotations;

namespace ChiroPortal_Backend.Models;

/// <summary>
/// A photo a patient uploaded during sign-up (photo ID or insurance card).
/// The picture itself is saved on disk in App_Data/patient-documents (NOT in the database and NOT in wwwroot,
/// so it can never be opened by a public web address). This row records where it is.
/// </summary>
public class PatientDocument
{
    public int Id { get; set; }

    public int UserId { get; set; }
    public User? User { get; set; }

    /// <summary>"PhotoId", "InsuranceCard" (front of the card), "InsuranceCardBack", "SecondaryInsuranceCard" or "SecondaryInsuranceCardBack"</summary>
    [MaxLength(30)]
    public string DocumentType { get; set; } = string.Empty;

    /// <summary>Random file name on disk, e.g. 3f2a...e1.jpg</summary>
    [MaxLength(80)]
    public string StoredFileName { get; set; } = string.Empty;

    [MaxLength(50)]
    public string ContentType { get; set; } = string.Empty;

    public long SizeBytes { get; set; }

    public DateTime UploadedAt { get; set; } = DateTime.UtcNow;
}
