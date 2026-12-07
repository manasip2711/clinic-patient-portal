using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ChiroPortal_Backend.Data;
using ChiroPortal_Backend.Services;

namespace ChiroPortal_Backend.Controllers;

[ApiController, Authorize, Route("api/records")]
public class PortalRecordsController(AppDbContext db, IWebHostEnvironment env) : ControllerBase
{
    private bool Allowed(int userId) => PortalService.IsDoctor(User) || User.IsInRole("PATIENT") && PortalService.ActorId(User) == userId;
    private bool CanReadReport(ChiroPortal_Backend.Models.PortalReport report) => report.Kind == TreatmentPlanStore.ReportKind
        ? User.IsInRole("PATIENT") && PortalService.ActorId(User) == report.UserId && report.ReleasedAtUtc != null
        : Allowed(report.UserId) && (PortalService.IsDoctor(User) || report.ReleasedAtUtc != null);
    private void PrivateHeaders() { Response.Headers.CacheControl = "no-store"; Response.Headers["X-Content-Type-Options"] = "nosniff"; }
    private const string ReleaseKind = "records-release";
    public sealed record ReleaseRequest(string LetterDate, string Recipient, string[] Records, System.Text.Json.JsonElement? Form);
    [Authorize(Roles = "ADMIN"), HttpPost("visits/{encounterId:int}/records-release"), RequestSizeLimit(32000)]
    public async Task<IActionResult> PrepareRelease(int encounterId, ReleaseRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Recipient) || !DateOnly.TryParse(request.LetterDate, out _) ||
            request.Records.Length == 0 || request.Records.Any(string.IsNullOrWhiteSpace))
            return BadRequest(new { message = "Enter the letter date, recipient and records requested." });
        var visit = await db.ClinicalEncounters.Include(v => v.User).SingleOrDefaultAsync(v => v.Id == encounterId);
        if (visit?.User == null) return NotFound();
        var doc = new LetterReport("Medical records release", visit.User.FirstName + " " + visit.User.LastName, request.LetterDate,
            [new("Records holder", [request.Recipient]), new("Records requested", request.Records.ToList()),
             new("Authorization", ["I authorize the release of the selected records to Demo Chiropractic Clinic, 123 Main Street, Springfield, TX 75000."])]) { ReleaseForm = request.Form };
        var json = System.Text.Json.JsonSerializer.Serialize(doc);
        var report = await db.PortalReports.Where(r => r.Kind == ReleaseKind && r.EncounterId == encounterId && r.DocumentJson == json)
            .OrderByDescending(r => r.Id).FirstOrDefaultAsync();
        if (report == null)
        {
            report = new() { UserId = visit.UserId, EncounterId = encounterId, Kind = ReleaseKind, Title = doc.Title,
                CreatedById = PortalService.ActorId(User), DocumentJson = json };
            db.PortalReports.Add(report);
            await db.SaveChangesAsync();
        }
        return Ok(PortalService.ReportDto(report));
    }

    public sealed record SignatureRequest(string Name, bool Acknowledged, string Version, string? SignerRole = null, bool DiscountAcknowledged = false);
    [Authorize(Roles = "PATIENT"), HttpPost("reports/{id:int}/signature")]
    public Task<IActionResult> SignRelease(int id, SignatureRequest request) => SaveSignature(id, request, ReleaseKind);

    [Authorize(Roles = "PATIENT"), HttpPost("reports/{id:int}/acknowledgement")]
    public Task<IActionResult> AcknowledgeFindings(int id, SignatureRequest request) =>
        SaveSignature(id, request, DoctorChartController.FindingsReportKind);

    [Authorize(Roles = "PATIENT"), HttpPost("reports/{id:int}/payment-agreement/acknowledgement")]
    public Task<IActionResult> AcceptPaymentAgreement(int id, SignatureRequest request) =>
        SaveSignature(id, request, FindingsPaymentAgreement.Kind);

    private async Task<IActionResult> SaveSignature(int id, SignatureRequest request, string target)
    {
        var patient = PortalService.ActorId(User);
        var payment = target == FindingsPaymentAgreement.Kind;
        var kind = payment ? DoctorChartController.FindingsReportKind : target;
        var report = await db.PortalReports.SingleOrDefaultAsync(r => r.Id == id && r.UserId == patient && r.Kind == kind && r.ReleasedAtUtc != null);
        if (report == null) return NotFound();
        var findings = target == DoctorChartController.FindingsReportKind;
        var name = request.Name?.Trim() ?? "";
        if (!request.Acknowledged || name.Length is < 2 or > 160 || name.Any(char.IsControl))
            return BadRequest(new { message = payment ? "Enter your full name and confirm you accept the payment terms." :
                findings ? "Enter your full name and confirm you reviewed the report." : "Enter your full name and confirm authorization." });
        var doc = LetterPdf.Read(report.DocumentJson);
        if (request.Version != Convert.ToBase64String(report.RowVersion))
            return Conflict(new { message = "Review the current copy of this report." });
        string auditAction;
        if (payment)
        {
            var agreement = FindingsPaymentAgreement.Read(doc);
            if (agreement == null) return NotFound();
            if (agreement.Acceptance != null) return Conflict(new { message = "This payment agreement has already been accepted." });
            if (request.SignerRole is not ("Patient" or "Parent or guardian") || (agreement.DiscountPending && !request.DiscountAcknowledged))
                return BadRequest(new { message = "Choose the signer and confirm each applicable term." });
            doc = agreement.Sign(doc, new(name, request.SignerRole, DateTime.UtcNow, agreement.DiscountPending));
            auditAction = "payment-agreement-accepted";
        }
        else if (findings)
        {
            if (FindingsAcknowledgement.IsAcknowledged(doc)) return Conflict(new { message = "These findings have already been acknowledged." });
            doc = doc with { FindingsAcknowledgement = new(name, DateTime.UtcNow) };
            auditAction = "findings-acknowledged";
        }
        else
        {
            if (doc.Sections.Any(s => s.Heading == "Patient signature")) return Conflict(new { message = "This release has already been signed." });
            doc.Sections.Add(new("Patient signature", [name, DateTime.UtcNow.ToString("u")]));
            auditAction = "records-release-signed";
        }
        report.DocumentJson = System.Text.Json.JsonSerializer.Serialize(doc);
        db.PortalAuditEvents.Add(new() { ActorUserId = patient, PatientUserId = patient, RecordId = id, Action = auditAction });
        try { await db.SaveChangesAsync(); } catch (DbUpdateConcurrencyException) { return Conflict(); }
        return NoContent();
    }

    [HttpGet("reports/{id:int}")]
    public async Task<IActionResult> Report(int id, [FromQuery] string? part = null)
    {
        var r = await db.PortalReports.AsNoTracking().FirstOrDefaultAsync(r => r.Id == id);
        if (r == null || !CanReadReport(r)) return NotFound();
        PrivateHeaders(); var doc = LetterPdf.Read(r);
        var findings = r.Kind == DoctorChartController.FindingsReportKind;
        var agreement = findings ? FindingsPaymentAgreement.Read(doc) : null;
        if (part != null)
        {
            if (part != FindingsPaymentAgreement.Kind || agreement == null) return NotFound();
            return Ok(new { r.Id, kind = part, title = FindingsPaymentAgreement.Title, r.ReleasedAtUtc,
                version = Convert.ToBase64String(r.RowVersion), doc.PatientName, doc.DateLabel,
                signed = agreement.Acceptance != null, doc.PaymentAgreementSignature, previousAcknowledgement = agreement.Acceptance,
                requiresDiscountAcknowledgement = agreement.DiscountPending, pages = LetterPdf.Pages(agreement.Document(doc)) });
        }
        var previousAcknowledgement = findings ? FindingsAcknowledgement.PreviouslyRecorded(doc) : null;
        var signatureLines = findings ? null : doc.Sections.LastOrDefault(s => s.Heading == "Patient signature")?.Lines;
        return Ok(new { r.Id, r.Kind, r.Title, r.ReleasedAtUtc, version = Convert.ToBase64String(r.RowVersion),
            doc.PatientName, doc.DateLabel, doc.ReleaseForm, signatureLines, doc.FindingsAcknowledgement, previousAcknowledgement, hasPaymentAgreement = agreement != null,
            signed = findings ? doc.FindingsAcknowledgement != null || previousAcknowledgement != null : signatureLines != null,
            pages = LetterPdf.Pages(doc) });
    }
    [HttpGet("reports/{id:int}/pdf")]
    public async Task<IActionResult> ReportPdf(int id, [FromQuery] string? part = null)
    {
        var r = await db.PortalReports.AsNoTracking().FirstOrDefaultAsync(r => r.Id == id);
        if (r == null || !CanReadReport(r)) return NotFound();
        PrivateHeaders();
        var doc = LetterPdf.Read(r);
        if (part != null)
        {
            if (part != FindingsPaymentAgreement.Kind || r.Kind != DoctorChartController.FindingsReportKind ||
                FindingsPaymentAgreement.Read(doc) is not { } agreement) return NotFound();
            doc = agreement.Document(doc);
        }
        return File(LetterPdf.Create(doc), "application/pdf", (part ?? r.Kind) + ".pdf");
    }
    [HttpGet("documents/{id:int}")]
    public async Task<IActionResult> Document(int id)
    {
        var doc = await db.PatientDocuments.AsNoTracking().FirstOrDefaultAsync(d => d.Id == id);
        if (doc == null || !Allowed(doc.UserId)) return NotFound();
        string name = Path.GetFileName(doc.StoredFileName);
        if (name != doc.StoredFileName) return NotFound();
        var path = Path.Combine(env.ContentRootPath, "App_Data", "patient-documents", name);
        if (!System.IO.File.Exists(path)) return NotFound(new { message = "The document file was not copied to this server. Restore App_Data/patient-documents from your backup." });
        PrivateHeaders(); return PhysicalFile(path, doc.ContentType);
    }
    /// <summary>Return only the exact archived wording for this signed form version.</summary>
    [HttpGet("consents/{id:int}")]
    public async Task<IActionResult> SignedConsent(int id, bool signupTelehealth = false)
    {
        var c = await db.ConsentRecords.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id);
        if (c == null || !Allowed(c.UserId)) return NotFound();
        var user = await db.Users.AsNoTracking().FirstAsync(x => x.Id == c.UserId);
        var formName = c.FormName;
        var formVersion = c.FormVersion;
        if (signupTelehealth)
        {
            if (formName != "Informed consent" || formVersion != "2026-11-v4") return NotFound();
            var start = c.SignedAtUtc.AddSeconds(-1);
            var end = c.SignedAtUtc.AddSeconds(1);
            var packet = await db.ConsentRecords.AnyAsync(h => h.UserId == c.UserId && h.SignedName == c.SignedName &&
                h.FormName == "HIPAA consent" && h.FormVersion == "2026-11-v3" && h.SignedAtUtc >= start && h.SignedAtUtc <= end);
            if (!packet) return NotFound();
            formName = "Telehealth consent";
            formVersion = "2026-11-v1";
        }
        string? text = null;
        var path = Path.Combine(env.ContentRootPath, "Config", "consentTexts.json");
        if (System.IO.File.Exists(path))
        {
            using var versions = System.Text.Json.JsonDocument.Parse(await System.IO.File.ReadAllTextAsync(path));
            var exact = versions.RootElement.EnumerateArray().FirstOrDefault(v =>
                v.GetProperty("name").GetString() == formName && v.GetProperty("version").GetString() == formVersion);
            if (exact.ValueKind != System.Text.Json.JsonValueKind.Undefined)
                text = exact.GetProperty("text").GetString()?.Replace("{name}", c.SignedName).Replace("{signedDate}", c.SignedAtUtc.ToString("O") + " (UTC)");
        }
        var legacyPath = Path.Combine(env.ContentRootPath, "Config", "consentText.txt");
        if (text == null && c.FormName == "HIPAA consent" && c.FormVersion == "2026-10-v1" && System.IO.File.Exists(legacyPath))
            text = (await System.IO.File.ReadAllTextAsync(legacyPath)).Replace("{name}", c.SignedName).Replace("{signedDate}", c.SignedAtUtc.ToString("O") + " (UTC)");
        PrivateHeaders();
        return Ok(new { c.Id, formName, formVersion, c.SignedName, c.SignedAtUtc, c.AuthorizationJson,
            patientName = user.FirstName + " " + user.LastName, text });
    }

    [HttpGet("consents/{id:int}/pdf")]
    public async Task<IActionResult> Consent(int id)
    {
        var c = await db.ConsentRecords.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id);
        if (c == null || !Allowed(c.UserId)) return NotFound();
        var u = await db.Users.AsNoTracking().FirstAsync(x => x.Id == c.UserId);
        var sections = new List<ReportSection> { new("Consent record", ["Form: " + c.FormName, "Version: " + c.FormVersion, "Signed by: " + c.SignedName, "Signed at UTC: " + c.SignedAtUtc.ToString("O"), "The original signed record remains read-only."]) };
        var consentPath = Path.Combine(env.ContentRootPath, "Config", "consentText.txt");
        var versionsPath = Path.Combine(env.ContentRootPath, "Config", "consentTexts.json");
        bool includedText = false;
        if (System.IO.File.Exists(versionsPath))
        {
            using var versions = System.Text.Json.JsonDocument.Parse(await System.IO.File.ReadAllTextAsync(versionsPath));
            var exact = versions.RootElement.EnumerateArray().FirstOrDefault(v => v.GetProperty("name").GetString() == c.FormName && v.GetProperty("version").GetString() == c.FormVersion);
            if (exact.ValueKind != System.Text.Json.JsonValueKind.Undefined)
            {
                sections.Add(new("Consent text - " + c.FormName + " - " + c.FormVersion, [exact.GetProperty("text").GetString()!.Replace("{name}", c.SignedName).Replace("{signedDate}", c.SignedAtUtc.ToString("O") + " (UTC)")]));
                includedText = true;
            }
        }
        if (!includedText && c.FormName == "HIPAA consent" && c.FormVersion == "2026-10-v1" && System.IO.File.Exists(consentPath))
            sections.Add(new("Consent text - version " + c.FormVersion, [await System.IO.File.ReadAllTextAsync(consentPath)]));
        else if (!includedText)
            sections.Add(new("Original wording", ["Full wording for this form and version is not bundled. Contact the clinic for the original signed copy."]));
        if (c.AuthorizationJson != null) sections.Add(new("Authorization choices at signature", [c.AuthorizationJson]));
        PrivateHeaders(); return File(LetterPdf.Create(new LetterReport("Signed Consent", u.FirstName + " " + u.LastName, c.SignedAtUtc.ToString("yyyy-MM-dd"), sections)), "application/pdf", "Signed-consent.pdf");
    }
    [HttpGet("patients/{userId:int}/pdf")]
    public async Task<IActionResult> Personal(int userId)
    {
        if (!Allowed(userId)) return NotFound();
        var p = await db.PatientProfiles.AsNoTracking().FirstOrDefaultAsync(x => x.UserId == userId); var u = await db.Users.AsNoTracking().FirstOrDefaultAsync(x => x.Id == userId);
        if (p == null || u == null) return NotFound();
        var sections = new List<ReportSection> { new("Personal details", ["Name: " + u.FirstName + " " + p.MiddleInitial + " " + u.LastName, "Date of birth: " + p.DateOfBirth, "Gender: " + p.Gender, "Marital status: " + p.MaritalStatus, "Race: " + p.Race, "Address: " + p.Address, p.City + ", " + p.State + " " + p.Zip, "Cell: " + p.Phone, "Home: " + p.HomePhone, "Work: " + p.WorkPhone]) };
        var policies = await db.InsurancePolicies.AsNoTracking().Where(x => x.UserId == userId).ToListAsync();
        foreach (var x in policies) sections.Add(new(x.Rank + " insurance", ["Company: " + x.Company, "Type: " + x.InsuranceType, "Subscriber ID: " + x.SubscriberId, "Group: " + x.GroupNumber, "Relationship: " + x.Relationship, "Policy holder: " + x.GuarantorFirstName + " " + x.GuarantorLastName, "Policy holder DOB: " + x.GuarantorDateOfBirth, "Policy holder address: " + x.GuarantorAddress + ", " + x.GuarantorCity + ", " + x.GuarantorState + " " + x.GuarantorZip, "Policy holder phone: " + x.GuarantorPhone]));
        PrivateHeaders(); return File(LetterPdf.Create(new LetterReport("Patient Personal Details", u.FirstName + " " + u.LastName, DateTime.UtcNow.ToString("yyyy-MM-dd"), sections)), "application/pdf", "Patient-personal-details.pdf");
    }
}
