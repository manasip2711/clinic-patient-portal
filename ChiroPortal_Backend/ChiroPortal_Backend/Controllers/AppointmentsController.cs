using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using ChiroPortal_Backend.Models;
using ChiroPortal_Backend.Models.DTOs;
using ChiroPortal_Backend.Models.Responses;
using ChiroPortal_Backend.Services;

namespace ChiroPortal_Backend.Controllers;

/// <summary>
/// Public: see open time slots. Signed-in accounts: request an appointment.
/// Staff (JWT + manage_appointments permission): list requests and confirm / cancel them.
/// </summary>
[ApiController]
[Route("api/appointments")]
[Tags("Appointments")]
public class AppointmentsController : ControllerBase
{
    private readonly IAppointmentService _appointments;
    private readonly PortalService _portal;
    private readonly ChiroPortal_Backend.Data.AppDbContext _db;

    public AppointmentsController(IAppointmentService appointments, PortalService portal, ChiroPortal_Backend.Data.AppDbContext db)
    {
        _appointments = appointments;
        _portal = portal;
        _db = db;
    }

    /// <summary>GET api/appointments/slots?date=2026-10-12</summary>
    [HttpGet("slots")]
    [ProducesResponseType(typeof(List<SlotDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetSlots([FromQuery] DateOnly date)
    {
        return Ok(await _appointments.GetSlotsAsync(date));
    }

    /// <summary>POST api/appointments. Signed-in booking request.</summary>
    [Authorize]
    [HttpPost]
    [ProducesResponseType(typeof(AppointmentConfirmationDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Create([FromBody] CreateAppointmentRequest request)
    {
        int? patientUserId = null;
        if (User.IsInRole("PATIENT"))
        {
            patientUserId = PortalService.ActorId(User);
            var eligible = await _portal.Eligibility(patientUserId.Value);
            bool allowed = request.VisitType == VisitType.FollowUp ? eligible.PreviousVisit : eligible.Health && eligible.Fitness;
            if (!allowed) return StatusCode(403, new { message = "Complete both Health and Fitness questionnaires before booking. Follow-up exemption requires a verified completed visit." });
            var profile = await Microsoft.EntityFrameworkCore.EntityFrameworkQueryableExtensions.FirstOrDefaultAsync(_db.PatientProfiles, p => p.UserId == patientUserId);
            var account = await _db.Users.FindAsync(patientUserId.Value);
            if (profile == null || account == null) return BadRequest(new { message = "Patient profile not found." });
            request.FullName = account.FirstName + " " + account.LastName;
            request.Phone = profile.Phone;
            request.Email = account.Email;
        }
        else if (!User.IsInRole("ADMIN") && !User.IsInRole("STAFF")) return Forbid();
        if (!Enum.IsDefined(request.VisitType)) return BadRequest(new { message = "Unknown visit type." });
        var (data, error) = await _appointments.CreateAsync(request, patientUserId);

        if (error != null)
            return Conflict(new { message = error });

        return Created($"/api/appointments/{data!.Id}", data);
    }

    /// <summary>GET api/appointments?status=Requested&amp;from=2026-10-01. Staff only.</summary>
    [Authorize(Policy = "ManageAppointments")]
    [HttpGet]
    [ProducesResponseType(typeof(List<AppointmentListItemDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAll([FromQuery] AppointmentStatus? status, [FromQuery] DateOnly? from)
    {
        return Ok(await _appointments.GetAllAsync(status, from));
    }

    /// <summary>PUT api/appointments/5/status. Staff only.</summary>
    [Authorize(Policy = "ManageAppointments")]
    [HttpPut("{id:int}/status")]
    public async Task<IActionResult> UpdateStatus(int id, [FromBody] UpdateAppointmentStatusRequest request)
    {
        var updated = await _appointments.UpdateStatusAsync(id, request.Status);

        if (!updated)
            return NotFound(StandardApiResponse.Fail("Appointment not found."));

        return Ok(StandardApiResponse.Ok($"Appointment marked {request.Status}.", id));
    }
}
