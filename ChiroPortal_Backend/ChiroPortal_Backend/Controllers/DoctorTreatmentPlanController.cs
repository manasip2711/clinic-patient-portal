using System.Globalization;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using ChiroPortal_Backend.Data;
using ChiroPortal_Backend.Helpers;
using ChiroPortal_Backend.Models;
using ChiroPortal_Backend.Services;

namespace ChiroPortal_Backend.Controllers;

[ApiController, Authorize(Roles = "ADMIN"), Route("api/doctor"), ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public class DoctorTreatmentPlanController(AppDbContext db, DoctorReferenceData reference, TreatmentSuggestionService ai) : ControllerBase
{
    [HttpGet("reference/treatment-plan")]
    public async Task<IActionResult> Catalog()
    {
        var procedures = await db.TreatmentProcedures.AsNoTracking().OrderBy(p => p.Code).ToListAsync();
        var members = await db.TreatmentCombinationMembers.AsNoTracking().OrderBy(m => m.CombinationCode).ThenBy(m => m.Position).ToListAsync();
        return Ok(new { aiAvailable = ai.Enabled, procedures = procedures.Select(CatalogItem),
            combinations = members.GroupBy(m => m.CombinationCode).Select(g => new { code = g.Key, procedureCodes = g.Select(m => m.ProcedureCode) }) });
    }

    private static object CatalogItem(TreatmentProcedure p) => new
    {
        p.Code, p.Name, p.UnitPrice, p.TreatmentPrice, p.Dme, reportName = TreatmentPlanStore.ReportName(p.Code, p.Name)
    };

    public record EquipmentRequest(string Code, string Name, decimal Price);

    [HttpPost("reference/treatment-plan/equipment")]
    public async Task<IActionResult> AddEquipment(EquipmentRequest request)
    {
        var code = request.Code.Trim();
        var name = request.Name.Trim();
        if (code.Length is 0 or > 30 || name.Length is 0 or > 200 || request.Price is < 0 or > 9999999999.99m || decimal.Round(request.Price, 2) != request.Price)
            return BadRequest(new { message = "Enter an equipment code, a name and a nonnegative price with up to two decimal places." });
        var existing = await db.TreatmentProcedures.AsNoTracking().SingleOrDefaultAsync(p => p.Code == code);
        if (existing is null)
        {
            var item = new TreatmentProcedure { Code = code, Name = name, Dme = true, UnitPrice = request.Price, TreatmentPrice = request.Price };
            db.TreatmentProcedures.Add(item);
            try { await db.SaveChangesAsync(); return Ok(CatalogItem(item)); }
            catch (DbUpdateException e) when (e.InnerException is SqlException { Number: 2601 or 2627 })
            {
                existing = await db.TreatmentProcedures.AsNoTracking().SingleAsync(p => p.Code == code);
            }
        }
        if (existing.Dme && existing.Name == name && existing.TreatmentPrice == request.Price) return Ok(CatalogItem(existing));
        return Conflict(new { message = "This code already exists in the clinic catalog. Select the existing item or enter a different equipment code." });
    }

    public record CombinationRequest(string Code, string[] ProcedureCodes);

    [HttpPost("reference/treatment-plan/combinations")]
    public async Task<IActionResult> AddCombination(CombinationRequest request)
    {
        var code = request.Code.Trim();
        var codes = request.ProcedureCodes.Select(s => s?.Trim() ?? "").ToArray();
        if (code.Length is 0 or > 60 || codes.Length is < 2 or > 100 || codes.Any(s => s.Length is 0 or > 30)
            || codes.Distinct(StringComparer.OrdinalIgnoreCase).Count() != codes.Length)
            return BadRequest(new { message = "Name the combination and choose at least two different catalog codes, up to 100." });
        var known = await db.TreatmentProcedures.AsNoTracking().Where(p => codes.Contains(p.Code)).Select(p => p.Code).ToListAsync();
        var canonical = known.ToDictionary(c => c, StringComparer.OrdinalIgnoreCase);
        if (codes.Any(c => !canonical.ContainsKey(c))) return BadRequest(new { message = "Choose every member of the combination from the clinic catalog." });
        var ordered = codes.Select(c => canonical[c]).ToArray();
        var lookup = db.TreatmentCombinationMembers.AsNoTracking().Where(m => m.CombinationCode == code).OrderBy(m => m.Position);
        var members = await lookup.ToListAsync();
        if (members.Count == 0)
        {
            db.TreatmentCombinationMembers.AddRange(ordered.Select((c, i) => new TreatmentCombinationMember { CombinationCode = code, ProcedureCode = c, Position = i }));
            try { await db.SaveChangesAsync(); return Ok(new { code, procedureCodes = ordered }); }
            catch (DbUpdateException e) when (e.InnerException is SqlException { Number: 2601 or 2627 })
            {
                members = await lookup.ToListAsync();
            }
        }
        if (members.Select(m => m.ProcedureCode).SequenceEqual(ordered, StringComparer.OrdinalIgnoreCase))
            return Ok(new { code = members[0].CombinationCode, procedureCodes = ordered });
        return Conflict(new { message = "This combination name already has a different set or order of codes." });
    }

    [HttpPost("visits/{encounterId:int}/treatment-suggestions")]
    public async Task<IActionResult> Suggestions(int encounterId, CancellationToken ct)
    {
        if (!ai.Enabled) return StatusCode(503, new { message = "AI suggestions are off or the backend configuration is incomplete. You can enter diagnoses and services manually." });
        if (!await db.ClinicalEncounters.AnyAsync(e => e.Id == encounterId, ct)) return NotFound();
        try { return Ok(await ai.Suggest(db, reference, encounterId, ct)); }
        catch (ArgumentException e) { return BadRequest(new { message = e.Message }); }
        catch (OperationCanceledException) when (!ct.IsCancellationRequested) { return StatusCode(504, new { message = "The AI request timed out. You can continue manually." }); }
        catch (TreatmentProviderException e) { return StatusCode(e.Status, new { message = e.Message }); }
        catch (InvalidDataException e) { return StatusCode(503, new { message = e.Message }); }
        catch (HttpRequestException) { return StatusCode(502, new { message = "The backend could not reach the AI resource. Check the endpoint, DNS and network connection." }); }
        catch (Exception e) when (e is JsonException or InvalidOperationException)
        { return StatusCode(502, new { message = "The AI response could not be read. Retry or enter the diagnosis and plan manually." }); }
    }

    public record SignRequest(string Version);

    [HttpDelete("visits/{encounterId:int}/treatment-plan/draft")]
    public async Task<IActionResult> DeleteDraft(int encounterId, [FromBody] SignRequest request)
    {
        var row = await db.ChartSections.SingleOrDefaultAsync(s => s.EncounterId == encounterId && s.SectionCode == "5");
        if (row == null) return NoContent();
        if (request.Version != Convert.ToBase64String(row.RowVersion))
            return Conflict(new { message = "This plan changed. Reload it before deleting the draft." });
        // Saving a revision clears its current signature. Earlier releases still protect the visit.
        if (System.Text.Json.Nodes.JsonNode.Parse(row.DataJson)?["releasedReportId"] != null ||
            await db.PortalReports.AnyAsync(r => r.UserId == row.UserId && r.EncounterId == encounterId &&
                r.Kind == TreatmentPlanStore.ReportKind && r.ReleasedAtUtc != null))
            return Conflict(new { message = "This plan has a shared report. You can edit it and share an update." });
        await TreatmentPlanHistory.PreservePriorSave(db, row, false);
        db.ChartSections.Remove(row);
        db.PortalAuditEvents.Add(new PortalAuditEvent { ActorUserId = PortalService.ActorId(User), PatientUserId = row.UserId,
            Action = TreatmentPlanHistory.Deleted, RecordId = encounterId });
        try { await db.SaveChangesAsync(); }
        catch (DbUpdateConcurrencyException) { return Conflict(new { message = "The draft changed before deletion. Reload the visit." }); }
        return NoContent();
    }

    [HttpPost("visits/{encounterId:int}/treatment-plan/sign")]
    public async Task<IActionResult> Sign(int encounterId, SignRequest request)
    {
        await using var transaction = await db.Database.BeginTransactionAsync();
        var row = await db.ChartSections.SingleOrDefaultAsync(s => s.EncounterId == encounterId && s.SectionCode == "5");
        if (row == null) return NotFound();
        var header = System.Text.Json.Nodes.JsonNode.Parse(row.DataJson)!.AsObject();
        var signed = header["releasedReportId"] != null;
        var currentVersion = Convert.ToBase64String(row.RowVersion);
        if (request.Version != currentVersion && !(signed && request.Version == (string?)header["signedVersion"]))
            return Conflict(new { message = "The plan changed. Reload and review it before signing." });
        var plan = await TreatmentPlanStore.Read(db, row);
        if (signed) return Ok(await DoctorChartController.TreatmentPlanDto(db, row, plan));
        var sections = TreatmentPlanStore.ReportSections(plan);
        if (TreatmentPlanStore.Value(plan, "format") != TreatmentPlanStore.Format || sections.Count == 0)
            return BadRequest(new { message = "Add a service, home-care instructions, visit frequency or a next review date before sharing the plan." });
        var actor = PortalService.ActorId(User);
        var signer = await db.Users.Where(u => u.Id == actor).Select(u => u.FirstName + " " + u.LastName).SingleAsync();
        var patient = await db.Users.Where(u => u.Id == row.UserId).Select(u => u.FirstName + " " + u.LastName).SingleAsync();
        var date = DateTimeHelper.GetCentralTime().ToString("MMM d, yyyy h:mm tt", CultureInfo.InvariantCulture);
        sections.Add(new("Doctor review", ["Signed by Dr. " + signer + " on " + date + " (clinic time)."]));
        var visitDate = await db.ClinicalEncounters.Where(e => e.Id == encounterId).Select(e => e.StartedAtUtc).SingleAsync();
        var visitLabel = TimeZoneInfo.ConvertTimeFromUtc(visitDate, TimeZoneInfo.FindSystemTimeZoneById("America/Chicago")).ToString("MMM d, yyyy", CultureInfo.InvariantCulture);
        var title = "Treatment plan · " + visitLabel;
        var report = new PortalReport { UserId = row.UserId, EncounterId = encounterId, Kind = TreatmentPlanStore.ReportKind, Title = title, CreatedById = actor,
            ReleasedById = actor, ReleasedAtUtc = DateTime.UtcNow, DocumentJson = JsonSerializer.Serialize(new LetterReport(title, patient, date, sections)) };
        await TreatmentPlanHistory.PreservePriorSave(db, row, signed);
        db.PortalReports.Add(report);
        await db.SaveChangesAsync();
        header["signedAtUtc"] = report.ReleasedAtUtc; header["signedBy"] = "Dr. " + signer; header["signedVersion"] = currentVersion; header["releasedReportId"] = report.Id;
        row.DataJson = header.ToJsonString(); row.UpdatedAtUtc = report.ReleasedAtUtc.Value; row.UpdatedById = actor;
        db.PortalAuditEvents.Add(new PortalAuditEvent { ActorUserId = actor, PatientUserId = row.UserId, Action = "treatment-plan-signed-and-released", RecordId = report.Id });
        try { await db.SaveChangesAsync(); await transaction.CommitAsync(); }
        catch (DbUpdateConcurrencyException) { return Conflict(new { message = "The plan changed before signing. Reload it to see the latest version." }); }
        foreach (var key in new[] { "signedAtUtc","signedBy","signedVersion","releasedReportId" }) plan[key] = header[key]?.DeepClone();
        return Ok(await DoctorChartController.TreatmentPlanDto(db, row, plan));
    }
}
