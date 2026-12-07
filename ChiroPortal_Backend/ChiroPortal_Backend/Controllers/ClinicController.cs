using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ChiroPortal_Backend.Data;
using ChiroPortal_Backend.Models.DTOs;

namespace ChiroPortal_Backend.Controllers;

/// <summary>Public clinic information: opening hours and accepted insurance plans.</summary>
[ApiController]
[Route("api")]
[Tags("Clinic")]
public class ClinicController : ControllerBase
{
    private readonly AppDbContext _db;

    public ClinicController(AppDbContext db)
    {
        _db = db;
    }

    /// <summary>GET api/hours. Monday first.</summary>
    [HttpGet("hours")]
    [ProducesResponseType(typeof(List<ClinicHourDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetHours()
    {
        var rows = await _db.ClinicHours.AsNoTracking().ToListAsync();

        var hours = rows
            .OrderBy(h => ((int)h.Day + 6) % 7)
            .Select(h => new ClinicHourDto
            {
                Day = h.Day.ToString(),
                Open = h.OpenTime?.ToString("HH:mm"),
                Close = h.CloseTime?.ToString("HH:mm")
            })
            .ToList();

        return Ok(hours);
    }

    /// <summary>GET api/insurance-plans</summary>
    [HttpGet("insurance-plans")]
    [ProducesResponseType(typeof(List<InsurancePlanDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetInsurancePlans()
    {
        var plans = await _db.InsurancePlans.AsNoTracking()
            .Where(p => p.IsAccepted)
            .OrderBy(p => p.Name)
            .Select(p => new InsurancePlanDto { Id = p.Id, Name = p.Name })
            .ToListAsync();

        return Ok(plans);
    }
}
