using Microsoft.AspNetCore.Mvc;
using ChiroPortal_Backend.Models.DTOs;
using ChiroPortal_Backend.Services;

namespace ChiroPortal_Backend.Controllers;

/// <summary>
/// The 3-step patient sign-up (personal info, card photos, consent).
/// The website collects all three steps and sends them here in one request at the end.
/// </summary>
[ApiController]
[Route("api/patient-signup")]
[Tags("Patient sign-up")]
public class PatientSignupController : ControllerBase
{
    private readonly IPatientSignupService _signup;

    public PatientSignupController(IPatientSignupService signup)
    {
        _signup = signup;
    }

    /// <summary>GET api/patient-signup/email-available?email=rose@email.com . Used at the end of step 1.</summary>
    [HttpGet("email-available")]
    public async Task<IActionResult> EmailAvailable([FromQuery] string? email)
    {
        if (string.IsNullOrWhiteSpace(email))
            return BadRequest(new { message = "Email is required." });

        return Ok(new { available = await _signup.IsEmailAvailableAsync(email) });
    }

    /// <summary>POST api/patient-signup (multipart form). Creates the patient account with photos and consent.</summary>
    [HttpPost]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(20 * 1024 * 1024)]                                  // whole request: 20 MB
    [RequestFormLimits(MultipartBodyLengthLimit = 20 * 1024 * 1024)]
    [ProducesResponseType(typeof(PatientSignupResponse), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Create([FromForm] PatientSignupRequest request)
    {
        var ip = HttpContext.Connection.RemoteIpAddress?.ToString();
        var (result, data, error) = await _signup.RegisterAsync(request, ip);

        return result switch
        {
            PatientSignupResult.Created => Created("/api/auth/me", data),
            PatientSignupResult.EmailTaken => Conflict(new { message = error }),
            _ => BadRequest(new { message = error })
        };
    }
}
