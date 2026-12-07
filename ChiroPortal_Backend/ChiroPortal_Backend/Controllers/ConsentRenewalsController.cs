using System.Globalization;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ChiroPortal_Backend.Data;
using ChiroPortal_Backend.Helpers;
using ChiroPortal_Backend.Models;
using ChiroPortal_Backend.Services;

namespace ChiroPortal_Backend.Controllers;

[ApiController, Authorize, Route("api/consents")]
public class ConsentRenewalsController(AppDbContext db) : ControllerBase
{
    public const string Requested = "ConsentRenewalRequested";
    private const string Hipaa = "HIPAA consent";
    private const string CurrentVersion = "2026-11-v3";
    public record Signature(string FormVersion, string SignedName, bool Agreed, string? EndDate, string? Initials);

    // Serialize requests and signatures for the same original, including double clicks and retries.
    private Task<ConsentRecord?> LockRecord(int id) => db.ConsentRecords.FromSqlInterpolated(
        $"SELECT * FROM [ConsentRecords] WITH (UPDLOCK, HOLDLOCK) WHERE [Id] = {id}").SingleOrDefaultAsync();

    private static bool ReadDate(string? value, out DateOnly date) =>
        DateOnly.TryParseExact(value, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out date);

    private static JsonObject? ExpiredChoices(ConsentRecord record, DateOnly today)
    {
        try
        {
            if (record.FormName != Hipaa || JsonNode.Parse(record.AuthorizationJson ?? "null") is not JsonObject choices ||
                choices["expiration"] is not JsonObject expiration ||
                expiration["noEndDate"]?.ToJsonString() != "false" ||
                !ReadDate(expiration["endDate"]?.ToString(), out var end) || end >= today) return null;
            return choices;
        }
        catch (JsonException) { return null; }
    }

    private Task<bool> Superseded(ConsentRecord record) => db.ConsentRecords.AnyAsync(c =>
        c.UserId == record.UserId && c.FormName == record.FormName && c.Id > record.Id);
    private Task<bool> WasRequested(int id) => db.PortalAuditEvents.AnyAsync(e => e.Action == Requested && e.RecordId == id);

    public record TelehealthSignature(string FormVersion, string SignedName, bool Agreed);

    [Authorize(Roles = "PATIENT"), HttpPost("telehealth/sign")]
    public async Task<IActionResult> SignTelehealth(TelehealthSignature signature)
    {
        var actor = PortalService.ActorId(User);
        var name = signature.SignedName?.Trim();
        if (!signature.Agreed || name == null || name.Length is < 2 or > 160 || signature.FormVersion != "2026-11-v1")
            return BadRequest(new { message = "Read the telehealth form, agree and enter your full name." });

        await using var transaction = await db.Database.BeginTransactionAsync();
        var patient = await db.Users.FromSqlInterpolated(
            $"SELECT * FROM [Users] WITH (UPDLOCK, HOLDLOCK) WHERE [Id] = {actor}").SingleOrDefaultAsync();
        if (patient == null) return NotFound();
        var covered = await db.ConsentRecords.AnyAsync(c => c.UserId == actor &&
            (c.FormName == "Telehealth consent" || (c.FormName == "Informed consent" && c.FormVersion == "2026-11-v3")));
        if (!covered)
        {
            db.ConsentRecords.Add(new ConsentRecord { UserId = actor, FormName = "Telehealth consent",
                FormVersion = signature.FormVersion, SignedName = name, IpAddress = HttpContext.Connection.RemoteIpAddress?.ToString() });
            await db.SaveChangesAsync();
        }
        await transaction.CommitAsync();
        return NoContent();
    }

    [Authorize(Roles = "ADMIN"), HttpPost("{id:int}/renewal-request")]
    public async Task<IActionResult> RequestRenewal(int id)
    {
        await using var transaction = await db.Database.BeginTransactionAsync();
        var record = await LockRecord(id);
        if (record == null) return NotFound();
        if (ExpiredChoices(record, DateOnly.FromDateTime(DateTimeHelper.GetCentralTime())) == null || await Superseded(record))
            return Conflict(new { message = "Refresh the chart to see the current authorization." });
        if (!await WasRequested(id))
        {
            db.PortalAuditEvents.Add(new PortalAuditEvent { Action = Requested, RecordId = id,
                PatientUserId = record.UserId, ActorUserId = PortalService.ActorId(User) });
            await db.SaveChangesAsync();
        }
        await transaction.CommitAsync();
        return NoContent();
    }

    [Authorize(Roles = "PATIENT"), HttpPost("{id:int}/renew")]
    public async Task<IActionResult> Renew(int id, Signature signature)
    {
        var actor = PortalService.ActorId(User);
        await using var transaction = await db.Database.BeginTransactionAsync();
        var record = await LockRecord(id);
        if (record == null || record.UserId != actor) return NotFound();
        var today = DateOnly.FromDateTime(DateTimeHelper.GetCentralTime());
        var choices = ExpiredChoices(record, today);
        if (choices == null || await Superseded(record) || !await WasRequested(id))
            return Conflict(new { message = "This renewal is no longer pending. Reopen My consent forms." });
        var name = signature.SignedName?.Trim();
        var initials = signature.Initials?.Trim();
        if (!signature.Agreed || name == null || name.Length is < 2 or > 160 || signature.FormVersion != CurrentVersion)
            return BadRequest(new { message = "Review the current HIPAA form, agree and enter your full name." });
        if (signature.EndDate != null)
        {
            if (!ReadDate(signature.EndDate, out var end) || end < today)
                return BadRequest(new { message = "Choose today or a future end date." });
            choices["expiration"] = new JsonObject { ["noEndDate"] = false, ["endDate"] = signature.EndDate };
        }
        else
        {
            if (string.IsNullOrWhiteSpace(initials) || initials.Length > 5)
                return BadRequest(new { message = "Enter your initials to authorize no end date." });
            choices["expiration"] = new JsonObject { ["noEndDate"] = true, ["initials"] = initials };
        }
        choices["authorizationDate"] = today.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
        db.ConsentRecords.Add(new ConsentRecord { UserId = actor, FormName = Hipaa, FormVersion = CurrentVersion,
            SignedName = name, AuthorizationJson = choices.ToJsonString(), IpAddress = HttpContext.Connection.RemoteIpAddress?.ToString() });
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
        return NoContent();
    }
}
