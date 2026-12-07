using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;

namespace ChiroPortal_Backend.Models;

[Index(nameof(Name), IsUnique = true)]
public class ImagingCenter
{
    public int Id { get; set; }
    [Required, MaxLength(160)] public string Name { get; set; } = "";
    [MaxLength(300)] public string Address { get; set; } = "";
    [MaxLength(50)] public string Phone { get; set; } = "";
    [MaxLength(100)] public string RecordsFax { get; set; } = "";
    [MaxLength(50)] public string SchedulingPhone { get; set; } = "";
    [MaxLength(100)] public string SchedulingFax { get; set; } = "";
    [MaxLength(254)] public string Email { get; set; } = "";
    [Timestamp] public byte[] RowVersion { get; set; } = [];
}

// Result PDFs stay out of the chart JSON and the patient-facing document collection.
[Index(nameof(ChartSectionId), nameof(ReferralKey))]
public class ImagingResultFile
{
    public Guid Id { get; set; }
    public int ChartSectionId { get; set; }
    public ChartSection ChartSection { get; set; } = null!;
    [MaxLength(64)] public string ReferralKey { get; set; } = "";
    [MaxLength(200)] public string FileName { get; set; } = "";
    public byte[] Content { get; set; } = [];
}
