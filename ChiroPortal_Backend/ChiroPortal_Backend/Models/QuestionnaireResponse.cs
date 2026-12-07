using System.ComponentModel.DataAnnotations;

namespace ChiroPortal_Backend.Models;

/// <summary>One saved copy of a questionnaire. Every Save adds a new row, so older answers are kept.</summary>
public class QuestionnaireResponse
{
    public int Id { get; set; }

    public int UserId { get; set; }
    public User? User { get; set; }

    /// <summary>"Health" or "Fitness"</summary>
    [MaxLength(20)] public string Kind { get; set; } = string.Empty;

    /// <summary>The answers as JSON text, exactly as the patient ticked them.</summary>
    public string AnswersJson { get; set; } = string.Empty;

    public DateTime SubmittedAtUtc { get; set; } = DateTime.UtcNow;
}