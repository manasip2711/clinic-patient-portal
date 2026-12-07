using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ChiroPortal_Backend.Data;
using ChiroPortal_Backend.Models;
using ChiroPortal_Backend.Models.DTOs;
using ChiroPortal_Backend.Services;

namespace ChiroPortal_Backend.Controllers;

/// <summary>
/// Pick lists for the doctor portal: diagnosis codes, imaging centers and referral doctors. Doctor (ADMIN) only,
/// so the lists are never part of the public website files.
/// </summary>
[ApiController, Authorize(Roles = "ADMIN"), Route("api/doctor/reference"), ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public class DoctorReferenceController(AppDbContext db, DoctorReferenceData reference) : ControllerBase
{
    /// <summary>Dr. Demo's short list (shown by region). The full list is only searched, never sent whole.</summary>
    [HttpGet("diagnosis-codes")]
    public IActionResult DiagnosisCodes()
    {
        try
        {
            var catalog = reference.Diagnoses;
            return Ok(new { shortList = catalog.ShortList, fullListCount = catalog.FullList.Count, catalog.Warning, max = DoctorChartController.MaxDiagnoses });
        }
        catch (InvalidDataException e) { return StatusCode(503, new { message = e.Message }); }
    }

    [HttpGet("diagnosis-codes/search")]
    public IActionResult SearchDiagnosisCodes(string? q)
    {
        try { return Ok(reference.SearchFullList(q)); }
        catch (InvalidDataException e) { return StatusCode(503, new { message = e.Message }); }
    }

    [HttpGet("imaging-centers")]
    public async Task<IActionResult> ImagingCenters() =>
        Ok(await db.ImagingCenters.AsNoTracking().OrderBy(c => c.Name).ToListAsync());

    [HttpPost("imaging-centers")]
    public async Task<IActionResult> SaveImagingCenter(ImagingCenter input)
    {
        input.Name = input.Name.Trim();
        if (input.Name.Length == 0) return BadRequest(new { message = "Enter the imaging center name." });
        if (input.Email.Length > 0 && !new System.ComponentModel.DataAnnotations.EmailAddressAttribute().IsValid(input.Email))
            return BadRequest(new { message = "Enter a valid email address for the imaging center." });
        if (input.Id == 0) db.ImagingCenters.Add(input);
        else
        {
            db.ImagingCenters.Update(input);
            db.Entry(input).Property(c => c.RowVersion).OriginalValue = input.RowVersion;
        }
        try { await db.SaveChangesAsync(); }
        catch (DbUpdateConcurrencyException) { return Conflict(new { message = "This center changed. Reload the directory before saving." }); }
        catch (DbUpdateException ex) when (ex.InnerException is Microsoft.Data.SqlClient.SqlException { Number: 2601 or 2627 })
        { return Conflict(new { message = "A center with that name already exists." }); }
        return Ok(input);
    }

    /// <summary>The referral list: the starting list plus doctors saved back from the Referrals page (those win on the same name).</summary>
    [HttpGet("referral-doctors")]
    public async Task<IActionResult> ReferralDoctors()
    {
        var added = await db.AddedReferralDoctors.AsNoTracking().OrderBy(d => d.Name).ToListAsync();
        var addedKeys = added.Select(d => Key(d.Name, d.Organization)).ToHashSet();
        var list = reference.ReferralDoctors
            .Where(d => !addedKeys.Contains(Key(d.Name, d.Organization)))
            .Select(d => new { name = d.Name, organization = d.Organization, specialty = d.Specialty, phone = d.Phone, fax = d.Fax, address = d.Address, group = d.Group, added = false })
            .Concat(added.Select(d => new { name = d.Name, organization = d.Organization, specialty = d.Specialty, phone = d.Phone, fax = d.Fax, address = d.Address, group = d.SpecialtyGroup, added = true }))
            .OrderBy(d => d.name, StringComparer.OrdinalIgnoreCase)
            .ToList();
        return Ok(list);
    }

    /// <summary>"Add this doctor to the referral list" / "Save my changes to the referral list".</summary>
    [HttpPost("referral-doctors")]
    public async Task<IActionResult> SaveReferralDoctor(SaveReferralDoctorRequest request)
    {
        var name = request.Name.Trim();
        var organization = (request.Organization ?? "").Trim();
        if (name.Length == 0) return BadRequest(new { message = "Enter the doctor's name." });
        var rows = await db.AddedReferralDoctors.ToListAsync();
        var row = rows.FirstOrDefault(d => Key(d.Name, d.Organization) == Key(name, organization));
        if (row == null)
        {
            row = new AddedReferralDoctor { Name = name, Organization = organization };
            db.AddedReferralDoctors.Add(row);
        }
        row.Specialty = (request.Specialty ?? "").Trim();
        row.SpecialtyGroup = string.IsNullOrWhiteSpace(request.Group) || request.Group == "All specialties" ? "Specialty not listed" : request.Group.Trim();
        row.Phone = (request.Phone ?? "").Trim();
        row.Fax = (request.Fax ?? "").Trim();
        row.Address = (request.Address ?? "").Trim();
        row.AddedById = PortalService.ActorId(User);
        row.AddedAtUtc = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return Ok(new { name = row.Name, organization = row.Organization, specialty = row.Specialty, phone = row.Phone, fax = row.Fax, address = row.Address, group = row.SpecialtyGroup, added = true });
    }

    private static string Key(string name, string? organization) =>
        (name.Trim() + "|" + (organization ?? "").Trim()).ToLowerInvariant();
}
