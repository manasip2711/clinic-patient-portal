using System.ComponentModel.DataAnnotations;
using System.Globalization;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ChiroPortal_Backend.Data;
using ChiroPortal_Backend.Helpers;
using ChiroPortal_Backend.Models;
using ChiroPortal_Backend.Models.DTOs;
using ChiroPortal_Backend.Services;

namespace ChiroPortal_Backend.Controllers;

[ApiController, Authorize(Roles = "ADMIN"), Route("api/doctor/visits/{encounterId:int}/report-of-findings")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public class DoctorFindingsController(AppDbContext db, IAcuitySyncService acuity) : ControllerBase
{
    private const string Kind = DoctorChartController.FindingsReportKind;
    private int Actor => PortalService.ActorId(User);

    [HttpGet("records")]
    public async Task<IActionResult> Records(int encounterId)
    {
        var visit = await db.ClinicalEncounters.AsNoTracking().FirstOrDefaultAsync(v => v.Id == encounterId);
        if (visit == null) return NotFound();
        var records = await db.PortalReports.AsNoTracking().Where(r => r.UserId == visit.UserId && r.Kind != Kind && r.Kind != TreatmentPlanStore.ReportKind)
            .OrderByDescending(r => r.CreatedAtUtc).Select(r => new { r.Id, r.Title, r.Kind, createdAtUtc = DateTime.SpecifyKind(r.CreatedAtUtc, DateTimeKind.Utc) }).ToListAsync();
        var receipts = await db.FindingsDeliveries.AsNoTracking().Where(d => d.Report.EncounterId == encounterId)
            .OrderByDescending(d => d.RecordedAtUtc).Select(d => new { d.Id, d.ReportId, d.RecipientType, d.RecipientName, d.Method, d.Destination,
                recordedAtUtc = DateTime.SpecifyKind(d.RecordedAtUtc, DateTimeKind.Utc) }).ToListAsync();
        var releases = await db.PortalReports.AsNoTracking().Where(r => r.EncounterId == encounterId && r.Kind == Kind && r.ReleasedAtUtc != null)
            .OrderByDescending(r => r.ReleasedAtUtc).Select(r => new { reportId = r.Id, recordedAtUtc = DateTime.SpecifyKind(r.ReleasedAtUtc!.Value, DateTimeKind.Utc) }).ToListAsync();
        return Ok(new { records, receipts, releases });
    }

    [HttpGet("payment-agreement")]
    public async Task<IActionResult> LatestPaymentAgreement(int encounterId, CancellationToken ct)
    {
        var documents = db.PortalReports.AsNoTracking()
            .Where(r => r.EncounterId == encounterId && r.Kind == Kind && r.ReleasedAtUtc != null && r.DocumentJson.Contains("\"Payment agreement\""))
            .OrderByDescending(r => r.ReleasedAtUtc).ThenByDescending(r => r.Id)
            .Select(r => new { r.Id, r.DocumentJson }).AsAsyncEnumerable();
        await foreach (var row in documents.WithCancellation(ct))
        {
            if (FindingsPaymentAgreement.Read(LetterPdf.Read(row.DocumentJson)) is { } agreement)
                return Ok(new { agreement = new { reportId = row.Id, agreement.Acceptance, lines = agreement.Section.Lines,
                    proposedLines = FindingsPaymentAgreement.ForNewReport(agreement.Section).Lines } });
        }
        return Ok(new { agreement = (object?)null });
    }

    [HttpGet("appointments")]
    public async Task<IActionResult> Appointments(int encounterId, [FromQuery] bool refresh = false)
    {
        var visit = await db.ClinicalEncounters.AsNoTracking().FirstOrDefaultAsync(v => v.Id == encounterId);
        if (visit == null) return NotFound();
        if (refresh) await acuity.SyncForPatientAsync(visit.UserId);
        var now = DateTimeHelper.GetCentralTime();
        var day = DateOnly.FromDateTime(now);
        var time = TimeOnly.FromDateTime(now);
        var external = await db.AcuityAppointments.AsNoTracking().Where(a => a.UserId == visit.UserId && a.Status != "Cancelled"
            && (a.Date > day || a.Date == day && a.Time > time))
            .Select(a => new { a.Date, a.Time, type = a.AppointmentType, a.Status }).ToListAsync();
        var local = await db.Appointments.AsNoTracking().Where(a => (a.UserId == visit.UserId || a.UserId == null && a.Patient!.UserId == visit.UserId)
            && (a.Status == AppointmentStatus.Requested || a.Status == AppointmentStatus.Confirmed)
            && (a.Date > day || a.Date == day && a.Time > time))
            .Select(a => new { a.Date, a.Time, a.VisitType, a.Status }).ToListAsync();
        return Ok(external.Concat(local.Select(a => new { a.Date, a.Time, type = a.VisitType.ToString(), Status = a.Status.ToString() }))
            .OrderBy(a => a.Date).ThenBy(a => a.Time));
    }

    public sealed class PacketRequest
    {
        public Guid RequestId { get; set; }
        [Required, RegularExpression("^[a-f0-9]{64}$")] public string ContentKey { get; set; } = "";
        public string? Version { get; set; }
        public JsonElement Data { get; set; }
        public List<ReportSectionRequest> Sections { get; set; } = [];
        public List<int> SourceReportIds { get; set; } = [];
    }

    [HttpPost("packet"), RequestSizeLimit(1024 * 1024)]
    public async Task<IActionResult> Build(int encounterId, PacketRequest request)
    {
        var visit = await db.ClinicalEncounters.AsNoTracking().Include(v => v.User).FirstOrDefaultAsync(v => v.Id == encounterId);
        if (visit?.User == null) return NotFound();
        if (request.RequestId == Guid.Empty || request.Data.ValueKind != JsonValueKind.Object || request.Data.GetRawText().Length > 380_000)
            return BadRequest(new { message = "The report draft is invalid or too large." });
        if (request.Sections.Count > 60 || request.SourceReportIds.Distinct().Count() > 40 ||
            request.Sections.Any(s => s.Lines.Count > 1500 || s.Lines.Any(line => line.Length > 16000)) ||
            request.Sections.Count + request.SourceReportIds.Count == 0)
            return BadRequest(new { message = "Select report content within the packet size limit." });

        await using var transaction = await db.Database.BeginTransactionAsync();
        var row = await db.ChartSections.SingleOrDefaultAsync(s => s.EncounterId == encounterId && s.SectionCode == "6");
        if (row != null && JsonNode.Parse(row.DataJson)?["generationId"]?.ToString() == request.RequestId.ToString())
            return Ok(DoctorChartController.SectionDto(row));
        if (request.Version != (row == null ? null : Convert.ToBase64String(row.RowVersion)))
            return Conflict(new { message = "Another window saved this RoF. Reload before generating a new copy." });

        var ids = request.SourceReportIds.Distinct().ToList();
        var sources = await db.PortalReports.AsNoTracking().Where(r => ids.Contains(r.Id) && r.UserId == visit.UserId && r.Kind != Kind && r.Kind != TreatmentPlanStore.ReportKind).ToDictionaryAsync(r => r.Id);
        if (sources.Count != ids.Count) return BadRequest(new { message = "One of the selected records is unavailable for this patient." });
        var examDate = TimeZoneInfo.ConvertTimeFromUtc(visit.StartedAtUtc, TimeZoneInfo.FindSystemTimeZoneById("America/Chicago"));
        var sections = new List<ReportSection> { new("Visit", ["Date of examination: " + examDate.ToString("MMM d, yyyy", CultureInfo.InvariantCulture)]) };
        sections.AddRange(request.Sections.Select(s => FindingsAcknowledgement.ForNewReport(new(s.Heading, s.Lines))));
        foreach (var id in ids)
        {
            var source = LetterPdf.Read(sources[id]);
            sections.Add(new(source.Title, ["Original report date: " + source.DateLabel]));
            sections.AddRange(source.Sections);
        }
        var now = DateTime.UtcNow;
        var document = new LetterReport("Report of findings", visit.User.FirstName + " " + visit.User.LastName,
            DateTimeHelper.GetCentralTime().ToString("MMM d, yyyy h:mm tt", CultureInfo.InvariantCulture), sections);
        var json = JsonSerializer.Serialize(document);
        if (json.Length > 2_000_000) return BadRequest(new { message = "The packet is too large. Select fewer records." });
        var report = new PortalReport { Kind = Kind, Title = document.Title, UserId = visit.UserId, EncounterId = encounterId,
            CreatedAtUtc = now, CreatedById = Actor, DocumentJson = json };
        db.PortalReports.Add(report);
        await db.SaveChangesAsync();
        var data = JsonNode.Parse(request.Data.GetRawText())!.AsObject();
        data["reportId"] = report.Id;
        data["reportKey"] = request.ContentKey;
        data["reportAt"] = now;
        data["generationId"] = request.RequestId.ToString();
        if (row == null)
        {
            row = new ChartSection { UserId = visit.UserId, EncounterId = encounterId, SectionCode = "6" };
            db.ChartSections.Add(row);
        }
        row.DataJson = data.ToJsonString();
        row.UpdatedById = Actor;
        row.UpdatedAtUtc = now;
        db.PortalAuditEvents.Add(new PortalAuditEvent { ActorUserId = Actor, PatientUserId = visit.UserId, Action = "findings-packet-generated", RecordId = report.Id });
        try { await db.SaveChangesAsync(); await transaction.CommitAsync(); }
        catch (DbUpdateException) { return Conflict(new { message = "The RoF changed while the packet was being built. Reload and try again." }); }
        return Ok(DoctorChartController.SectionDto(row));
    }

    public sealed class DeliveryRequest
    {
        public Guid Id { get; set; }
        public int ReportId { get; set; }
        [Required, StringLength(24)] public string RecipientType { get; set; } = "";
        [Required, StringLength(160)] public string RecipientName { get; set; } = "";
        [Required, StringLength(12)] public string Method { get; set; } = "";
        [Required, StringLength(254)] public string Destination { get; set; } = "";
    }

    [HttpPost("deliveries")]
    public async Task<IActionResult> RecordDelivery(int encounterId, DeliveryRequest request)
    {
        var report = await db.PortalReports.AsNoTracking().SingleOrDefaultAsync(r => r.Id == request.ReportId && r.EncounterId == encounterId && r.Kind == Kind);
        if (report == null) return NotFound();
        string destination = request.Destination.Trim();
        bool allowed = request.Method switch
        {
            "Email" => (request.RecipientType is "Doctor" or "Attorney" or "Patient") && new EmailAddressAttribute().IsValid(destination) &&
                !destination.Any(c => char.IsWhiteSpace(c) || ",;<>".Contains(c)),
            "Fax" => (request.RecipientType is "Doctor" or "Attorney" or "Imaging center" or "Insurance") &&
                destination.All(c => char.IsAsciiDigit(c) || "+(). -".Contains(c)) && destination.Count(char.IsAsciiDigit) is >= 7 and <= 15,
            _ => false
        };
        if (!allowed || request.Id == Guid.Empty || string.IsNullOrWhiteSpace(request.RecipientName))
            return BadRequest(new { message = "Enter a recipient and a valid delivery method and destination." });
        var receipt = new FindingsDelivery { Id = request.Id, ReportId = report.Id, RecipientType = request.RecipientType, RecipientName = request.RecipientName.Trim(),
            Method = request.Method, Destination = destination, RecordedById = Actor, RecordedAtUtc = DateTime.UtcNow };
        var previous = await db.FindingsDeliveries.AsNoTracking().SingleOrDefaultAsync(d => d.Id == receipt.Id);
        if (previous != null) return previous.ReportId == receipt.ReportId && previous.RecipientType == receipt.RecipientType &&
            previous.RecipientName == receipt.RecipientName && previous.Method == receipt.Method && previous.Destination == receipt.Destination
            ? NoContent() : Conflict(new { message = "This delivery reference has already been used." });
        db.FindingsDeliveries.Add(receipt);
        db.PortalAuditEvents.Add(new PortalAuditEvent { ActorUserId = Actor, PatientUserId = report.UserId, Action = "findings-delivery-recorded", RecordId = report.Id });
        try { await db.SaveChangesAsync(); }
        catch (DbUpdateException) { return Conflict(new { message = "Refresh the sent log before recording this delivery again." }); }
        return NoContent();
    }
}
