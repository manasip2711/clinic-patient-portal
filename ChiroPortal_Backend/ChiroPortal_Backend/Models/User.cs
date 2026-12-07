namespace ChiroPortal_Backend.Models;

/// <summary>Clinic staff account used to sign in to the admin portal.</summary>
public class User
{
    public int Id { get; set; }
    public string Email { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;

    public int RoleId { get; set; }
    public Role? Role { get; set; }

    public bool IsAccessGranted { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
