using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ChiroPortal_Backend.Data;
using ChiroPortal_Backend.Helpers;
using ChiroPortal_Backend.Models;
using ChiroPortal_Backend.Models.DTOs;
using ChiroPortal_Backend.Services;

namespace ChiroPortal_Backend.Controllers;

[ApiController, Authorize(Roles = "PATIENT"), Route("api/portal")]
public class PortalController(AppDbContext db, PortalService portal, PortalCatalog catalog) : ControllerBase
{
    [HttpGet("me")]
    public async Task<IActionResult> Me()
    {
        Response.Headers.CacheControl = "no-store";
        var result = await portal.Snapshot(PortalService.ActorId(User));
        return result == null ? NotFound(new { message = "Patient profile not found." }) : Ok(result);
    }
    [HttpGet("catalog")]
    public IActionResult Catalog() => Ok(catalog.Data);

    [HttpPut("forms/{kind}"), RequestSizeLimit(128 * 1024)]
    public async Task<IActionResult> Save(string kind, SavePortalFormRequest request)
    {
        if (kind is not ("health" or "fitness") || request.EncounterId != null) return BadRequest(new { message = "This questionnaire must be completed by the doctor." });
        int actor = PortalService.ActorId(User);
        var (data, error) = await portal.SaveForm(actor, kind, request, actor);
        return error == null ? Ok(data) : Conflict(new { message = error });
    }

    [HttpPut("profile")]
    public async Task<IActionResult> Profile(EditPatientProfileRequest r)
    {
        int actor = PortalService.ActorId(User);
        var today = DateOnly.FromDateTime(DateTimeHelper.GetCentralTime());
        if (r.DateOfBirth > today || r.DateOfBirth.Year < 1900 || r.Policies.Count > 2 || r.Policies.Select(p => p.Rank).Distinct().Count() != r.Policies.Count || r.Policies.Any(p => p.GuarantorDateOfBirth > today || p.GuarantorDateOfBirth.Year < 1900) || r.Policies.Any(p => p.Rank == "Secondary") && !r.Policies.Any(p => p.Rank == "Primary")) return BadRequest(new { message = "Please check dates and primary / secondary insurance details." });
        var u = await db.Users.FindAsync(actor);
        var p = await db.PatientProfiles.FirstOrDefaultAsync(p => p.UserId == actor);
        if (u == null || p == null) return NotFound();
        u.FirstName = r.FirstName.Trim(); u.LastName = r.LastName.Trim();
        p.MiddleInitial = r.MiddleInitial?.Trim().ToUpperInvariant(); p.DateOfBirth = r.DateOfBirth; p.Gender = r.Gender.Trim(); p.MaritalStatus = r.MaritalStatus; p.Race = r.Race;
        p.Address = r.Address.Trim(); p.City = r.City.Trim(); p.State = r.State.Trim().ToUpperInvariant(); p.Zip = r.Zip.Trim(); p.Phone = r.Phone.Trim(); p.HomePhone = r.HomePhone; p.WorkPhone = r.WorkPhone;
        var patient = await db.Patients.FirstOrDefaultAsync(x => x.UserId == actor);
        if (patient != null) { patient.FullName = u.FirstName + " " + u.LastName; patient.Phone = p.Phone; }
        var policies = await db.InsurancePolicies.Where(x => x.UserId == actor).ToListAsync();
        db.InsurancePolicies.RemoveRange(policies);
        foreach (var x in r.Policies) db.InsurancePolicies.Add(new InsurancePolicy { UserId = actor, Rank = x.Rank, Company = x.Company.Trim(), Relationship = x.Relationship.Trim(), InsuranceType = x.InsuranceType.Trim(), SubscriberId = x.SubscriberId.Trim(), GroupNumber = x.GroupNumber, GuarantorFirstName = x.GuarantorFirstName.Trim(), GuarantorLastName = x.GuarantorLastName.Trim(), GuarantorDateOfBirth = x.GuarantorDateOfBirth, GuarantorAddress = x.GuarantorAddress.Trim(), GuarantorCity = x.GuarantorCity.Trim(), GuarantorState = x.GuarantorState.Trim().ToUpperInvariant(), GuarantorZip = x.GuarantorZip.Trim(), GuarantorPhone = x.GuarantorPhone });
        db.PortalAuditEvents.Add(new PortalAuditEvent { ActorUserId = actor, PatientUserId = actor, Action = "profile-updated" });
        await db.SaveChangesAsync();
        return Ok(await portal.Snapshot(actor));
    }
}
