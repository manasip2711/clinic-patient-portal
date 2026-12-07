namespace ChiroPortal_Backend.Models.DTOs;

public class ServiceDto
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string Summary { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
}

public class InsurancePlanDto
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
}

public class ClinicHourDto
{
    public string Day { get; set; } = string.Empty;
    public string? Open { get; set; }    // "HH:mm", null = closed
    public string? Close { get; set; }
}
