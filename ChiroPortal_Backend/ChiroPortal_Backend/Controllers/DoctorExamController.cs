using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ChiroPortal_Backend.Data;
using ChiroPortal_Backend.Models;
using ChiroPortal_Backend.Services;

namespace ChiroPortal_Backend.Controllers;

/// <summary>
/// 3 · Examination: the extremity exam tables (AFTExam, WristExam, ElbowExam, ShoulderExam, KneeExam, HipExam, HandFingerExam),
/// the New exam procedure library (ExamProcedures) and the body fat norms used by the Fitness exam. Doctor (ADMIN) only.
/// </summary>
[ApiController, Authorize(Roles = "ADMIN"), Route("api/doctor"), ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public class DoctorExamController(AppDbContext db) : ControllerBase
{
    private int Actor => PortalService.ActorId(User);

    public sealed record SaveRegionExamRequest(JsonElement Data, string? Version);
    public sealed record SaveProcedureVideoRequest(string? VideoUrl, string? VideoTitle);

    /// <summary>The extremity exams for a visit (also part of GET visits/{id}/chart as regionExams).</summary>
    [HttpGet("visits/{encounterId:int}/region-exams")]
    public async Task<IActionResult> RegionExams(int encounterId)
    {
        var encounter = await db.ClinicalEncounters.AsNoTracking().FirstOrDefaultAsync(e => e.Id == encounterId);
        if (encounter == null) return NotFound();
        return Ok(await RegionExamStore.LoadAsync(db, encounter.UserId, encounterId));
    }

    /// <summary>Save one extremity exam (key: aft, knee, hip, shoulder, elbow, wrist, hand) for the visit in the address.</summary>
    [HttpPut("visits/{encounterId:int}/region-exams/{key}"), RequestSizeLimit(128 * 1024)]
    public async Task<IActionResult> SaveRegionExam(int encounterId, string key, SaveRegionExamRequest request)
    {
        if (!RegionExamStore.IsKnown(key)) return BadRequest(new { message = "Unknown exam region." });
        var encounter = await db.ClinicalEncounters.FirstOrDefaultAsync(e => e.Id == encounterId);
        if (encounter == null) return NotFound();
        RegionExamBase row;
        try { row = await RegionExamStore.SaveAsync(db, key, encounter, request.Data, request.Version, Actor); }
        catch (ArgumentException error) { return BadRequest(new { message = error.Message }); }
        catch (RegionExamStore.VersionConflictException error) { return Conflict(new { message = error.Message }); }
        db.PortalAuditEvents.Add(new PortalAuditEvent
        {
            ActorUserId = Actor,
            PatientUserId = encounter.UserId,
            Action = encounter.CompletedAtUtc != null ? "region-exam-corrected" : "region-exam-saved"
        });
        try { await db.SaveChangesAsync(); }
        catch (DbUpdateException) { return Conflict(new { message = "This exam changed in another window. Reload it before saving." }); }
        return Ok(RegionExamStore.Dto(row));
    }

    public sealed record JointExamRequest(Dictionary<string, SaveRegionExamRequest> Sections, Dictionary<string, SaveRegionExamRequest> Regions);

    // The joint screen edits the existing section rows and extremity tables in one EF transaction.
    [HttpPut("visits/{encounterId:int}/joint-examination"), RequestSizeLimit(2 * 1024 * 1024)]
    public async Task<IActionResult> SaveJointExamination(int encounterId, JointExamRequest request)
    {
        if (request.Sections.Keys.Any(key => key is not ("3B" or "3C" or "3D")) ||
            request.Regions.Keys.Any(key => !RegionExamStore.IsKnown(key)))
            return BadRequest(new { message = "Unknown examination section or joint." });
        var encounter = await db.ClinicalEncounters.FirstOrDefaultAsync(e => e.Id == encounterId);
        if (encounter == null) return NotFound();
        var sections = new Dictionary<string, ChartSection>();
        var regions = new Dictionary<string, RegionExamBase>();
        try
        {
            foreach (var (code, change) in request.Sections)
            {
                if (change.Data.ValueKind != JsonValueKind.Object || change.Data.GetRawText().Length > 400_000)
                    return BadRequest(new { message = "Invalid examination section." });
                var row = await db.ChartSections.FirstOrDefaultAsync(s => s.EncounterId == encounterId && s.SectionCode == code);
                if ((row == null ? null : Convert.ToBase64String(row.RowVersion)) != change.Version)
                    return Conflict(new { message = "The examination changed in another window. Reload before saving." });
                if (row == null)
                {
                    row = new ChartSection { UserId = encounter.UserId, EncounterId = encounterId, SectionCode = code };
                    db.ChartSections.Add(row);
                }
                row.DataJson = change.Data.GetRawText();
                row.UpdatedAtUtc = DateTime.UtcNow;
                row.UpdatedById = Actor;
                sections[code] = row;
            }
            foreach (var (key, change) in request.Regions)
            {
                var row = await RegionExamStore.SaveAsync(db, key, encounter, change.Data, change.Version, Actor);
                if ((db.Entry(row).State == EntityState.Added ? null : Convert.ToBase64String(row.RowVersion)) != change.Version)
                    return Conflict(new { message = "The joint examination changed in another window. Reload before saving." });
                regions[key] = row;
            }
            db.PortalAuditEvents.Add(new PortalAuditEvent { ActorUserId = Actor, PatientUserId = encounter.UserId, Action = "joint-examination-saved" });
            await db.SaveChangesAsync();
        }
        catch (ArgumentException error) { return BadRequest(new { message = error.Message }); }
        catch (RegionExamStore.VersionConflictException error) { return Conflict(new { message = error.Message }); }
        catch (DbUpdateException) { return Conflict(new { message = "The joint examination changed. Reload before saving." }); }
        return Ok(new {
            sections = sections.ToDictionary(pair => pair.Key, pair => DoctorChartController.SectionDto(pair.Value)),
            regions = regions.ToDictionary(pair => pair.Key, pair => RegionExamStore.Dto(pair.Value))
        });
    }

    /// <summary>New exam procedure cards, in document order.</summary>
    [HttpGet("reference/exam-procedures")]
    public async Task<IActionResult> ExamProcedures() =>
        Ok(await db.ExamProcedures.AsNoTracking().Where(p => p.IsActive).OrderBy(p => p.SortOrder).ThenBy(p => p.Id)
            .Select(p => new
            {
                p.Id, p.Slug, p.Region, p.Category, p.Name, p.Purpose,
                steps = p.TestSteps, p.VideoTitle, p.VideoUrl, p.ImagePath, p.LinkStatus, p.LinkNote, p.UpdatedAtUtc
            }).ToListAsync());

    /// <summary>Replace a procedure's video link (for links marked broken or missing). An empty link clears it.</summary>
    [HttpPut("reference/exam-procedures/{id:int}/video")]
    public async Task<IActionResult> SaveProcedureVideo(int id, SaveProcedureVideoRequest request)
    {
        var row = await db.ExamProcedures.FirstOrDefaultAsync(p => p.Id == id);
        if (row == null) return NotFound();
        var url = (request.VideoUrl ?? "").Trim();
        if (url.Length > 0 && (!Uri.TryCreate(url, UriKind.Absolute, out var uri) || uri.Scheme != Uri.UriSchemeHttps))
            return BadRequest(new { message = "Enter the full https:// link." });
        if (url.Length > 400) return BadRequest(new { message = "That link is too long." });
        row.VideoUrl = url;
        if (!string.IsNullOrWhiteSpace(request.VideoTitle)) row.VideoTitle = request.VideoTitle.Trim()[..Math.Min(request.VideoTitle.Trim().Length, 200)];
        var id11 = YouTubeId(url);
        row.LinkStatus = url.Length == 0 ? "missing" : id11 != null ? "ok" : url.Contains("youtu", StringComparison.OrdinalIgnoreCase) ? "broken" : "page";
        row.LinkNote = url.Length == 0 ? "No video link." : row.LinkStatus == "broken" ? "This does not look like a complete YouTube link." : "";
        row.UpdatedById = Actor;
        row.UpdatedAtUtc = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return Ok(new { row.Id, row.VideoUrl, row.VideoTitle, row.LinkStatus, row.LinkNote, row.UpdatedAtUtc });
    }

    /// <summary>Body fat norms (BodyFatCalculations) for the Fitness exam's ideal weight range.</summary>
    [HttpGet("reference/body-fat-norms")]
    public async Task<IActionResult> BodyFatNorms() =>
        Ok(await db.BodyFatCalculations.AsNoTracking().OrderBy(r => r.Gender).ThenBy(r => r.Percentile).ThenBy(r => r.AgeLow)
            .Select(r => new { r.Gender, r.Percentile, r.AgeLow, r.AgeHigh, bf = r.BF, r.Category }).ToListAsync());

    /// <summary>The 11-character video id of a youtube.com/watch?v=, youtu.be/ or youtube.com/embed/ link, or null.</summary>
    public static string? YouTubeId(string url)
    {
        var match = System.Text.RegularExpressions.Regex.Match(url ?? "",
            @"^https://(?:www\.|m\.)?(?:youtube\.com/(?:watch\?(?:.*&)?v=|embed/|shorts/)|youtu\.be/)([A-Za-z0-9_-]{11})(?:[?&#/].*)?$");
        return match.Success ? match.Groups[1].Value : null;
    }
}
