using System.ComponentModel.DataAnnotations;
using System.Data;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using ChiroPortal_Backend.Data;
using ChiroPortal_Backend.Models;
using ChiroPortal_Backend.Services;

namespace ChiroPortal_Backend.Controllers;

[ApiController, Authorize(Policy = "Patient"), Route("api/patient/visit-statement")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public class PatientVisitStatementController(AppDbContext db) : ControllerBase
{
    public sealed record Input(int EncounterId, [MaxLength(2000)] string? Statement, string? Version);

    private static object View(int encounterId, PortalForm? row) => new
    {
        encounterId,
        statement = PatientVisitStatement.Text(row?.AnswersJson),
        version = row == null ? null : Convert.ToBase64String(row.RowVersion)
    };

    private Task<int?> ActiveId(int userId, CancellationToken ct) =>
        PatientVisitStatement.ActiveToday(db.ClinicalEncounters, db.ClinicalNotes, userId).OrderByDescending(e => e.StartedAtUtc).ThenByDescending(e => e.Id)
            .Select(e => (int?)e.Id).FirstOrDefaultAsync(ct);

    [HttpGet]
    public async Task<IActionResult> Get(CancellationToken ct)
    {
        var userId = PortalService.ActorId(User);
        var activeId = await ActiveId(userId, ct);
        if (activeId is not int encounterId) return NoContent();
        var row = await PatientVisitStatement.ForVisit(db, userId, encounterId).AsNoTracking().SingleOrDefaultAsync(ct);
        return Ok(View(encounterId, row));
    }

    [HttpPut, RequestSizeLimit(32 * 1024)]
    public async Task<IActionResult> Save(Input input, CancellationToken ct)
    {
        var userId = PortalService.ActorId(User);
        var statement = input.Statement?.Trim() ?? "";
        await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct);
        try
        {
            if (await ActiveId(userId, ct) != input.EncounterId)
                return Conflict(new { message = "This visit is no longer open for updates." });
            var row = await PatientVisitStatement.ForVisit(db, userId, input.EncounterId).SingleOrDefaultAsync(ct);
            if (statement == PatientVisitStatement.Text(row?.AnswersJson)) return Ok(View(input.EncounterId, row));
            if (input.Version != (row == null ? null : Convert.ToBase64String(row.RowVersion)))
                return Conflict(new { message = "Your update changed in another window. Reload it before saving." });
            if (row == null)
            {
                row = new PortalForm { UserId = userId, EncounterId = input.EncounterId, Kind = PatientVisitStatement.Kind };
                db.PortalForms.Add(row);
            }
            row.AnswersJson = JsonSerializer.Serialize(new { statement });
            row.UpdatedAtUtc = DateTime.UtcNow;
            db.PortalAuditEvents.Add(new PortalAuditEvent { ActorUserId = userId, PatientUserId = userId, Action = "patient-visit-statement-saved", RecordId = input.EncounterId });
            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
            return Ok(View(input.EncounterId, row));
        }
        catch (Exception ex) when (ex is DbUpdateConcurrencyException || ex.GetBaseException() is SqlException { Number: 1205 or 2601 or 2627 })
        {
            return Conflict(new { message = "The visit changed in another window. Reload it before saving." });
        }
    }
}
