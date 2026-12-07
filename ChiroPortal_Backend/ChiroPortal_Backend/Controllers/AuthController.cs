using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using ChiroPortal_Backend.Models.DTOs;
using ChiroPortal_Backend.Repositories;
using ChiroPortal_Backend.Services;

namespace ChiroPortal_Backend.Controllers;

/// <summary>Staff sign-in for the admin portal.</summary>
[ApiController]
[Route("api/auth")]
[Tags("Auth")]
public class AuthController : ControllerBase
{
    private readonly IAuthService _authService;
    private readonly IUserRepository _userRepository;
    private readonly PasswordResetService _passwordReset;

    public AuthController(IAuthService authService, IUserRepository userRepository, PasswordResetService passwordReset)
    {
        _authService = authService;
        _userRepository = userRepository;
        _passwordReset = passwordReset;
    }

    /// <summary>POST api/auth/forgot-password. E-mails a reset link if the address has an account.
    /// Always the same answer, so nobody can find out which e-mail addresses are registered.</summary>
    [HttpPost("forgot-password")]
    public async Task<IActionResult> ForgotPassword([FromBody] ForgotPasswordRequest request)
    {
        if (!await _passwordReset.RequestAsync(request.Email, HttpContext.Connection.RemoteIpAddress?.ToString()))
            return StatusCode(StatusCodes.Status429TooManyRequests, new { message = "Too many requests. Please wait 15 minutes, or call the office at 555-010-0100." });
        return Ok(new { message = "If this e-mail has an account, we sent a link to reset the password." });
    }

    /// <summary>POST api/auth/reset-password. Sets a new password using the token from the e-mailed link.</summary>
    [HttpPost("reset-password")]
    public async Task<IActionResult> ResetPassword([FromBody] ResetPasswordRequest request)
    {
        var error = await _passwordReset.ResetAsync(request.Token, request.NewPassword);
        if (error != null) return BadRequest(new { message = error });
        return Ok(new { message = "Your password is changed. You can sign in now." });
    }

    /// <summary>POST api/auth/login. Returns a JWT token and a short user profile.</summary>
    [HttpPost("login")]
    [ProducesResponseType(typeof(LoginResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> Login([FromBody] LoginRequest request)
    {
        var (success, data, error) = await _authService.LoginAsync(request);

        if (!success)
            return Unauthorized(new { message = error });

        return Ok(data);
    }

    /// <summary>GET api/auth/me. Who the current token belongs to.</summary>
    [Authorize]
    [HttpGet("me")]
    public async Task<IActionResult> Me()
    {
        var idValue = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (!int.TryParse(idValue, out var id))
            return Unauthorized();

        var user = await _userRepository.GetByIdAsync(id);
        if (user == null || !user.IsAccessGranted)
            return Unauthorized();

        return Ok(new
        {
            id = user.Id,
            email = user.Email,
            firstName = user.FirstName,
            lastName = user.LastName,
            roleName = user.Role?.RoleName
        });
    }
}
