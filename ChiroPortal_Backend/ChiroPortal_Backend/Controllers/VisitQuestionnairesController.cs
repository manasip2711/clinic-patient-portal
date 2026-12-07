using System.Data;
using System.Globalization;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using ChiroPortal_Backend.Data;
using ChiroPortal_Backend.Models;
using ChiroPortal_Backend.Models.DTOs;
using ChiroPortal_Backend.Services;

namespace ChiroPortal_Backend.Controllers;

[ApiController, Authorize(Roles = "ADMIN"), Route("api/doctor/visits/{encounterId:int}")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public class VisitQuestionnairesController(AppDbContext db, PortalService portal, PortalReportBuilder reports) : ControllerBase
{
    public sealed record FormInput(int? BaseId, string? Version, Dictionary<string, string> Answers);
    public sealed record Batch(Dictionary<string, FormInput> Forms, bool Submit, bool ViewReport, string? ReportKind = null);

    [HttpPut("questionnaires"), HttpPut("form-groups/{group}"), RequestSizeLimit(1024 * 1024)]
    public async Task<IActionResult> Save(int encounterId, Batch input, CancellationToken ct, [FromRoute] string? group = null)
    {
        string[]? kinds = group switch
        {
            null => PortalReportBuilder.VisitQuestionnaireKinds,
            "rehab" => ["measurements", "wellness-plan"],
            "lifestyle" => ["digestion", "nutrition", "exercise", "sleep", "stress"],
            _ => null
        };
        if (kinds == null) return NotFound();
        if (input.Forms.Keys.Except(kinds).Any() || input.ViewReport && !input.Submit)
            return BadRequest(new { message = "Choose a form from this section." });

        var combined = group == null;
        var sourceKind = input.ReportKind is "rehab" or "fitness-report" ? "measurements" : input.ReportKind;
        if (input.ReportKind != null && (combined || !kinds.Contains(sourceKind) || !PortalReportBuilder.Titles.ContainsKey(input.ReportKind)))
            return BadRequest(new { message = "Choose a report for the selected form." });
        if (!combined && (input.ViewReport != input.Submit || input.ViewReport != (input.ReportKind != null)))
            return BadRequest(new { message = "Choose a report to submit the selected form." });

        var actor = PortalService.ActorId(User);
        await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct);
        try
        {
            var visit = await db.ClinicalEncounters.AsNoTracking().Include(v => v.User).SingleOrDefaultAsync(v => v.Id == encounterId, ct);
            if (visit?.User == null) return NotFound();
            if (input.Forms.Count > 0 && visit.CompletedAtUtc != null) return Conflict(new { message = "This encounter is signed and its answers are read-only." });
            var current = await db.PortalForms.Where(f => f.EncounterId == encounterId && f.UserId == visit.UserId &&
                kinds.Contains(f.Kind)).OrderBy(f => f.IsSubmitted).ThenByDescending(f => f.UpdatedAtUtc).ThenByDescending(f => f.Id).ToListAsync(ct);
            var saved = new Dictionary<string, object?>();
            foreach (var (kind, entry) in input.Forms)
            {
                var latest = current.FirstOrDefault(f => f.Kind == kind);
                var submitForm = input.Submit && (combined || kind == sourceKind);
                if (latest?.Id != entry.BaseId || (latest == null ? null : Convert.ToBase64String(latest.RowVersion)) != entry.Version)
                {
                    if (latest != null && latest.IsSubmitted == submitForm && SameAnswers(latest, entry.Answers))
                    { saved[kind] = PortalService.FormDto(latest); continue; }
                    return Conflict(new { message = "Another window changed this form. Reopen the visit before saving." });
                }
                var request = new SavePortalFormRequest { EncounterId = encounterId, Answers = entry.Answers, Submit = submitForm,
                    Version = latest?.IsSubmitted == false ? entry.Version : null };
                var (record, error) = await portal.SaveForm(visit.UserId, kind, request, actor);
                if (error != null) return BadRequest(new { message = kind + ": " + error });
                saved[kind] = record;
            }
            int? reportId = null;
            if (input.ViewReport)
            {
                var submittedQuery = db.PortalForms.AsNoTracking().Where(f => f.EncounterId == encounterId && f.UserId == visit.UserId && f.IsSubmitted);
                var reportKind = input.ReportKind ?? "visit-questionnaires";
                LetterReport doc;
                if (combined)
                {
                    var submitted = await submittedQuery.Where(f => kinds.Contains(f.Kind)).ToListAsync(ct);
                    if (submitted.Count == 0) return BadRequest(new { message = "Enter and submit at least one questionnaire to view the report." });
                    var date = TimeZoneInfo.ConvertTimeFromUtc(visit.StartedAtUtc, TimeZoneInfo.FindSystemTimeZoneById("America/Chicago")).ToString("MMM d, yyyy", CultureInfo.InvariantCulture);
                    doc = reports.VisitQuestionnaires(visit.User.FirstName + " " + visit.User.LastName, date, submitted);
                }
                else
                {
                    if (sourceKind != "measurements") submittedQuery = submittedQuery.Where(f => f.Kind == sourceKind);
                    var submitted = await submittedQuery.ToListAsync(ct);
                    if (!submitted.Any(f => f.Kind == sourceKind)) return BadRequest(new { message = "Submit the selected form to view its report." });
                    var profile = await db.PatientProfiles.AsNoTracking().SingleOrDefaultAsync(p => p.UserId == visit.UserId, ct);
                    if (profile == null) return NotFound();
                    doc = reports.Build(reportKind, visit.User, profile, submitted, encounterId);
                }
                var previous = await db.PortalReports.Where(r => r.EncounterId == encounterId && r.UserId == visit.UserId && r.Kind == reportKind)
                    .OrderByDescending(r => r.Id).FirstOrDefaultAsync(ct);
                // Reopening unchanged findings on another day should also reopen the same shared or draft report.
                var comparable = previous != null && !combined ? doc with { DateLabel = LetterPdf.Read(previous.DocumentJson).DateLabel } : doc;
                if (previous != null && previous.DocumentJson == JsonSerializer.Serialize(comparable)) reportId = previous.Id;
                else
                {
                    var report = new PortalReport { EncounterId = encounterId, UserId = visit.UserId, Kind = reportKind, Title = doc.Title, CreatedById = actor, DocumentJson = JsonSerializer.Serialize(doc) };
                    db.PortalReports.Add(report);
                    db.PortalAuditEvents.Add(new PortalAuditEvent { ActorUserId = actor, PatientUserId = visit.UserId, Action = combined ? "visit-questionnaires-report" : "report-generated" });
                    await db.SaveChangesAsync(ct);
                    reportId = report.Id;
                }
            }
            await tx.CommitAsync(ct);
            return Ok(new { forms = saved, reportId });
        }
        catch (Exception ex) when (ex is DbUpdateConcurrencyException || ex.GetBaseException() is SqlException { Number: 1205 or 2601 or 2627 })
        { return Conflict(new { message = "The visit was saved in another window. Reopen it and review the answers." }); }
    }

    private static bool SameAnswers(PortalForm row, Dictionary<string, string> answers)
    {
        var stored = PortalCatalog.ReadAnswers(row.AnswersJson);
        return stored.Count == answers.Count && answers.All(a => stored.TryGetValue(a.Key, out var value) && value == a.Value);
    }
}
