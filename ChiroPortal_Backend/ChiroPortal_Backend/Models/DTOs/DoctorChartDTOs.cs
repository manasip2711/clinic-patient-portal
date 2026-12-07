using System.ComponentModel.DataAnnotations;
using System.Text.Json;

namespace ChiroPortal_Backend.Models.DTOs;

public class CheckInRequest { public int? AppointmentId { get; set; } }

/// <summary>One chart section as the doctor filled it in. Data is free-form JSON (fields of that section).</summary>
public class SaveChartSectionRequest
{
    public JsonElement Data { get; set; }
    public string? Version { get; set; }
    public bool Autosave { get; set; }
}

public class SaveSoapNoteRequest
{
    [StringLength(16000)] public string Subjective { get; set; } = "";
    [StringLength(16000)] public string Objective { get; set; } = "";
    [StringLength(16000)] public string Assessment { get; set; } = "";
    [StringLength(16000)] public string Plan { get; set; } = "";
    /// <summary>Pain today, treatments given, plan details and "confirmed with the patient", as JSON.</summary>
    public JsonElement Extras { get; set; }
    public bool Sign { get; set; }
    public string? Version { get; set; }
}

public class ReportSectionRequest
{
    [StringLength(200)] public string Heading { get; set; } = "";
    public List<string> Lines { get; set; } = [];
}

public class GenerateFindingsReportRequest
{
    public List<string> Parts { get; set; } = [];
    public List<ReportSectionRequest> Sections { get; set; } = [];
}

public class SaveReferralDoctorRequest
{
    [Required, StringLength(160)] public string Name { get; set; } = "";
    [StringLength(160)] public string? Organization { get; set; }
    [StringLength(120)] public string? Specialty { get; set; }
    [StringLength(60)] public string? Group { get; set; }
    [StringLength(40)] public string? Phone { get; set; }
    [StringLength(40)] public string? Fax { get; set; }
    [StringLength(300)] public string? Address { get; set; }
}
