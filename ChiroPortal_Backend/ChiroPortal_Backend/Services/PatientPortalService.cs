using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using ChiroPortal_Backend.Data;
using ChiroPortal_Backend.Helpers;
using ChiroPortal_Backend.Models;
using ChiroPortal_Backend.Models.DTOs;

using ChiroPortal_Backend.Controllers;

namespace ChiroPortal_Backend.Services;

public class PatientPortalService : IPatientPortalService
{
    // InsuranceCard = the front. The Secondary... ones are the secondary insurance card (front and back).
    private static readonly string[] DocumentTypes = { "PhotoId", "InsuranceCard", "InsuranceCardBack", "SecondaryInsuranceCard", "SecondaryInsuranceCardBack" };
    private static readonly string[] QuestionnaireKinds = { "Health", "Fitness" };

    private readonly AppDbContext _db;
    private readonly IWebHostEnvironment _env;
    private readonly ILogger<PatientPortalService> _logger;
    private readonly PortalService _portal;
    private readonly PatientQuestionnaireCatalog _questionnaires;

    public PatientPortalService(AppDbContext db, IWebHostEnvironment env, ILogger<PatientPortalService> logger, PortalService portal, PatientQuestionnaireCatalog questionnaires)
    {
        _db = db;
        _env = env;
        _logger = logger;
        _portal = portal;
        _questionnaires = questionnaires;
    }

    /// <summary>Same folder the sign-up uses. Outside wwwroot, so files are never public.</summary>
    private string DocumentsFolder => Path.Combine(_env.ContentRootPath, "App_Data", "patient-documents");

    // ── Dashboard ──
    public async Task<PatientSummary?> GetSummaryAsync(int userId)
    {
        var user = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId);
        if (user == null) return null;

        var health = await _db.QuestionnaireResponses.Where(q => q.UserId == userId && q.Kind.ToLower() == "health")
            .OrderByDescending(q => q.Id).Select(q => (DateTime?)q.SubmittedAtUtc).FirstOrDefaultAsync();
        var fitness = await _db.QuestionnaireResponses.Where(q => q.UserId == userId && q.Kind.ToLower() == "fitness")
            .OrderByDescending(q => q.Id).Select(q => (DateTime?)q.SubmittedAtUtc).FirstOrDefaultAsync();
        var previousForms = await _db.PortalForms.AsNoTracking()
            .Where(f => f.UserId == userId && f.IsSubmitted && (f.Kind.ToLower() == "health" || f.Kind.ToLower() == "fitness"))
            .Select(f => new { f.Kind, f.SubmittedAtUtc }).ToListAsync();
        health = previousForms.Where(f => f.Kind.ToLower() == "health").Select(f => f.SubmittedAtUtc).Append(health).Max();
        fitness = previousForms.Where(f => f.Kind.ToLower() == "fitness").Select(f => f.SubmittedAtUtc).Append(fitness).Max();
        var eligibility = await _portal.Eligibility(userId);

        return new PatientSummary
        {
            HasOpenVisitToday = await PatientVisitStatement.ActiveToday(_db.ClinicalEncounters, _db.ClinicalNotes, userId).AnyAsync(),
            FirstName = user.FirstName ?? string.Empty,
            DocumentCount = await _db.PatientDocuments.CountAsync(d => d.UserId == userId),
            HasConsentRenewal = await _db.ConsentRecords.AnyAsync(c => c.UserId == userId && _db.PortalAuditEvents.Any(e => e.Action == ConsentRenewalsController.Requested && e.RecordId == c.Id)
                && !_db.ConsentRecords.Any(n => n.UserId == c.UserId && n.FormName == c.FormName && n.Id > c.Id)),
            ConsentCount = await _db.ConsentRecords.CountAsync(c => c.UserId == userId),
            HealthLastSavedUtc = health,
            FitnessLastSavedUtc = fitness,
            CanBookNew = eligibility.Health && eligibility.Fitness,
            CanBookFollowUp = eligibility.PreviousVisit
        };
    }

    // ── My details ──
    public async Task<PatientDetails?> GetDetailsAsync(int userId)
    {
        var user = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId);
        var profile = await _db.PatientProfiles.AsNoTracking().FirstOrDefaultAsync(p => p.UserId == userId);
        if (user == null || profile == null) return null;

        var policies = await _db.InsurancePolicies.AsNoTracking().Where(p => p.UserId == userId).ToListAsync();

        return new PatientDetails
        {
            FirstName = user.FirstName ?? string.Empty,
            MiddleInitial = profile.MiddleInitial,
            LastName = user.LastName ?? string.Empty,
            DateOfBirth = profile.DateOfBirth,
            Gender = profile.Gender,
            MaritalStatus = profile.MaritalStatus,
            Race = profile.Race,
            Address = profile.Address,
            City = profile.City,
            State = profile.State,
            Zip = profile.Zip,
            Phone = profile.Phone,
            HomePhone = profile.HomePhone,
            WorkPhone = profile.WorkPhone,
            SmsReminders = profile.SmsReminders,
            Email = user.Email,
            Primary = ToInput(policies.FirstOrDefault(p => p.Rank == "Primary")),
            Secondary = ToInput(policies.FirstOrDefault(p => p.Rank == "Secondary"))
        };
    }

    public async Task<string?> UpdateDetailsAsync(int userId, PatientDetails details)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId);
        var profile = await _db.PatientProfiles.FirstOrDefaultAsync(p => p.UserId == userId);
        if (user == null || profile == null) return "We could not find your account.";

        var dob = details.DateOfBirth!.Value;
        var today = DateOnly.FromDateTime(DateTimeHelper.GetCentralTime());
        if (dob > today || dob.Year < 1900) return "Please check your date of birth.";

        // Check both insurance plans with the same rules as the sign-up
        var policies = new List<InsurancePolicy>();
        foreach (var (rank, input) in new[] { ("Primary", details.Primary), ("Secondary", details.Secondary) })
        {
            var (policy, problem) = PatientSignupService.BuildPolicy(rank, input, today);
            if (problem != null) return problem;
            if (policy != null) policies.Add(policy);
        }
        if (policies.Count > 0 && policies.All(p => p.Rank != "Primary"))
            return "Please fill in your main insurance before the secondary insurance.";

        user.FirstName = details.FirstName.Trim();
        user.LastName = details.LastName.Trim();

        profile.DateOfBirth = dob;
        profile.MiddleInitial = PatientSignupService.Clean(details.MiddleInitial)?.ToUpperInvariant();
        profile.Gender = details.Gender.Trim();
        profile.MaritalStatus = PatientSignupService.Clean(details.MaritalStatus);
        profile.Race = PatientSignupService.Clean(details.Race);
        profile.Address = details.Address.Trim();
        profile.City = details.City.Trim();
        profile.State = details.State.Trim().ToUpperInvariant();
        profile.Zip = details.Zip.Trim();
        profile.Phone = details.Phone.Trim();
        profile.HomePhone = PatientSignupService.Clean(details.HomePhone);
        profile.WorkPhone = PatientSignupService.Clean(details.WorkPhone);

        var patient = await _db.Patients.FirstOrDefaultAsync(p => p.UserId == userId);
        if (patient != null)
        {
            patient.FullName = string.Join(" ", new[] { user.FirstName, profile.MiddleInitial, user.LastName }.Where(s => !string.IsNullOrWhiteSpace(s)));
            patient.Phone = profile.Phone;
        }

        if (details.SmsReminders is bool sms && sms != profile.SmsReminders)
        {
            profile.SmsReminders = sms;
            profile.SmsRemindersChangedAtUtc = DateTime.UtcNow;   // keep the date the patient changed their mind
        }

        // Replace the insurance rows with what the patient just saved
        var oldPolicies = await _db.InsurancePolicies.Where(p => p.UserId == userId).ToListAsync();
        _db.InsurancePolicies.RemoveRange(oldPolicies);
        foreach (var policy in policies)
        {
            policy.UserId = userId;
            _db.InsurancePolicies.Add(policy);
        }

        _db.PortalAuditEvents.Add(new PortalAuditEvent { ActorUserId = userId, PatientUserId = userId, Action = "profile-updated" });
        await _db.SaveChangesAsync();
        _logger.LogInformation("Patient {UserId} updated their details", userId);
        return null;
    }

    private static InsuranceInput? ToInput(InsurancePolicy? p) => p == null ? null : new InsuranceInput
    {
        Company = p.Company,
        Relationship = p.Relationship,
        InsuranceType = p.InsuranceType,
        SubscriberId = p.SubscriberId,
        GroupNumber = p.GroupNumber,
        GuarantorFirstName = p.GuarantorFirstName,
        GuarantorLastName = p.GuarantorLastName,
        GuarantorDateOfBirth = p.GuarantorDateOfBirth,
        GuarantorAddress = p.GuarantorAddress,
        GuarantorCity = p.GuarantorCity,
        GuarantorState = p.GuarantorState,
        GuarantorZip = p.GuarantorZip,
        GuarantorPhone = p.GuarantorPhone
    };

    // ── My ID & insurance cards ──
    public Task<List<PatientDocumentDto>> GetDocumentsAsync(int userId) =>
        _db.PatientDocuments.AsNoTracking().Where(d => d.UserId == userId).OrderBy(d => d.Id)
            .Select(d => new PatientDocumentDto
            {
                Id = d.Id, DocumentType = d.DocumentType, ContentType = d.ContentType, SizeBytes = d.SizeBytes, UploadedAt = d.UploadedAt
            })
            .ToListAsync();

    public async Task<(string Path, string ContentType)?> GetDocumentFileAsync(int userId, int documentId)
    {
        var doc = await _db.PatientDocuments.AsNoTracking().FirstOrDefaultAsync(d => d.Id == documentId && d.UserId == userId);
        if (doc == null) return null;

        var path = Path.Combine(DocumentsFolder, Path.GetFileName(doc.StoredFileName));
        return File.Exists(path) ? (path, doc.ContentType) : null;
    }

    public async Task<(PatientDocumentDto? Document, string? Error)> AddDocumentAsync(int userId, string documentType, IFormFile file)
    {
        if (!DocumentTypes.Contains(documentType)) return (null, "Unknown document type.");
        if (file.Length == 0) return (null, "The photo is empty. Please try again.");
        if (file.Length > PatientSignupService.MaxPhotoBytes) return (null, "That photo is too large. Each photo must be under 8 MB.");

        var extension = await PatientSignupService.DetectImageExtensionAsync(file);
        if (extension == null) return (null, "Please upload photos only (JPG, PNG or WEBP).");

        Directory.CreateDirectory(DocumentsFolder);
        var storedName = $"{Guid.NewGuid():N}{extension}";
        var fullPath = Path.Combine(DocumentsFolder, storedName);
        await using (var stream = new FileStream(fullPath, FileMode.CreateNew))
        {
            await file.CopyToAsync(stream);
        }

        // A new photo replaces the old photo of the same type
        var old = await _db.PatientDocuments.Where(d => d.UserId == userId && d.DocumentType == documentType).ToListAsync();
        _db.PatientDocuments.RemoveRange(old);

        var doc = new PatientDocument
        {
            UserId = userId,
            DocumentType = documentType,
            StoredFileName = storedName,
            ContentType = PatientSignupService.ContentTypeFor(extension),
            SizeBytes = file.Length,
            UploadedAt = DateTime.UtcNow
        };
        _db.PatientDocuments.Add(doc);

        try
        {
            await _db.SaveChangesAsync();
        }
        catch
        {
            try { File.Delete(fullPath); } catch { /* best effort */ }
            throw;
        }

        foreach (var o in old) DeleteFileQuietly(o.StoredFileName);

        return (new PatientDocumentDto
        {
            Id = doc.Id, DocumentType = doc.DocumentType, ContentType = doc.ContentType, SizeBytes = doc.SizeBytes, UploadedAt = doc.UploadedAt
        }, null);
    }

    public async Task<bool> DeleteDocumentAsync(int userId, int documentId)
    {
        var doc = await _db.PatientDocuments.FirstOrDefaultAsync(d => d.Id == documentId && d.UserId == userId);
        if (doc == null) return false;

        _db.PatientDocuments.Remove(doc);
        await _db.SaveChangesAsync();
        DeleteFileQuietly(doc.StoredFileName);
        return true;
    }

    private void DeleteFileQuietly(string storedName)
    {
        try { File.Delete(Path.Combine(DocumentsFolder, Path.GetFileName(storedName))); }
        catch (Exception ex) { _logger.LogWarning(ex, "Could not delete an old document file"); }
    }

    // ── My consent forms (read only: a signed form is never changed) ──
    public Task<List<ConsentRecordDto>> GetConsentsAsync(int userId) =>
        _db.ConsentRecords.AsNoTracking().Where(c => c.UserId == userId).OrderByDescending(c => c.Id)
            .Select(c => new ConsentRecordDto
            {
                Id = c.Id, FormName = c.FormName, FormVersion = c.FormVersion, SignedName = c.SignedName,
                RenewalRequested = _db.PortalAuditEvents.Any(e => e.Action == ConsentRenewalsController.Requested && e.RecordId == c.Id)
                && !_db.ConsentRecords.Any(n => n.UserId == c.UserId && n.FormName == c.FormName && n.Id > c.Id),
                SignedAtUtc = c.SignedAtUtc, AuthorizationJson = c.AuthorizationJson
            })
            .ToListAsync();

        // ── My appointments ──
    public async Task<List<PatientAppointmentDto>> GetAppointmentsAsync(int userId)
    {
        // Only explicit account links are trusted. A shared phone or email never grants record access.
        // Legacy bookings can be linked after review using the supplied SQL review procedure.
        var rows = await _db.Appointments.AsNoTracking()
            .Where(a => a.UserId == userId ||
                        (a.UserId == null && a.Patient!.UserId == userId))
            .OrderBy(a => a.Date).ThenBy(a => a.Time)
            .Select(a => new
            {
                a.Id, a.Date, a.Time, a.VisitType, a.Status,
                ServiceTitle = a.Service != null ? a.Service.Title : null
            })
            .ToListAsync();

        var now = DateTimeHelper.GetCentralTime();
        var visits = rows.Select(a => new PatientAppointmentDto
        {
            Id = a.Id,
            Date = a.Date,
            Time = a.Time,
            VisitType = a.VisitType.ToString(),
            Status = a.Status.ToString(),
            ServiceTitle = a.ServiceTitle,
            IsUpcoming = a.Date.ToDateTime(a.Time) > now &&
                         a.Status != AppointmentStatus.Cancelled && a.Status != AppointmentStatus.Completed &&
                         a.Status != AppointmentStatus.NoShow
        }).ToList();

        // Visits booked online in Acuity Scheduling (kept up to date by AcuitySyncService)
        var online = await _db.AcuityAppointments.AsNoTracking().Where(a => a.UserId == userId).ToListAsync();
        visits.AddRange(online.Select(a => new PatientAppointmentDto
        {
            Id = a.Id,
            Date = a.Date,
            Time = a.Time,
            VisitType = "Online",
            Status = a.Status,
            ServiceTitle = a.AppointmentType,
            IsUpcoming = a.Date.ToDateTime(a.Time) > now && a.Status != "Cancelled",
            Source = "Acuity"
        }));

        return visits.OrderBy(v => v.Date).ThenBy(v => v.Time).ToList();
    }
    

    // ── Questionnaires (every Save is kept) ──
    private static string? NormalizeKind(string kind) =>
        QuestionnaireKinds.FirstOrDefault(k => k.Equals(kind, StringComparison.OrdinalIgnoreCase));

    public async Task<List<QuestionnaireDto>> GetQuestionnairesAsync(int userId, string kind)
    {
        var k = NormalizeKind(kind);
        if (k == null) return new List<QuestionnaireDto>();

        var tableCopies = await _db.QuestionnaireResponses.AsNoTracking().Where(q => q.UserId == userId && q.Kind == k)
            .OrderByDescending(q => q.Id)
            .Select(q => new QuestionnaireDto { Id = q.Id, Kind = q.Kind, AnswersJson = q.AnswersJson, SubmittedAtUtc = q.SubmittedAtUtc })
            .ToListAsync();
        var catalogKind = k.ToLowerInvariant();
        var detailedCopies = await _db.PortalForms.AsNoTracking()
            .Where(f => f.UserId == userId && f.Kind == catalogKind && f.IsSubmitted)
            .Select(f => new QuestionnaireDto { Id = f.Id, Kind = f.Kind, AnswersJson = f.AnswersJson, SubmittedAtUtc = f.SubmittedAtUtc ?? f.UpdatedAtUtc, Format = "catalog" })
            .ToListAsync();
        return tableCopies.Concat(detailedCopies).OrderByDescending(q => q.SubmittedAtUtc).ThenByDescending(q => q.Id).ToList();
    }

    public async Task<(QuestionnaireDto? Saved, string? Error)> SaveQuestionnaireAsync(int userId, string kind, string answersJson)
    {
        var k = NormalizeKind(kind);
        if (k == null) return (null, "Unknown questionnaire.");

        var error = _questionnaires.Validate(k.ToLowerInvariant(), answersJson);
        if (error != null) return (null, error);

        var row = new QuestionnaireResponse { UserId = userId, Kind = k, AnswersJson = answersJson, SubmittedAtUtc = DateTime.UtcNow };
        _db.QuestionnaireResponses.Add(row);
        _db.PortalAuditEvents.Add(new PortalAuditEvent { ActorUserId = userId, PatientUserId = userId, Action = "patient-questionnaire-submitted" });
        await _db.SaveChangesAsync();

        return (new QuestionnaireDto { Id = row.Id, Kind = row.Kind, AnswersJson = row.AnswersJson, SubmittedAtUtc = row.SubmittedAtUtc }, null);
    }
}
