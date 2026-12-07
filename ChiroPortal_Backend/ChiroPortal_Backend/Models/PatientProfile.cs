using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;

namespace ChiroPortal_Backend.Models;

/// <summary>Extra details for a patient account (one row per patient User).</summary>
[Index(nameof(UserId), IsUnique = true)]
public class PatientProfile
{
    public int Id { get; set; }

    public int UserId { get; set; }
    public User? User { get; set; }

    public DateOnly DateOfBirth { get; set; }

    [MaxLength(30)]
    public string Phone { get; set; } = string.Empty;
    
    // ---- Added for the full sign-up (new requirement) ----
    [MaxLength(1)] public string? MiddleInitial { get; set; }
    [MaxLength(30)] public string Gender { get; set; } = string.Empty;
    [MaxLength(30)] public string? MaritalStatus { get; set; }
    [MaxLength(60)] public string? Race { get; set; }
    [MaxLength(200)] public string Address { get; set; } = string.Empty;
    [MaxLength(100)] public string City { get; set; } = string.Empty;
    [MaxLength(2)] public string State { get; set; } = string.Empty;
    [MaxLength(10)] public string Zip { get; set; } = string.Empty;
    [MaxLength(30)] public string? HomePhone { get; set; }
    [MaxLength(30)] public string? WorkPhone { get; set; }
    // ---- end of added lines ----

    // ---- SMS appointment reminders (patient's permission to text their cell phone) ----
    /// <summary>True = the patient agreed to appointment reminders by text message.
    /// IMPORTANT: anything that sends text messages must check this first and send nothing when it is false.</summary>
    public bool SmsReminders { get; set; }

    /// <summary>When the patient last gave or took back that permission (a record of consent).</summary>
    public DateTime? SmsRemindersChangedAtUtc { get; set; }


    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
