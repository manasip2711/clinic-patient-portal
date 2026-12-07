using System.ComponentModel.DataAnnotations;

namespace ChiroPortal_Backend.Models.DTOs;

/// <summary>POST api/auth/forgot-password</summary>
public class ForgotPasswordRequest
{
    [Required, EmailAddress, StringLength(200)] public string Email { get; set; } = string.Empty;
}

/// <summary>POST api/auth/reset-password (the token comes from the e-mailed link)</summary>
public class ResetPasswordRequest
{
    [Required, StringLength(500)] public string Token { get; set; } = string.Empty;
    [Required, StringLength(100, MinimumLength = 8, ErrorMessage = "Your password needs 8 or more characters.")]
    public string NewPassword { get; set; } = string.Empty;
}

public class LoginRequest
{
    [Required, EmailAddress] public string Email { get; set; } = string.Empty;
    [Required] public string Password { get; set; } = string.Empty;
}

public class LoginResponse
{
    public int Id { get; set; }
    public string Token { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    public string RoleName { get; set; } = string.Empty;
}
