using System.ComponentModel.DataAnnotations;

namespace ChiroPortal_Backend.Models;

/// <summary>One insurance plan of a patient: "Primary" or "Secondary".
/// The guarantor is the policy holder (the person the plan is under).</summary>
public class InsurancePolicy
{
    public int Id { get; set; }

    public int UserId { get; set; }
    public User? User { get; set; }

    /// <summary>"Primary" or "Secondary"</summary>
    [MaxLength(20)] public string Rank { get; set; } = string.Empty;

    [MaxLength(100)] public string Company { get; set; } = string.Empty;
    /// <summary>Self, Spouse, Child or Other</summary>
    [MaxLength(30)] public string Relationship { get; set; } = string.Empty;
    [MaxLength(50)] public string InsuranceType { get; set; } = string.Empty;
    [MaxLength(50)] public string SubscriberId { get; set; } = string.Empty;
    [MaxLength(50)] public string? GroupNumber { get; set; }

    [MaxLength(80)] public string GuarantorFirstName { get; set; } = string.Empty;
    [MaxLength(80)] public string GuarantorLastName { get; set; } = string.Empty;
    public DateOnly GuarantorDateOfBirth { get; set; }
    [MaxLength(200)] public string GuarantorAddress { get; set; } = string.Empty;
    [MaxLength(100)] public string GuarantorCity { get; set; } = string.Empty;
    [MaxLength(2)] public string GuarantorState { get; set; } = string.Empty;
    [MaxLength(10)] public string GuarantorZip { get; set; } = string.Empty;
    [MaxLength(30)] public string? GuarantorPhone { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}