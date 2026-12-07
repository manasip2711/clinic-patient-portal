using System.ComponentModel.DataAnnotations;
using System.Globalization;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using ChiroPortal_Backend.Data;
using ChiroPortal_Backend.Helpers;
using ChiroPortal_Backend.Models;
using ChiroPortal_Backend.Services;

namespace ChiroPortal_Backend.Controllers;

[ApiController, Authorize, Route("api"), ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public class VisitBillsController(AppDbContext db, SquareCheckout square) : ControllerBase
{
    public const string StandardAcknowledgment = "I have reviewed this visit bill and the amount due today. I understand that my final charges may change after my insurance processes the claim.";
    private int Actor => PortalService.ActorId(User);
    private IQueryable<VisitBill> MyBills => db.VisitBills.Where(b => b.Encounter.UserId == Actor);
    private static object Details(VisitBill b) => new
    {
        b.Id, b.BillDate, b.AmountCents, b.Description, b.FinancialTerms, b.AcknowledgmentText,
        b.SignedName, b.SignedAtUtc, b.PaidAtUtc, b.SquareEnvironment, checkoutStarted = b.SquareOrderId != null,
        version = Convert.ToBase64String(b.RowVersion)
    };
    private ConflictObjectResult Changed() => Conflict(new { message = "This bill changed. Refresh to review the current amount and signature." });

    public sealed class BillInput
    {
        [Required, Range(0, 99999999)] public long? AmountCents { get; set; }
        [Required, StringLength(500)] public string Description { get; set; } = "";
        [StringLength(1500)] public string? AcknowledgmentText { get; set; }
        [StringLength(4000)] public string? FinancialTerms { get; set; }
        public string? FindingsVersion { get; set; }
        public string? Version { get; set; }
    }
    public sealed record SignatureInput([Required, StringLength(160, MinimumLength = 2)] string Name, bool Accepted, [Required] string Version);

    [Authorize(Roles = "ADMIN"), HttpGet("doctor/visits/{encounterId:int}/bill")]
    public async Task<IActionResult> DoctorBill(int encounterId, CancellationToken ct)
    {
        var bill = await db.VisitBills.AsNoTracking().SingleOrDefaultAsync(b => b.EncounterId == encounterId, ct);
        return Ok(new { bill = bill == null ? null : Details(bill), standardAcknowledgment = StandardAcknowledgment });
    }

    [Authorize(Roles = "ADMIN"), HttpPut("doctor/visits/{encounterId:int}/bill")]
    public async Task<IActionResult> Publish(int encounterId, BillInput input, CancellationToken ct)
    {
        var visit = await db.ClinicalEncounters.AsNoTracking().SingleOrDefaultAsync(e => e.Id == encounterId, ct);
        if (visit == null) return NotFound();
        var row = await db.VisitBills.SingleOrDefaultAsync(b => b.EncounterId == encounterId, ct);
        var description = input.Description.Trim();
        var statement = string.IsNullOrWhiteSpace(input.AcknowledgmentText) ? StandardAcknowledgment : input.AcknowledgmentText.Trim();
        var terms = input.FinancialTerms?.Trim() ?? "";
        if (description.Length == 0 || input.AmountCents is null or < 0 or > 99999999) return BadRequest(new { message = "Enter a description and a valid amount." });
        if (row != null && row.AmountCents == input.AmountCents && row.Description == description &&
            row.AcknowledgmentText == statement && row.FinancialTerms == terms) return Ok(Details(row));
        if (row?.SignedAtUtc != null) return Conflict(new { message = "The patient already signed this bill. Its amount and terms are locked." });
        if (input.Version != (row == null ? null : Convert.ToBase64String(row.RowVersion))) return Changed();
        if (terms.Length > 0)
        {
            var findings = await db.ChartSections.AsNoTracking().Where(s => s.EncounterId == encounterId && s.SectionCode == "6").Select(s => s.RowVersion).SingleOrDefaultAsync(ct);
            if (findings == null || Convert.ToBase64String(findings) != input.FindingsVersion)
                return Conflict(new { message = "The 6A financial terms changed. Reopen the chart and review them before publishing." });
        }
        if (row == null)
        {
            row = new VisitBill { Id = Guid.NewGuid(), EncounterId = encounterId, BillDate = DateOnly.FromDateTime(DateTimeHelper.GetCentralTime()) };
            db.VisitBills.Add(row);
        }
        row.AmountCents = input.AmountCents.Value;
        row.Description = description;
        row.AcknowledgmentText = statement;
        row.FinancialTerms = terms;
        row.PublishedById = Actor;
        row.PublishedAtUtc = DateTime.UtcNow;
        try { await db.SaveChangesAsync(ct); }
        catch (DbUpdateConcurrencyException) { return Changed(); }
        catch (DbUpdateException ex) when (ex.InnerException is SqlException { Number: 2601 or 2627 }) { return Changed(); }
        return Ok(Details(row));
    }

    [Authorize(Roles = "PATIENT"), HttpGet("portal/bills")]
    public async Task<IActionResult> List(CancellationToken ct) =>
        Ok((await MyBills.AsNoTracking().OrderByDescending(b => b.BillDate).ThenByDescending(b => b.PublishedAtUtc).ToListAsync(ct)).Select(Details));

    [Authorize(Roles = "PATIENT"), HttpPost("portal/bills/{id:guid}/acknowledgment")]
    public async Task<IActionResult> Sign(Guid id, SignatureInput input, CancellationToken ct)
    {
        var row = await MyBills.SingleOrDefaultAsync(b => b.Id == id, ct);
        if (row == null) return NotFound();
        var name = input.Name.Trim();
        if (!input.Accepted || name.Length < 2) return BadRequest(new { message = "Review the bill, check the acknowledgment and enter your full name." });
        if (row.SignedAtUtc != null) return row.SignedName == name ? Ok(Details(row)) : Changed();
        if (Convert.ToBase64String(row.RowVersion) != input.Version) return Changed();
        row.SignedAtUtc = DateTime.UtcNow;
        row.SignedById = Actor;
        row.SignedName = name;
        try { await db.SaveChangesAsync(ct); } catch (DbUpdateConcurrencyException) { return Changed(); }
        return Ok(Details(row));
    }

    [Authorize(Roles = "PATIENT"), HttpPost("portal/bills/{id:guid}/checkout")]
    public async Task<IActionResult> Checkout(Guid id, CancellationToken ct)
    {
        var row = await MyBills.SingleOrDefaultAsync(b => b.Id == id, ct);
        if (row == null) return NotFound();
        if (row.SignedAtUtc == null) return Conflict(new { message = "Sign the bill acknowledgment first." });
        if (row.AmountCents == 0 || row.PaidAtUtc != null) return Conflict(new { message = "This bill has no payment due." });
        try
        {
            // Reserve the environment and location before the network call. Retries reuse the same bill ID and payload.
            if (row.SquareEnvironment == null)
            {
                row.SquareLocationId = await square.Location(ct);
                row.SquareEnvironment = square.Mode;
                await db.SaveChangesAsync(ct);
            }
            if (row.SquareEnvironment != square.Mode) return Conflict(new { message = "This bill has a checkout in another Square environment. Contact the clinic." });
            if (row.SquareCheckoutUrl == null)
            {
                var link = await square.Create(row, ct);
                row.SquareCheckoutUrl = link.Url;
                row.SquareOrderId = link.OrderId;
                await db.SaveChangesAsync(ct);
            }
            return Ok(new { url = row.SquareCheckoutUrl, bill = Details(row) });
        }
        catch (DbUpdateConcurrencyException) { return Changed(); }
        catch (SquareCheckoutException e) { return StatusCode(503, new { message = e.Message }); }
    }

    [Authorize(Roles = "PATIENT"), HttpPost("portal/bills/{id:guid}/status")]
    public async Task<IActionResult> PatientStatus(Guid id, CancellationToken ct) =>
        await Refresh(await MyBills.SingleOrDefaultAsync(b => b.Id == id, ct), ct);

    [Authorize(Roles = "ADMIN"), HttpPost("doctor/visits/{encounterId:int}/bill/status")]
    public async Task<IActionResult> DoctorStatus(int encounterId, CancellationToken ct) =>
        await Refresh(await db.VisitBills.SingleOrDefaultAsync(b => b.EncounterId == encounterId, ct), ct);

    private async Task<IActionResult> Refresh(VisitBill? row, CancellationToken ct)
    {
        if (row == null) return NotFound();
        if (row.SquareOrderId == null || row.PaidAtUtc != null) return Ok(Details(row));
        if (row.SquareEnvironment != square.Mode) return Conflict(new { message = "This checkout belongs to another Square environment. Contact the clinic." });
        try
        {
            var receipt = await square.Receipt(row, ct);
            if (receipt != null)
            {
                row.SquarePaymentId = receipt.PaymentId;
                row.PaidAtUtc = receipt.PaidAtUtc;
                await db.SaveChangesAsync(ct);
            }
            return Ok(Details(row));
        }
        catch (DbUpdateConcurrencyException) { await db.Entry(row).ReloadAsync(ct); return Ok(Details(row)); }
        catch (SquareCheckoutException e) { return StatusCode(503, new { message = e.Message }); }
    }

    [Authorize(Roles = "PATIENT"), HttpGet("portal/bills/{id:guid}/pdf")]
    public async Task<IActionResult> Pdf(Guid id, CancellationToken ct)
    {
        var b = await MyBills.AsNoTracking().Include(b => b.Encounter).ThenInclude(e => e.User).SingleOrDefaultAsync(b => b.Id == id, ct);
        if (b == null) return NotFound();
        var amount = (b.AmountCents / 100m).ToString("C2", CultureInfo.GetCultureInfo("en-US"));
        var sections = new List<ReportSection> { new("Visit bill", [b.Description, "Amount for this visit: " + amount,
            b.PaidAtUtc != null ? "Payment received" + (b.SquareEnvironment == "sandbox" ? " in Square Sandbox" : "") + ": " + Stamp(b.PaidAtUtc.Value) :
            b.AmountCents == 0 ? "No payment due." : "Payment outstanding."]) };
        if (b.FinancialTerms.Length > 0) sections.Add(new("Financial agreements on file", b.FinancialTerms.Split('\n').ToList()));
        sections.Add(new("Bill acknowledgment", [b.AcknowledgmentText, b.SignedAtUtc == null ? "Awaiting patient signature." :
            "Signed by " + b.SignedName + " on " + Stamp(b.SignedAtUtc.Value) + "."]));
        var user = b.Encounter.User!;
        return File(LetterPdf.Create(new("Visit bill and acknowledgment", user.FirstName + " " + user.LastName, b.BillDate.ToString("MMM d, yyyy", CultureInfo.InvariantCulture), sections)),
            "application/pdf", "visit-bill-" + b.BillDate.ToString("yyyy-MM-dd") + ".pdf");
    }

    private static string Stamp(DateTime date) => TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(date, DateTimeKind.Utc),
        TimeZoneInfo.FindSystemTimeZoneById("America/Chicago")).ToString("MMM d, yyyy h:mm tt", CultureInfo.InvariantCulture) + " CT";
}
