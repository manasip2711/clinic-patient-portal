namespace ChiroPortal_Backend.Models;

/// <summary>Roles table. Id 1 = ADMIN (doctor / owner), Id 2 = STAFF (front desk).</summary>
public class Role
{
    public int Id { get; set; }
    public string RoleName { get; set; } = string.Empty;

    public List<User> Users { get; set; } = new();
}
