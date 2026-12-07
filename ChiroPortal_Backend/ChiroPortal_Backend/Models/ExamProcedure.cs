using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;

namespace ChiroPortal_Backend.Models;

/// <summary>
/// One card of 3B › New exam procedure: a test from EXAM PROCEDURES PROJECT 2.0 with its picture, purpose, steps and video.
/// LinkStatus: ok, broken, missing (no video in the document), check (wording or link copied from another test), page (web page, not a video).
/// The doctor can replace a video link from the card; the row keeps who changed it and when.
/// </summary>
[Index(nameof(Slug), IsUnique = true)]
public class ExamProcedure
{
    public int Id { get; set; }
    [MaxLength(80)] public string Slug { get; set; } = "";
    [MaxLength(40)] public string Region { get; set; } = "";
    [MaxLength(40)] public string Category { get; set; } = "";
    [MaxLength(120)] public string Name { get; set; } = "";
    [MaxLength(2000)] public string Purpose { get; set; } = "";
    /// <summary>One step per line.</summary>
    [MaxLength(4000)] public string TestSteps { get; set; } = "";
    [MaxLength(200)] public string VideoTitle { get; set; } = "";
    [MaxLength(400)] public string VideoUrl { get; set; } = "";
    /// <summary>Picture served by the frontend, for example /exam-procedures/cervical-distraction.jpg.</summary>
    [MaxLength(200)] public string ImagePath { get; set; } = "";
    [MaxLength(20)] public string LinkStatus { get; set; } = "ok";
    [MaxLength(400)] public string LinkNote { get; set; } = "";
    public int SortOrder { get; set; }
    public bool IsActive { get; set; } = true;
    public int? UpdatedById { get; set; }
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// Body fat norms used by the Fitness exam for the ideal weight range (Fitness Exam Calculations: BodyFatCalculations table).
/// The ideal range uses Percentile = 50 for the patient's gender and age band (AgeLow / AgeHigh).
/// Only the female 50th-percentile rows were supplied; add the male rows before ideal weight shows for men.
/// </summary>
[Index(nameof(Gender), nameof(Percentile), nameof(AgeLow), IsUnique = true)]
public class BodyFatCalculation
{
    public int Id { get; set; }
    /// <summary>M or F.</summary>
    [MaxLength(1)] public string Gender { get; set; } = "";
    public int Percentile { get; set; }
    public int AgeLow { get; set; }
    public int AgeHigh { get; set; }
    /// <summary>Body fat percent.</summary>
    [Precision(5, 1)] public decimal BF { get; set; }
    [MaxLength(30)] public string Category { get; set; } = "";
}
