using System.Security.Claims;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using ChiroPortal_Backend.Data;
using ChiroPortal_Backend.Models;
using ChiroPortal_Backend.Models.DTOs;

namespace ChiroPortal_Backend.Services;

public sealed class PortalService(AppDbContext db, PortalCatalog catalog)
{
    public static int ActorId(ClaimsPrincipal user) => int.TryParse(user.FindFirstValue(ClaimTypes.NameIdentifier) ?? user.FindFirstValue("sub"), out var id) ? id : 0;
    public static bool IsDoctor(ClaimsPrincipal user) => user.IsInRole("ADMIN");
    public static object FormDto(PortalForm f) => new { f.Id, f.Kind, f.EncounterId, f.FormVersion, answers = PortalCatalog.ReadAnswers(f.AnswersJson), f.IsSubmitted, f.SubmittedAtUtc, f.UpdatedAtUtc, version = Convert.ToBase64String(f.RowVersion) };
    public static object ReportDto(PortalReport r)
    {
        var findings = r.ReleasedAtUtc != null && r.Kind == Controllers.DoctorChartController.FindingsReportKind ? LetterPdf.Read(r.DocumentJson) : null;
        var agreement = findings == null ? null : FindingsPaymentAgreement.Read(findings);
        return new { r.Id, r.Kind, r.Title, r.EncounterId, r.CreatedAtUtc, r.ReleasedAtUtc, version = Convert.ToBase64String(r.RowVersion),
            findingsAcknowledged = findings != null && FindingsAcknowledgement.IsAcknowledged(findings),
            paymentAgreementAccepted = agreement == null ? (bool?)null : agreement.Acceptance != null };
    }
    public async Task<bool> IsPatient(int userId) => await db.PatientProfiles.AnyAsync(p => p.UserId == userId) && await db.Users.AnyAsync(u => u.Id == userId && u.Role!.RoleName == "PATIENT");
    public async Task<(bool Health, bool Fitness, bool PreviousVisit)> Eligibility(int userId)
    {
        var completed = await db.PortalForms.Where(f => f.UserId == userId && f.IsSubmitted && (f.Kind.ToLower() == "health" || f.Kind.ToLower() == "fitness")).Select(f => f.Kind.ToLower()).Distinct().ToListAsync();
        var tableKinds = await db.QuestionnaireResponses.Where(q => q.UserId == userId).Select(q => q.Kind.ToLower()).Distinct().ToListAsync();
        completed.AddRange(tableKinds);
        var previous = await db.Appointments.AnyAsync(a => (a.UserId == userId || a.UserId == null && a.Patient!.UserId == userId) && a.Status == AppointmentStatus.Completed) || await db.ClinicalEncounters.AnyAsync(e => e.UserId == userId && e.CompletedAtUtc != null);
        return (completed.Contains("health"), completed.Contains("fitness"), previous);
    }
    public async Task<object?> Snapshot(int userId, bool doctor = false)
    {
        var u = await db.Users.AsNoTracking().FirstOrDefaultAsync(x => x.Id == userId);
        var p = await db.PatientProfiles.AsNoTracking().FirstOrDefaultAsync(x => x.UserId == userId);
        if (u == null || p == null) return null;
        var e = await Eligibility(userId);
        var forms = await db.PortalForms.AsNoTracking().Where(f => f.UserId == userId && f.Kind != PatientVisitStatement.Kind &&
            (doctor || f.Kind.ToLower() == "health" || f.Kind.ToLower() == "fitness")).OrderByDescending(f => f.UpdatedAtUtc).ToListAsync();
        var reports = await db.PortalReports.AsNoTracking()
            .Where(r => r.UserId == userId && (doctor ? r.Kind != TreatmentPlanStore.ReportKind : r.ReleasedAtUtc != null))
            .OrderByDescending(r => r.CreatedAtUtc).ToListAsync();
        return new
        {
            user = new { u.Id, u.FirstName, u.LastName, email = doctor ? null : u.Email, u.CreatedAt },
            profile = new { p.MiddleInitial, p.DateOfBirth, p.Gender, p.MaritalStatus, p.Race, p.Address, p.City, p.State, p.Zip, p.Phone, p.HomePhone, p.WorkPhone },
            policies = await db.InsurancePolicies.AsNoTracking().Where(x => x.UserId == userId).Select(x => new { x.Rank, x.Company, x.Relationship, x.InsuranceType, x.SubscriberId, x.GroupNumber, x.GuarantorFirstName, x.GuarantorLastName, x.GuarantorDateOfBirth, x.GuarantorAddress, x.GuarantorCity, x.GuarantorState, x.GuarantorZip, x.GuarantorPhone }).ToListAsync(),
            documents = await db.PatientDocuments.AsNoTracking().Where(d => d.UserId == userId).Select(d => new { d.Id, d.DocumentType, d.ContentType, d.UploadedAt }).ToListAsync(),
            consents = await db.ConsentRecords.AsNoTracking().Where(c => c.UserId == userId).Select(c => new { c.Id, c.FormName, c.FormVersion, c.SignedName, c.SignedAtUtc, c.AuthorizationJson,
                renewalRequested = db.PortalAuditEvents.Any(e => e.Action == ChiroPortal_Backend.Controllers.ConsentRenewalsController.Requested && e.RecordId == c.Id)
                    && !db.ConsentRecords.Any(n => n.UserId == c.UserId && n.FormName == c.FormName && n.Id > c.Id)
            }).ToListAsync(),
            forms = forms.Select(FormDto), reports = reports.Select(ReportDto),
            questionnaireResponses = await db.QuestionnaireResponses.AsNoTracking().Where(q => q.UserId == userId).OrderByDescending(q => q.SubmittedAtUtc).ThenByDescending(q => q.Id).Select(q => new { q.Id, q.Kind, q.AnswersJson, q.SubmittedAtUtc, format = "table" }).ToListAsync(),
            eligibility = new { healthSubmitted = e.Health, fitnessSubmitted = e.Fitness, verifiedPreviousVisit = e.PreviousVisit, canBookNew = e.Health && e.Fitness, canBookFollowUp = e.PreviousVisit },
            appointments = await db.Appointments.AsNoTracking().Where(a => a.UserId == userId || a.UserId == null && a.Patient!.UserId == userId).OrderByDescending(a => a.Date).ThenBy(a => a.Time).Select(a => new { a.Id, a.Date, a.Time, a.VisitType, a.Status, a.CheckedInAtUtc }).Take(100).ToListAsync(),
            encounters = doctor ? await db.ClinicalEncounters.AsNoTracking().Where(x => x.UserId == userId).OrderByDescending(x => x.StartedAtUtc).Select(x => new { x.Id, x.AppointmentId, x.StartedAtUtc, x.CompletedAtUtc }).Take(100).ToListAsync() : null
        };
    }
    public async Task<(object? Data, string? Error)> SaveForm(int userId, string kind, SavePortalFormRequest request, int actor)
    {
        if (kind.StartsWith("exam-") && request.Answers.TryGetValue("examStatus", out var status) && status == "not-indicated")
            request.Answers = request.Answers.Where(x => new[] { "examStatus", "reason", "side", "diagnosis" }.Contains(x.Key)).ToDictionary(x => x.Key, x => x.Value);
        var error = catalog.Validate(kind, request.Answers, request.Submit);
        if (error != null) return (null, error);
        if (request.EncounterId != null && !await db.ClinicalEncounters.AnyAsync(e => e.Id == request.EncounterId && e.UserId == userId && e.CompletedAtUtc == null)) return (null, "Select an open encounter for this patient.");
        var draft = await db.PortalForms.FirstOrDefaultAsync(f => f.UserId == userId && f.Kind == kind && f.EncounterId == request.EncounterId && !f.IsSubmitted);
        if (draft != null && (request.Version == null || request.Version != Convert.ToBase64String(draft.RowVersion))) return (null, "This questionnaire changed in another window. Reload it before saving.");
        if (draft == null && request.Version != null) return (null, "This questionnaire was already submitted. Reload it before starting a new one.");
        if (draft == null) { draft = new PortalForm { UserId = userId, Kind = kind, EncounterId = request.EncounterId }; db.PortalForms.Add(draft); }
        draft.AnswersJson = JsonSerializer.Serialize(request.Answers);
        draft.IsSubmitted = request.Submit;
        draft.UpdatedAtUtc = DateTime.UtcNow;
        if (request.Submit) draft.SubmittedAtUtc = DateTime.UtcNow;
        db.PortalAuditEvents.Add(new PortalAuditEvent { ActorUserId = actor, PatientUserId = userId, Action = request.Submit ? "form-submitted" : "form-draft-saved" });
        try { await db.SaveChangesAsync(); }
        catch (DbUpdateConcurrencyException) { return (null, "This questionnaire changed in another window. Reload it before saving."); }
        return (FormDto(draft), null);
    }
}
