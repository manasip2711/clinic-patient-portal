using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;

namespace ChiroPortal_Backend.Models;

[Index(nameof(EncounterId), IsUnique = true)]
[Index(nameof(SquareOrderId), IsUnique = true)]
public class VisitBill
{
    public Guid Id { get; set; }
    public int EncounterId { get; set; }
    public ClinicalEncounter Encounter { get; set; } = null!;
    public int PublishedById { get; set; }
    public DateTime PublishedAtUtc { get; set; }
    public DateOnly BillDate { get; set; }
    public long AmountCents { get; set; }
    [MaxLength(500)] public string Description { get; set; } = "";
    [MaxLength(4000)] public string FinancialTerms { get; set; } = "";
    [MaxLength(1500)] public string AcknowledgmentText { get; set; } = "";
    [MaxLength(160)] public string? SignedName { get; set; }
    public int? SignedById { get; set; }
    public DateTime? SignedAtUtc { get; set; }
    [MaxLength(12)] public string? SquareEnvironment { get; set; }
    [MaxLength(192)] public string? SquareLocationId { get; set; }
    [MaxLength(192)] public string? SquareOrderId { get; set; }
    [MaxLength(512)] public string? SquareCheckoutUrl { get; set; }
    [MaxLength(192)] public string? SquarePaymentId { get; set; }
    public DateTime? PaidAtUtc { get; set; }
    [Timestamp] public byte[] RowVersion { get; set; } = [];
}
