using System.ComponentModel.DataAnnotations;

namespace ChiroPortal_Backend.Models.DTOs;

/// <summary>Public booking form payload.</summary>
public class CreateAppointmentRequest
{
    [Required, StringLength(120)] public string FullName { get; set; } = string.Empty;
    [Required, Phone, StringLength(30)] public string Phone { get; set; } = string.Empty;
    [EmailAddress, StringLength(200)] public string? Email { get; set; }
    public DateOnly Date { get; set; }
    public TimeOnly Time { get; set; }
    public VisitType VisitType { get; set; } = VisitType.NewPatient;
    public int? ServiceId { get; set; }
    [StringLength(500)] public string? Notes { get; set; }
}

/// <summary>What the public booking form gets back.</summary>
public class AppointmentConfirmationDto
{
    public int Id { get; set; }
    public DateOnly Date { get; set; }
    public TimeOnly Time { get; set; }
    public string VisitType { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
}

/// <summary>Row shown in the staff appointments table.</summary>
public class AppointmentListItemDto
{
    public int Id { get; set; }
    public DateOnly Date { get; set; }
    public TimeOnly Time { get; set; }
    public string VisitType { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string PatientName { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string? Email { get; set; }
    public string? ServiceTitle { get; set; }
    public string? Notes { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class UpdateAppointmentStatusRequest
{
    public AppointmentStatus Status { get; set; }
}

public class SlotDto
{
    public string Time { get; set; } = string.Empty;   // "HH:mm"
    public bool Available { get; set; }
}
