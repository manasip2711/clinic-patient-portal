using System.ComponentModel.DataAnnotations;

namespace ChiroPortal_Backend.Models;

/// <summary>
/// Columns every extremity exam table shares (AFTExam, WristExam, ElbowExam, ShoulderExam, KneeExam, HipExam, HandFingerExam).
/// One row per visit and region. The region-specific columns are in RegionExams.generated.cs.
/// Cervical and lumbar findings stay in ChartSections (sections 3B, 3C and 3D), as before.
/// </summary>
public abstract class RegionExamBase
{
    public int Id { get; set; }
    /// <summary>The patient's user id.</summary>
    public int UserId { get; set; }
    public User? User { get; set; }
    public int EncounterId { get; set; }
    public ClinicalEncounter? Encounter { get; set; }
    /// <summary>Left, Right or Both.</summary>
    [MaxLength(10), ExamOptions("Left|Right|Both")] public string? ExamSide { get; set; }
    [MaxLength(1000)] public string? Comments { get; set; }
    public int CreatedById { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public int UpdatedById { get; set; }
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
    [Timestamp] public byte[] RowVersion { get; set; } = [];
}

/// <summary>A text column that may only hold these letters, each at most once (for example "TSNPI" palpation or "PN" orthopedic).</summary>
[AttributeUsage(AttributeTargets.Property)]
public sealed class ExamLettersAttribute(string letters) : Attribute
{
    public string Letters { get; } = letters;
}

/// <summary>A text column that may only hold one of these values (separated by |).</summary>
[AttributeUsage(AttributeTargets.Property)]
public sealed class ExamOptionsAttribute(string options) : Attribute
{
    public string[] Options { get; } = options.Split('|');
}
