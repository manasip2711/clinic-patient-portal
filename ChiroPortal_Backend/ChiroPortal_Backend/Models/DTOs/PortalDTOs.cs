using System.ComponentModel.DataAnnotations;

namespace ChiroPortal_Backend.Models.DTOs;

public class SavePortalFormRequest
{
    public Dictionary<string, string> Answers { get; set; } = [];
    public bool Submit { get; set; }
    public int? EncounterId { get; set; }
    public string? Version { get; set; }
}

public class EditPatientProfileRequest
{
    [Required, StringLength(80)] public string FirstName { get; set; } = "";
    [Required, StringLength(80)] public string LastName { get; set; } = "";
    [StringLength(1)] public string? MiddleInitial { get; set; }
    public DateOnly DateOfBirth { get; set; }
    [Required, StringLength(30)] public string Gender { get; set; } = "";
    [StringLength(30)] public string? MaritalStatus { get; set; }
    [StringLength(60)] public string? Race { get; set; }
    [Required, StringLength(200)] public string Address { get; set; } = "";
    [Required, StringLength(100)] public string City { get; set; } = "";
    [Required, StringLength(2, MinimumLength = 2)] public string State { get; set; } = "";
    [Required, RegularExpression(@"^\d{5}(-\d{4})?$")] public string Zip { get; set; } = "";
    [Required, Phone, StringLength(30)] public string Phone { get; set; } = "";
    [StringLength(30)] public string? HomePhone { get; set; }
    [StringLength(30)] public string? WorkPhone { get; set; }
    public List<EditInsuranceRequest> Policies { get; set; } = [];
}

public class EditInsuranceRequest
{
    [Required, RegularExpression("^(Primary|Secondary)$")] public string Rank { get; set; } = "Primary";
    [Required, StringLength(100)] public string Company { get; set; } = "";
    [Required, StringLength(30)] public string Relationship { get; set; } = "";
    [Required, StringLength(50)] public string InsuranceType { get; set; } = "";
    [Required, StringLength(50)] public string SubscriberId { get; set; } = "";
    [StringLength(50)] public string? GroupNumber { get; set; }
    [Required, StringLength(80)] public string GuarantorFirstName { get; set; } = "";
    [Required, StringLength(80)] public string GuarantorLastName { get; set; } = "";
    public DateOnly GuarantorDateOfBirth { get; set; }
    [Required, StringLength(200)] public string GuarantorAddress { get; set; } = "";
    [Required, StringLength(100)] public string GuarantorCity { get; set; } = "";
    [Required, StringLength(2, MinimumLength = 2)] public string GuarantorState { get; set; } = "";
    [Required, RegularExpression(@"^\d{5}(-\d{4})?$")] public string GuarantorZip { get; set; } = "";
    [StringLength(30)] public string? GuarantorPhone { get; set; }
}

public class EncounterRequest { public int? AppointmentId { get; set; } }
public class GenerateReportRequest { [Required] public string Kind { get; set; } = ""; public int? EncounterId { get; set; } }
public class ReleaseReportRequest { public bool Reviewed { get; set; } public string Version { get; set; } = ""; }
public class SaveClinicalNoteRequest
{
    public int EncounterId { get; set; }
    [StringLength(16000)] public string Subjective { get; set; } = "";
    [StringLength(16000)] public string Objective { get; set; } = "";
    [StringLength(16000)] public string Assessment { get; set; } = "";
    [StringLength(16000)] public string Plan { get; set; } = "";
    public bool RecordingConsentConfirmed { get; set; }
    public bool Sign { get; set; }
    public string? Version { get; set; }
}
