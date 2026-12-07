using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ChiroPortal_Backend.Data;
using ChiroPortal_Backend.Models.DTOs;

namespace ChiroPortal_Backend.Controllers;

/// <summary>Public list of clinic services shown on the Home and Services pages.</summary>
[ApiController]
[Route("api/services")]
[Tags("Services")]
public class ServicesController : ControllerBase
{
    private readonly AppDbContext _db;

    public ServicesController(AppDbContext db)
    {
        _db = db;
    }

    /// <summary>GET api/services?category=pain</summary>
    [HttpGet]
    [ProducesResponseType(typeof(List<ServiceDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAll([FromQuery] string? category)
    {
        var query = _db.Services.AsNoTracking().Where(s => s.IsActive);

        if (!string.IsNullOrWhiteSpace(category))
            query = query.Where(s => s.Category == category);

        var services = await query
            .OrderBy(s => s.DisplayOrder)
            .Select(s => new ServiceDto
            {
                Id = s.Id,
                Title = s.Title,
                Category = s.Category,
                Summary = s.Summary,
                Description = s.Description
            })
            .ToListAsync();

        return Ok(services);
    }

    /// <summary>GET api/services/3</summary>
    [HttpGet("{id:int}")]
    [ProducesResponseType(typeof(ServiceDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetById(int id)
    {
        var s = await _db.Services.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id && x.IsActive);
        if (s == null)
            return NotFound();

        return Ok(new ServiceDto
        {
            Id = s.Id,
            Title = s.Title,
            Category = s.Category,
            Summary = s.Summary,
            Description = s.Description
        });
    }
}
