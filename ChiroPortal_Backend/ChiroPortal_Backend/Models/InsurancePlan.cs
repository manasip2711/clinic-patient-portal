namespace ChiroPortal_Backend.Models;

public class InsurancePlan
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public bool IsAccepted { get; set; } = true;
}
