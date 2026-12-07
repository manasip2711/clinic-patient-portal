using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;

namespace ChiroPortal_Backend.Models;

/// <summary>
/// One saved section of the doctor's chart for one visit (clinical encounter).
/// SectionCode is the menu position: "1", "2", "3A" ... "3E", "4", "5", "6", "6B", "6C", "7A" ... "7E".
/// The extremity exams (shoulder, knee, ...) have their own tables; see RegionExam.cs.
/// The answers are kept as JSON text, the same way the patient portal keeps its forms.
/// </summary>
[Index(nameof(EncounterId), nameof(SectionCode), IsUnique = true)]
[Index(nameof(UserId), nameof(SectionCode))]
public class ChartSection
{
    public int Id { get; set; }
    /// <summary>The patient's user id.</summary>
    public int UserId { get; set; }
    public User? User { get; set; }
    public int EncounterId { get; set; }
    public ClinicalEncounter? Encounter { get; set; }
    [MaxLength(20)] public string SectionCode { get; set; } = "";
    public string DataJson { get; set; } = "{}";
    public int UpdatedById { get; set; }
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
    [Timestamp] public byte[] RowVersion { get; set; } = [];
}

/// <summary>
/// One voice recording made during a visit. A visit can have as many as the doctor records.
/// The audio file itself is on disk in App_Data/recordings; this row says which file it is.
/// </summary>
[Index(nameof(UserId), nameof(RecordedAtUtc))]
[Index(nameof(StoredFileName), IsUnique = true)]
public class ClinicalRecording
{
    public int Id { get; set; }
    /// <summary>The patient's user id.</summary>
    public int UserId { get; set; }
    public User? User { get; set; }
    public int EncounterId { get; set; }
    public ClinicalEncounter? Encounter { get; set; }
    [MaxLength(100)] public string StoredFileName { get; set; } = "";
    [MaxLength(80)] public string ContentType { get; set; } = "";
    public double DurationSeconds { get; set; }
    /// <summary>True = the doctor ticked "The patient has agreed to this consultation being recorded".</summary>
    public bool ConsentConfirmed { get; set; }
    public int RecordedById { get; set; }
    public DateTime RecordedAtUtc { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// A referral doctor the clinic doctor saved back to the referral list from the Referrals page.
/// The starting list comes from Config/doctorReference/referralDoctors.json; rows here are added to it.
/// </summary>
public class AddedReferralDoctor
{
    public int Id { get; set; }
    [MaxLength(160)] public string Name { get; set; } = "";
    [MaxLength(160)] public string Organization { get; set; } = "";
    [MaxLength(120)] public string Specialty { get; set; } = "";
    [MaxLength(60)] public string SpecialtyGroup { get; set; } = "";
    [MaxLength(40)] public string Phone { get; set; } = "";
    [MaxLength(40)] public string Fax { get; set; } = "";
    [MaxLength(300)] public string Address { get; set; } = "";
    public int AddedById { get; set; }
    public DateTime AddedAtUtc { get; set; } = DateTime.UtcNow;
}
