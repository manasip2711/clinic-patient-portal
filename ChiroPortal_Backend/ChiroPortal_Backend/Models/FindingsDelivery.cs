using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;

namespace ChiroPortal_Backend.Models;

// Each receipt identifies the immutable PDF that the doctor reports having delivered.
[Index(nameof(ReportId), nameof(RecordedAtUtc))]
public class FindingsDelivery
{
    [Key] public Guid Id { get; set; }
    public int ReportId { get; set; }
    public PortalReport Report { get; set; } = null!;
    public int RecordedById { get; set; }
    public DateTime RecordedAtUtc { get; set; }
    [MaxLength(24)] public string RecipientType { get; set; } = "";
    [MaxLength(160)] public string RecipientName { get; set; } = "";
    [MaxLength(12)] public string Method { get; set; } = "";
    [MaxLength(254)] public string Destination { get; set; } = "";
}
