using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ChiroPortal_Backend.Data;
using ChiroPortal_Backend.Helpers;
using ChiroPortal_Backend.Models;
using ChiroPortal_Backend.Services;

namespace ChiroPortal_Backend.Controllers;

[ApiController, Authorize(Roles = "ADMIN"), ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
[Route("api/doctor/visits/{encounterId:int}/imaging/{referralKey}/files")]
public class DoctorImagingController(AppDbContext db) : ControllerBase
{
    private const int MaxBytes = 20 * 1024 * 1024;

    private static Dictionary<string, JsonObject> Referrals(JsonNode? data)
    {
        var referrals = new Dictionary<string, JsonObject>();
        if (data?["report1"] is JsonObject first) referrals.Add("first", first);
        if (data?["added"] is JsonArray added)
            foreach (var item in added.OfType<JsonObject>())
            {
                var key = item["uid"]?.ToString() ?? "";
                if (key.Length is 0 or > 64 || key == "first" || !referrals.TryAdd(key, item))
                    throw new ArgumentException("Each imaging referral needs its own identifier.");
            }
        return referrals;
    }

    // Only the upload transaction can create file references. An edit cannot detach a result.
    internal static string PrepareSave(string? previous, string next, string doctorName, int doctorId)
    {
        var old = Referrals(previous == null ? null : JsonNode.Parse(previous));
        var data = JsonNode.Parse(next)!;
        var updated = Referrals(data);
        foreach (var key in old.Keys.Union(updated.Keys))
            if (!JsonNode.DeepEquals(old.GetValueOrDefault(key)?["files"], updated.GetValueOrDefault(key)?["files"]))
                throw new ArgumentException("Keep the returned PDFs with their original referrals.");
        foreach (var (key, referral) in updated)
        {
            var prior = old.GetValueOrDefault(key);
            bool sign = referral.Remove("signRequested", out var requested) && requested?.GetValue<bool>() == true;
            if (sign)
            {
                referral["signedBy"] = doctorName;
                referral["signedOn"] = DateTimeHelper.GetCentralTime().ToString("yyyy-MM-dd");
                referral["signerId"] = doctorId;
            }
            else if (!string.IsNullOrEmpty(referral["signedBy"]?.ToString()))
            {
                if (prior == null || !JsonNode.DeepEquals(SignedContent(prior), SignedContent(referral)))
                    throw new ArgumentException("Sign the updated prescription before saving it.");
            }
            else
            {
                referral.Remove("signedOn");
                referral.Remove("signerId");
            }
        }
        return data.ToJsonString();
    }

    private static JsonObject SignedContent(JsonObject referral)
    {
        var copy = (JsonObject)referral.DeepClone();
        foreach (var field in new[] { "examNotes", "result", "received", "receivedOn", "rofComplete", "rofDate", "files" }) copy.Remove(field);
        return copy;
    }

    [HttpPost, RequestSizeLimit(MaxBytes + 65536)]
    public async Task<IActionResult> Attach(int encounterId, string referralKey, IFormFile file, [FromForm] string version)
    {
        var name = Path.GetFileName(file.FileName);
        if (file.Length is < 8 or > MaxBytes || name.Length > 200 || !name.EndsWith(".pdf", StringComparison.OrdinalIgnoreCase))
            return BadRequest(new { message = "Choose a PDF up to 20 MB with a filename of at most 200 characters." });
        var section = await db.ChartSections.SingleOrDefaultAsync(s => s.EncounterId == encounterId && s.SectionCode == "6B");
        if (section == null) return NotFound();
        if (version != Convert.ToBase64String(section.RowVersion))
            return Conflict(new { message = "The referral changed. Reload the chart before attaching the PDF." });
        var data = JsonNode.Parse(section.DataJson)!;
        if (!Referrals(data).TryGetValue(referralKey, out var referral)) return NotFound();
        using var stream = new MemoryStream((int)file.Length);
        await file.CopyToAsync(stream);
        var content = stream.ToArray();
        if (!content.AsSpan().StartsWith("%PDF-"u8) || content.AsSpan(Math.Max(0, content.Length - 1024)).IndexOf("%%EOF"u8) < 0)
            return BadRequest(new { message = "The selected file is not a complete PDF." });
        var result = new ImagingResultFile { Id = Guid.NewGuid(), ChartSectionId = section.Id, ReferralKey = referralKey, FileName = name, Content = content };
        db.ImagingResultFiles.Add(result);
        var files = (JsonArray)(referral["files"] ??= new JsonArray());
        files.Add(new JsonObject { ["id"] = result.Id.ToString(), ["name"] = name });
        referral["received"] = true;
        if (string.IsNullOrWhiteSpace((string?)referral["receivedOn"]))
            referral["receivedOn"] = DateTimeHelper.GetCentralTime().ToString("yyyy-MM-dd");
        section.DataJson = data.ToJsonString();
        section.UpdatedAtUtc = DateTime.UtcNow;
        section.UpdatedById = PortalService.ActorId(User);
        db.PortalAuditEvents.Add(new PortalAuditEvent { ActorUserId = section.UpdatedById, PatientUserId = section.UserId, Action = "imaging-result-attached", RecordId = section.Id });
        try { await db.SaveChangesAsync(); }
        catch (DbUpdateConcurrencyException) { return Conflict(new { message = "The referral changed. Reload the chart and retry." }); }
        return Ok(DoctorChartController.SectionDto(section));
    }

    [HttpGet("{fileId:guid}")]
    public async Task<IActionResult> Read(int encounterId, string referralKey, Guid fileId)
    {
        var file = await db.ImagingResultFiles.AsNoTracking().Where(f => f.Id == fileId && f.ReferralKey == referralKey
            && f.ChartSection.EncounterId == encounterId && f.ChartSection.SectionCode == "6B").Select(f => f.Content).SingleOrDefaultAsync();
        return file == null ? NotFound() : File(file, "application/pdf");
    }
}
