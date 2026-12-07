using System.Data;
using System.Globalization;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using ChiroPortal_Backend.Data;
using ChiroPortal_Backend.Helpers;
using ChiroPortal_Backend.Models;
using ChiroPortal_Backend.Models.DTOs;
using ChiroPortal_Backend.Services;

namespace ChiroPortal_Backend.Controllers;

/// <summary>
/// Doctor portal chart: the Patient list with check-in, the Patient details menu (items 1 to 7, saved section by section),
/// the SOAP note (item 8) and the voice recordings (item 9). Doctor (ADMIN) only.
/// There is no transcript and no AI here: recordings are stored as audio, notes are typed by the doctor.
/// </summary>
[ApiController, Authorize(Roles = "ADMIN"), Route("api/doctor"), ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public class DoctorChartController(AppDbContext db, PortalService portal, IWebHostEnvironment env) : ControllerBase
{
    /// <summary>The claim form has 12 diagnosis fields per visit.</summary>
    public const int MaxDiagnoses = 12;
    public const string FindingsReportKind = "report-of-findings";
    private const string NewPatient = "NewPatient", FollowUp = "FollowUp";

    // 1 History, 2 Consultation, 3A-3E Examination (3A Vital signs, 3B Patient examination, 3C Range of motion,
    // 3D Orthopedic and neurological testing, 3E Fitness exam), 4 Diagnosis, 5 Treatment plan,
    // 6 Report of findings with 6B Image testing and 6C Laboratory testing, 7A-7E Clinical services.
    // Migration 20261117002107_ExamTabRestructure moved the older 3A-3I rows to these codes.
    private static readonly HashSet<string> SectionCodes =
        ["1", "2", "3A", "3B", "3C", "3D", "3E", "4", "5", "6", "6B", "6C", "7A", "7B", "7C", "7D", "7E"];
    public const string FitnessExamCode = "3E";

    private int Actor => PortalService.ActorId(User);
    private string AudioPath(string name) => Path.Combine(env.ContentRootPath, "App_Data", "recordings", Path.GetFileName(name));

    private static int? Age(DateOnly? dob, DateOnly today) =>
        dob.HasValue && dob.Value.Year >= 1900 && dob.Value <= today
            ? today.Year - dob.Value.Year - (dob.Value.AddYears(today.Year - dob.Value.Year) > today ? 1 : 0)
            : null;

    private static JsonElement ReadJson(string? json)
    {
        try
        {
            using var doc = JsonDocument.Parse(string.IsNullOrWhiteSpace(json) ? "{}" : json);
            return doc.RootElement.Clone();
        }
        catch (JsonException)
        {
            using var empty = JsonDocument.Parse("{}");
            return empty.RootElement.Clone();
        }
    }

    private static string Clip(string? text, int max)
    {
        var value = (text ?? "").Trim();
        return value.Length <= max ? value : value[..max];
    }

    private static object VisitDto(ClinicalEncounter e, bool resumed) =>
        new { encounterId = e.Id, userId = e.UserId, visitType = e.VisitType, checkedInAtUtc = e.StartedAtUtc, completedAtUtc = e.CompletedAtUtc, intakeCompletedAtUtc = e.IntakeCompletedAtUtc, resumed };

    internal sealed record SavedSection(string Code, object Data, int EncounterId, DateTime SavedAtUtc, string Version)
    {
        [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
        public List<TreatmentPlanHistory.Entry>? History { get; init; }
    }

    internal static SavedSection SectionDto(ChartSection s, JsonObject? plan = null) =>
        new(s.SectionCode, (object?)plan ?? ReadJson(s.DataJson), s.EncounterId, s.UpdatedAtUtc, Convert.ToBase64String(s.RowVersion));

    internal static async Task<SavedSection> TreatmentPlanDto(AppDbContext db, ChartSection row, JsonObject? plan = null)
    {
        plan ??= await TreatmentPlanStore.Read(db, row);
        return SectionDto(row, plan) with {
            SavedAtUtc = DateTime.SpecifyKind(row.UpdatedAtUtc, DateTimeKind.Utc),
            History = await TreatmentPlanHistory.Read(db, row, plan["releasedReportId"] != null)
        };
    }

    // ───────────────────────── Patient list and check-in ─────────────────────────

    /// <summary>
    /// Patients for one clinic date: everyone with an appointment that day or already checked in that day.
    /// With a search text it looks through all patients instead (walk-ins).
    /// Each row says whether the patient is new or follow-up and whether both questionnaires are in.
    /// </summary>
    [HttpGet("patient-list")]
    public async Task<IActionResult> PatientList(DateOnly? date, string? q)
    {
        var today = DateOnly.FromDateTime(DateTimeHelper.GetCentralTime());
        var day = date ?? today;
        var (fromUtc, toUtc) = DateTimeHelper.ClinicDayUtc(day);
        var term = (q ?? "").Trim();

        var bookedLocal = await db.Appointments.AsNoTracking()
            .Where(a => a.Date == day && a.Status != AppointmentStatus.Cancelled && a.Status != AppointmentStatus.NoShow)
            .Select(a => new { UserId = a.UserId ?? a.Patient!.UserId, a.Time }).ToListAsync();
        var bookedAcuity = await db.AcuityAppointments.AsNoTracking()
            .Where(a => a.Date == day && a.Status != "Cancelled")
            .Select(a => new { UserId = (int?)a.UserId, a.Time }).ToListAsync();
        var appointmentTimes = new Dictionary<int, TimeOnly>();
        foreach (var item in bookedLocal.Concat(bookedAcuity).Where(x => x.UserId.HasValue).OrderBy(x => x.Time))
            appointmentTimes.TryAdd(item.UserId!.Value, item.Time);

        List<int> userIds;
        if (term.Length > 0)
        {
            userIds = await (
                from user in db.Users.AsNoTracking()
                where user.Role!.RoleName == "PATIENT"
                join profile in db.PatientProfiles.AsNoTracking() on user.Id equals profile.UserId into profiles
                from profile in profiles.DefaultIfEmpty()
                where user.FirstName.Contains(term) || user.LastName.Contains(term)
                    || (user.FirstName + " " + user.LastName).Contains(term)
                    || user.Id.ToString() == term
                    || (profile != null && profile.Phone.Contains(term))
                orderby user.LastName, user.FirstName
                select user.Id).Take(50).ToListAsync();
        }
        else
        {
            var seenToday = await db.ClinicalEncounters.AsNoTracking()
                .Where(e => e.StartedAtUtc >= fromUtc && e.StartedAtUtc < toUtc)
                .Select(e => e.UserId).ToListAsync();
            userIds = appointmentTimes.Keys.Concat(seenToday).Distinct().ToList();
        }

        var users = await db.Users.AsNoTracking()
            .Where(u => userIds.Contains(u.Id) && u.Role!.RoleName == "PATIENT")
            .Select(u => new { u.Id, u.FirstName, u.LastName }).ToListAsync();
        var births = await db.PatientProfiles.AsNoTracking()
            .Where(p => userIds.Contains(p.UserId))
            .Select(p => new { p.UserId, p.DateOfBirth }).ToListAsync();
        var questionnaireForms = await db.PortalForms.AsNoTracking()
            .Where(f => userIds.Contains(f.UserId) && f.IsSubmitted && (f.Kind.ToLower() == "health" || f.Kind.ToLower() == "fitness"))
            .Select(f => new { f.UserId, f.Kind }).Distinct().ToListAsync();
        var questionnaireResponses = await db.QuestionnaireResponses.AsNoTracking()
            .Where(r => userIds.Contains(r.UserId))
            .Select(r => new { r.UserId, r.Kind }).Distinct().ToListAsync();
        var submitted = questionnaireForms.Concat(questionnaireResponses)
            .GroupBy(x => x.UserId)
            .ToDictionary(g => g.Key, g => g.Select(v => v.Kind.ToLowerInvariant()).ToHashSet());
        var encounters = await db.ClinicalEncounters.AsNoTracking()
            .Where(e => userIds.Contains(e.UserId))
            .Select(e => new { e.Id, e.UserId, e.StartedAtUtc, e.CompletedAtUtc, e.IntakeCompletedAtUtc, e.VisitType }).ToListAsync();
        var completedAppointmentUsers = await db.Appointments.AsNoTracking()
            .Where(a => a.Status == AppointmentStatus.Completed
                && (a.UserId.HasValue && userIds.Contains(a.UserId.Value)
                    || a.UserId == null && a.Patient!.UserId.HasValue && userIds.Contains(a.Patient.UserId.Value)))
            .Select(a => a.UserId ?? a.Patient!.UserId).ToListAsync();
        var hadCompletedAppointment = completedAppointmentUsers.Where(id => id.HasValue).Select(id => id!.Value).ToHashSet();

        var items = users
            .OrderBy(u => appointmentTimes.TryGetValue(u.Id, out var time) ? time : TimeOnly.MaxValue)
            .ThenBy(u => u.LastName).ThenBy(u => u.FirstName)
            .Select(u =>
            {
                var mine = encounters.Where(e => e.UserId == u.Id).OrderByDescending(e => e.StartedAtUtc).ToList();
                // The visit to open: the one checked in on this clinic date, otherwise one still open from before.
                var current = mine.FirstOrDefault(e => e.StartedAtUtc >= fromUtc && e.StartedAtUtc < toUtc) ?? mine.FirstOrDefault(e => e.CompletedAtUtc == null);
                bool followUp = current != null || hadCompletedAppointment.Contains(u.Id) || mine.Any(e => e.CompletedAtUtc != null || e.IntakeCompletedAtUtc != null);
                submitted.TryGetValue(u.Id, out var kinds);
                var birth = births.FirstOrDefault(b => b.UserId == u.Id);
                return new
                {
                    userId = u.Id,
                    firstName = u.FirstName,
                    lastName = u.LastName,
                    age = Age(birth?.DateOfBirth, today),
                    healthSubmitted = kinds != null && kinds.Contains("health"),
                    fitnessSubmitted = kinds != null && kinds.Contains("fitness"),
                    kind = followUp ? "followUp" : "new",
                    appointmentTime = appointmentTimes.TryGetValue(u.Id, out var at) ? at.ToString("h:mm tt", CultureInfo.InvariantCulture) : null,
                    encounterId = current?.Id,
                    visitType = current == null ? null : current.VisitType ?? (mine.Any(e => e.StartedAtUtc < current.StartedAtUtc
                        && (e.CompletedAtUtc != null || e.IntakeCompletedAtUtc != null)) ? FollowUp : NewPatient),
                    checkedInAtUtc = current?.StartedAtUtc,
                    visitCompleted = current != null && current.CompletedAtUtc != null
                };
            }).ToList();

        return Ok(new { date = day, searched = term.Length > 0, items });
    }

    /// <summary>
    /// Check a patient in. Refused until BOTH questionnaires are submitted.
    /// Creates the visit (clinical encounter) as a new-patient or follow-up visit, or returns the visit that is still open.
    /// </summary>
    [HttpPost("patients/{userId:int}/check-in")]
    public async Task<IActionResult> CheckIn(int userId, CheckInRequest request)
    {
        if (!await portal.IsPatient(userId)) return NotFound();
        var eligibility = await portal.Eligibility(userId);
        if (!eligibility.Health || !eligibility.Fitness)
            return Conflict(new { message = "Both questionnaires must be submitted before check-in." });

        bool hadVisit = eligibility.PreviousVisit
            || await db.ClinicalEncounters.AnyAsync(e => e.UserId == userId && e.IntakeCompletedAtUtc != null);
        var open = await db.ClinicalEncounters
            .Where(e => e.UserId == userId && e.CompletedAtUtc == null)
            .OrderByDescending(e => e.StartedAtUtc).FirstOrDefaultAsync();
        if (open != null)
        {
            if (open.VisitType == null) { open.VisitType = hadVisit ? FollowUp : NewPatient; await db.SaveChangesAsync(); }
            return Ok(VisitDto(open, true));
        }

        var now = DateTime.UtcNow;
        var today = DateOnly.FromDateTime(DateTimeHelper.GetCentralTime());
        // Link today's booked appointment (if there is one that no visit uses yet) so the dashboard shows it as checked in.
        var linkedAppointmentIds = await db.ClinicalEncounters
            .Where(e => e.UserId == userId && e.AppointmentId != null)
            .Select(e => e.AppointmentId!.Value).ToListAsync();
        var todaysAppointments = await db.Appointments
            .Where(a => (a.UserId == userId || a.UserId == null && a.Patient!.UserId == userId) && a.Date == today
                && (a.Status == AppointmentStatus.Requested || a.Status == AppointmentStatus.Confirmed || a.Status == AppointmentStatus.CheckedIn))
            .OrderBy(a => a.Time).ToListAsync();
        var appointment = todaysAppointments.FirstOrDefault(a => !linkedAppointmentIds.Contains(a.Id) && (request.AppointmentId == null || a.Id == request.AppointmentId));
        if (appointment != null)
        {
            appointment.Status = AppointmentStatus.CheckedIn;
            appointment.CheckedInAtUtc ??= now;
        }

        var encounter = new ClinicalEncounter
        {
            UserId = userId,
            AppointmentId = appointment?.Id,
            CreatedById = Actor,
            StartedAtUtc = now,
            VisitType = hadVisit ? FollowUp : NewPatient
        };
        db.ClinicalEncounters.Add(encounter);
        db.PortalAuditEvents.Add(new PortalAuditEvent { ActorUserId = Actor, PatientUserId = userId, Action = "checked-in" });
        await db.SaveChangesAsync();
        return Ok(VisitDto(encounter, false));
    }

    // ───────────────────────── Chart: items 1 to 7 ─────────────────────────

    /// <summary>
    /// Everything the chart screen needs for one visit: the patient, the visit, the saved sections,
    /// the uploaded ID / insurance card documents and the latest Health and Fitness answers.
    /// A section saved in THIS visit wins; otherwise the newest copy from an earlier visit is returned
    /// (that is how a follow-up visit shows the first-visit record).
    /// </summary>
    [HttpGet("visits/{encounterId:int}/chart")]
    public async Task<IActionResult> Chart(int encounterId)
    {
        var encounter = await db.ClinicalEncounters.AsNoTracking().FirstOrDefaultAsync(e => e.Id == encounterId);
        if (encounter == null) return NotFound();
        int userId = encounter.UserId;
        var user = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId);
        if (user == null) return NotFound();
        var profile = await db.PatientProfiles.AsNoTracking().FirstOrDefaultAsync(p => p.UserId == userId);
        var today = DateOnly.FromDateTime(DateTimeHelper.GetCentralTime());

        var visits = await db.ClinicalEncounters.AsNoTracking()
            .Where(e => e.UserId == userId).OrderBy(e => e.StartedAtUtc).ThenBy(e => e.Id)
            .Select(e => new { e.Id, e.StartedAtUtc, e.CompletedAtUtc, e.IntakeCompletedAtUtc, e.VisitType }).ToListAsync();
        bool hadEarlierVisit = visits.Any(v => v.Id != encounterId && v.StartedAtUtc < encounter.StartedAtUtc && (v.CompletedAtUtc != null || v.IntakeCompletedAtUtc != null));
        string visitType = encounter.VisitType ?? (hadEarlierVisit ? FollowUp : NewPatient);

        var zone = TimeZoneInfo.FindSystemTimeZoneById("America/Chicago");
        DateOnly ExamDay(DateTime utc) => DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(utc, zone));
        var rows = await db.ChartSections.AsNoTracking()
            .Where(s => s.UserId == userId).OrderByDescending(s => s.UpdatedAtUtc).ToListAsync();
        var examVisitIds = rows.Where(r => r.SectionCode is "3A" or "3B" or "3C" or "3D" or FitnessExamCode)
            .Select(r => r.EncounterId).ToHashSet();
        var previousExam = visits.LastOrDefault(v => v.StartedAtUtc < encounter.StartedAtUtc && examVisitIds.Contains(v.Id));
        var imagingVisits = rows.Where(s => s.SectionCode == "6B").Select(s => s.EncounterId).ToHashSet();
        var previousImaging = visits.LastOrDefault(v => v.StartedAtUtc < encounter.StartedAtUtc && imagingVisits.Contains(v.Id));
        var previousPlanVisit = visits.LastOrDefault(v => v.StartedAtUtc < encounter.StartedAtUtc && rows.Any(s => s.EncounterId == v.Id && s.SectionCode == "5"));
        var priorPlan = previousPlanVisit == null ? null : rows.First(s => s.EncounterId == previousPlanVisit.Id && s.SectionCode == "5");
        var sections = new Dictionary<string, object>();
        foreach (var group in rows.GroupBy(r => r.SectionCode))
        {
            var row = group.FirstOrDefault(r => r.EncounterId == encounterId);
            // Objective measurements and joint selections belong to the visit in which they were taken.
            if (row == null && group.Key is "3A" or "3B" or "3C" or "3D" or FitnessExamCode or "5" or "6" or "6B" or "6C" or "7A" or "7B" or "7C" or "7D" or "7E") continue;
            if (group.Key is "2" or "4" && row == null)
            {
                var previousVisit = visits.LastOrDefault(v => v.StartedAtUtc < encounter.StartedAtUtc && group.Any(s => s.EncounterId == v.Id));
                row = group.FirstOrDefault(s => s.EncounterId == previousVisit?.Id);
                if (row == null) continue;
            }
            if (group.Key == "5" && row != null)
            {
                sections["5"] = await TreatmentPlanDto(db, row);
                continue;
            }
            sections[group.Key] = SectionDto(row ?? group.First());
        }

        var documents = await db.PatientDocuments.AsNoTracking()
            .Where(d => d.UserId == userId).OrderByDescending(d => d.UploadedAt)
            .Select(d => new { d.Id, d.DocumentType, d.ContentType, d.UploadedAt }).ToListAsync();

        var consents = await db.ConsentRecords.AsNoTracking()
            .Where(c => c.UserId == userId).OrderByDescending(c => c.SignedAtUtc).ThenByDescending(c => c.Id)
            .Select(c => new { c.Id, c.FormName, c.FormVersion, c.SignedName, c.SignedAtUtc, c.AuthorizationJson,
                renewalRequested = db.PortalAuditEvents.Any(e => e.Action == ConsentRenewalsController.Requested && e.RecordId == c.Id)
            }).ToListAsync();

        var tableCopies = await db.QuestionnaireResponses.AsNoTracking()
            .Where(r => r.UserId == userId)
            .OrderByDescending(r => r.SubmittedAtUtc).ThenByDescending(r => r.Id)
            .Select(r => new { r.Kind, r.AnswersJson, r.SubmittedAtUtc }).ToListAsync();
        var formCopies = await db.PortalForms.AsNoTracking()
            .Where(f => f.UserId == userId && f.IsSubmitted && (f.Kind.ToLower() == "health" || f.Kind.ToLower() == "fitness"))
            .OrderByDescending(f => f.UpdatedAtUtc)
            .Select(f => new { f.Kind, f.AnswersJson, SubmittedAtUtc = f.SubmittedAtUtc ?? f.UpdatedAtUtc }).ToListAsync();
        object? Latest(string kind)
        {
            var table = tableCopies.FirstOrDefault(c => c.Kind.Equals(kind, StringComparison.OrdinalIgnoreCase));
            var form = formCopies.FirstOrDefault(c => c.Kind.Equals(kind, StringComparison.OrdinalIgnoreCase));
            if (table == null && form == null) return null;
            if (form != null && (table == null || form.SubmittedAtUtc > table.SubmittedAtUtc))
                return new { format = "catalog", answersJson = form.AnswersJson, submittedAtUtc = form.SubmittedAtUtc };
            return new { format = "table", answersJson = table!.AnswersJson, submittedAtUtc = table.SubmittedAtUtc };
        }

        var reports = await db.PortalReports.AsNoTracking()
            .Where(r => r.EncounterId == encounterId && r.Kind == FindingsReportKind)
            .OrderByDescending(r => r.CreatedAtUtc).Take(5).ToListAsync();

        return Ok(new
        {
            patient = new { userId, firstName = user.FirstName, lastName = user.LastName, dateOfBirth = profile?.DateOfBirth, age = Age(profile?.DateOfBirth, today), phone = profile?.Phone, gender = profile?.Gender },
            imagingContact = new { profile?.Address, profile?.City, profile?.State, profile?.Zip, profile?.HomePhone, profile?.WorkPhone, user.Email },
            imagingPolicies = await db.InsurancePolicies.AsNoTracking().Where(p => p.UserId == userId)
                .Select(p => new { p.Rank, p.Company, p.SubscriberId, p.GroupNumber, p.GuarantorFirstName, p.GuarantorLastName }).ToListAsync(),
            visit = new
            {
                encounterId,
                visitType,
                checkedInAtUtc = DateTime.SpecifyKind(encounter.StartedAtUtc, DateTimeKind.Utc),
                completedAtUtc = encounter.CompletedAtUtc,
                intakeCompletedAtUtc = encounter.IntakeCompletedAtUtc,
                examAge = Age(profile?.DateOfBirth, ExamDay(encounter.StartedAtUtc)),
                examDate = ExamDay(encounter.StartedAtUtc),
                visitNumber = visits.FindIndex(v => v.Id == encounterId) + 1,
                visitCount = visits.Count
            },
            sections,
            treatmentDraftDeleted = !sections.ContainsKey("5") && await db.PortalAuditEvents.AnyAsync(a =>
                a.PatientUserId == userId && a.RecordId == encounterId && a.Action == TreatmentPlanHistory.Deleted),
            previousTreatmentPlan = priorPlan == null ? null : new { encounterId = priorPlan.EncounterId, date = ExamDay(previousPlanVisit!.StartedAtUtc), data = await TreatmentPlanStore.Read(db, priorPlan) },
            documents,
            consents,
            questionnaires = new { health = Latest("health"), fitness = Latest("fitness") },
            previousImaging = previousImaging == null ? null : new { encounterId = previousImaging.Id, date = ExamDay(previousImaging.StartedAtUtc) },
            previousExam = previousExam == null ? null : new {
                encounterId = previousExam.Id, date = DateTime.SpecifyKind(previousExam.StartedAtUtc, DateTimeKind.Utc)
            },
            fitnessHistory = (from v in visits
                              join f in rows.Where(r => r.SectionCode == FitnessExamCode) on v.Id equals f.EncounterId
                              where v.StartedAtUtc <= encounter.StartedAtUtc
                              select new {
                                  encounterId = v.Id, examDate = DateTime.SpecifyKind(v.StartedAtUtc, DateTimeKind.Utc), data = ReadJson(f.DataJson),
                                  vitals = ReadJson(rows.FirstOrDefault(r => r.EncounterId == v.Id && r.SectionCode == "3A")?.DataJson),
                                  age = Age(profile?.DateOfBirth, ExamDay(v.StartedAtUtc))
                              }).ToList(),
            fitnessExamCount = rows.Count(r => r.SectionCode == FitnessExamCode),
            regionExams = await RegionExamStore.LoadAsync(db, userId, encounterId),
            reports = reports.Select(PortalService.ReportDto).ToList()
        });
    }

    /// <summary>Save one section of the chart for a visit (Save section / Save and go to next).</summary>
    [HttpPut("visits/{encounterId:int}/sections/{code}"), RequestSizeLimit(512 * 1024)]
    public async Task<IActionResult> SaveSection(int encounterId, string code, SaveChartSectionRequest request)
    {
        if (!SectionCodes.Contains(code)) return BadRequest(new { message = "Unknown chart section." });
        var encounter = await db.ClinicalEncounters.FirstOrDefaultAsync(e => e.Id == encounterId);
        if (encounter == null) return NotFound();
        if (request.Data.ValueKind != JsonValueKind.Object) return BadRequest(new { message = "Send the section as a JSON object." });
        if (code == "4" && request.Data.TryGetProperty("diagnoses", out var diagnoses) && diagnoses.ValueKind == JsonValueKind.Array)
        {
            if (diagnoses.GetArrayLength() > MaxDiagnoses)
                return BadRequest(new { message = "A visit can hold up to 12 diagnoses. Remove one to add another." });
            var codes = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach (var entry in diagnoses.EnumerateArray())
                if (entry.ValueKind == JsonValueKind.Object && entry.TryGetProperty("code", out var value) && value.ValueKind == JsonValueKind.String
                    && value.GetString()?.Trim() is { Length: > 0 } selected && !codes.Add(selected))
                    return BadRequest(new { message = "A diagnosis code appears more than once. Keep one entry for each code." });
        }
        var json = request.Data.GetRawText();
        if (json.Length > 400_000) return BadRequest(new { message = "This section is too large to save." });

        var row = await db.ChartSections.FirstOrDefaultAsync(s => s.EncounterId == encounterId && s.SectionCode == code);
        if (code == "5" && row == null && request.Version != null)
            return Conflict(new { message = "This treatment plan was deleted. Reload the visit before saving." });
        if (row != null && (request.Version != null || code is "4" or "5" or "6" or "6B" or "7A" or "7B" or "7C" or "7D" or "7E") && request.Version != Convert.ToBase64String(row.RowVersion))
            return Conflict(new { message = "This section changed in another window. Reload it before saving." });
        if (code == "6B")
        {
            try
            {
                var signer = await db.Users.AsNoTracking().Where(u => u.Id == Actor).Select(u => u.FirstName + " " + u.LastName).SingleAsync();
                json = DoctorImagingController.PrepareSave(row?.DataJson, json, "Dr. " + signer, Actor);
            }
            catch (ArgumentException error) { return BadRequest(new { message = error.Message }); }
        }
        if (code == "1")
        {
            var user = await db.Users.AsNoTracking().FirstAsync(u => u.Id == encounter.UserId);
            var profile = await db.PatientProfiles.AsNoTracking().FirstOrDefaultAsync(p => p.UserId == encounter.UserId);
            try
            {
                json = MedicalRecordsRelease.PrepareHistory(json, row?.DataJson,
                    new MedicalRecordsRelease.Patient(user.FirstName + " " + user.LastName,
                        profile?.DateOfBirth.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture) ?? "", profile?.Phone ?? ""), Actor);
            }
            catch (ArgumentException error) { return BadRequest(new { message = error.Message }); }
        }
        if (row == null)
        {
            row = new ChartSection { UserId = encounter.UserId, EncounterId = encounterId, SectionCode = code };
            db.ChartSections.Add(row);
        }
        if (code == "5")
        {
            var plan = JsonNode.Parse(json)!.AsObject();
            if (row.Id != 0)
            {
                var previous = await TreatmentPlanStore.Read(db, row);
                if (TreatmentPlanStore.Value(previous, "format") == TreatmentPlanStore.Format && TreatmentPlanStore.SameContent(previous, plan))
                    return Ok(await TreatmentPlanDto(db, row, previous));
                await TreatmentPlanHistory.PreservePriorSave(db, row, previous["releasedReportId"] != null);
            }
            var visitNumber = plan["course"] == null ? 0 : await db.ClinicalEncounters.CountAsync(e => e.UserId == encounter.UserId &&
                (e.StartedAtUtc < encounter.StartedAtUtc || e.StartedAtUtc == encounter.StartedAtUtc && e.Id <= encounter.Id));
            try { await TreatmentPlanStore.Prepare(db, row, plan, visitNumber); }
            catch (ArgumentException error) { return BadRequest(new { message = error.Message }); }
        }
        else row.DataJson = json;
        row.UpdatedAtUtc = DateTime.UtcNow;
        row.UpdatedById = Actor;
        if (code == "5") db.PortalAuditEvents.Add(TreatmentPlanHistory.SaveEvent(row, request.Autosave));
        db.PortalAuditEvents.Add(new PortalAuditEvent
        {
            ActorUserId = Actor,
            PatientUserId = encounter.UserId,
            Action = encounter.CompletedAtUtc != null ? "chart-section-corrected" : "chart-section-saved"
        });
        try { await db.SaveChangesAsync(); }
        catch (DbUpdateException) { return Conflict(new { message = "This section changed in another window. Reload it before saving." }); }
        return Ok(code == "5" ? await TreatmentPlanDto(db, row) : SectionDto(row));
    }

    /// <summary>
    /// "Save and finish visit" on the last new-patient section: the new-patient steps are done,
    /// the patient moves to the Follow-up list and the next visit opens on the SOAP note.
    /// </summary>
    [HttpPost("visits/{encounterId:int}/complete-intake")]
    public async Task<IActionResult> CompleteIntake(int encounterId)
    {
        var encounter = await db.ClinicalEncounters.Include(e => e.Appointment).FirstOrDefaultAsync(e => e.Id == encounterId);
        if (encounter == null) return NotFound();
        var now = DateTime.UtcNow;
        encounter.IntakeCompletedAtUtc ??= now;
        encounter.CompletedAtUtc ??= now;
        encounter.VisitType ??= NewPatient;
        if (encounter.Appointment != null) encounter.Appointment.Status = AppointmentStatus.Completed;
        db.PortalAuditEvents.Add(new PortalAuditEvent { ActorUserId = Actor, PatientUserId = encounter.UserId, Action = "intake-completed", RecordId = encounter.Id });
        await db.SaveChangesAsync();
        return Ok(VisitDto(encounter, false));
    }

    /// <summary>
    /// Report of findings: the doctor ticks the parts, the screen sends the text of those parts,
    /// and it is stored like every other report so the existing viewer, PDF and "send to patient" work.
    /// </summary>
    [HttpPost("visits/{encounterId:int}/report-of-findings"), RequestSizeLimit(512 * 1024)]
    public async Task<IActionResult> GenerateFindingsReport(int encounterId, GenerateFindingsReportRequest request)
    {
        var encounter = await db.ClinicalEncounters.AsNoTracking().FirstOrDefaultAsync(e => e.Id == encounterId);
        if (encounter == null) return NotFound();
        var user = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == encounter.UserId);
        if (user == null) return NotFound();
        if (request.Sections.Count == 0) return BadRequest(new { message = "Tick at least one part to generate the report." });
        if (request.Sections.Count > 60) return BadRequest(new { message = "The report has too many parts." });

        var sections = request.Sections
            .Select(s => FindingsAcknowledgement.ForNewReport(new(Clip(s.Heading, 200), s.Lines.Take(300).Select(line => Clip(line, 2000)).ToList())))
            .ToList();
        var dateLabel = DateTimeHelper.GetCentralTime().ToString("MMM d, yyyy h:mm tt", CultureInfo.InvariantCulture);
        var document = new LetterReport("Report of findings", user.FirstName + " " + user.LastName, dateLabel, sections);
        var report = new PortalReport
        {
            UserId = encounter.UserId,
            EncounterId = encounterId,
            Kind = FindingsReportKind,
            Title = document.Title,
            CreatedById = Actor,
            DocumentJson = JsonSerializer.Serialize(document)
        };
        db.PortalReports.Add(report);
        db.PortalAuditEvents.Add(new PortalAuditEvent { ActorUserId = Actor, PatientUserId = encounter.UserId, Action = "report-generated" });
        await db.SaveChangesAsync();
        return Ok(PortalService.ReportDto(report));
    }

    // ───────────────────────── SOAP note: item 8 ─────────────────────────

    /// <summary>The SOAP note of this visit (one per visit) and the signed notes of earlier visits.</summary>
    [HttpGet("visits/{encounterId:int}/soap")]
    public async Task<IActionResult> Soap(int encounterId)
    {
        var encounter = await db.ClinicalEncounters.AsNoTracking().FirstOrDefaultAsync(e => e.Id == encounterId);
        if (encounter == null) return NotFound();
        int userId = encounter.UserId;
        var mine = await db.ClinicalNotes.AsNoTracking().SingleOrDefaultAsync(n => n.EncounterId == encounterId);
        var prior = await db.ClinicalNotes.AsNoTracking().Include(n => n.Encounter)
            .Where(n => n.UserId == userId && n.SignedAtUtc != null &&
                (n.Encounter!.StartedAtUtc < encounter.StartedAtUtc || n.Encounter.StartedAtUtc == encounter.StartedAtUtc && n.EncounterId < encounterId))
            .OrderByDescending(n => n.Encounter!.StartedAtUtc).ThenByDescending(n => n.EncounterId).Take(100).ToListAsync();
        var notes = mine == null ? prior : prior.Append(mine);
        var signerIds = notes.SelectMany(n => new[] { n.SignedById, n.ResignedById })
            .Where(id => id.HasValue).Select(id => id!.Value).Distinct().ToList();
        var signers = await db.Users.AsNoTracking()
            .Where(u => signerIds.Contains(u.Id)).Select(u => new { u.Id, u.FirstName, u.LastName }).ToListAsync();

        object Dto(ClinicalNote n, bool editing)
        {
            var signer = n.SignedById.HasValue ? signers.FirstOrDefault(s => s.Id == n.SignedById.Value) : null;
            var content = SoapVisitNote.Read(n, editing);
            var resigner = signers.FirstOrDefault(s => s.Id == n.ResignedById);
            return new
            {
                id = n.Id,
                encounterId = n.EncounterId,
                visitStartedAtUtc = DateTime.SpecifyKind(n.Encounter?.StartedAtUtc ?? encounter.StartedAtUtc, DateTimeKind.Utc),
                content.Subjective, content.Objective, content.Assessment, content.Plan, content.Extras,
                resignedBy = resigner == null ? null : resigner.FirstName + " " + resigner.LastName,
                signedAtUtc = n.SignedAtUtc,
                signedBy = signer == null ? null : signer.FirstName + " " + signer.LastName,
                resignedAtUtc = n.ResignedAtUtc,
                isReopened = editing && n.IsReopened,
                updatedAtUtc = n.UpdatedAtUtc,
                version = Convert.ToBase64String(n.RowVersion)
            };
        }

        var patientStatement = await PatientVisitStatement.ReadAsync(db, userId, encounterId);
        return Ok(new { note = mine == null ? null : Dto(mine, true), previous = prior.Select(n => Dto(n, false)).ToList(), patientStatement });
    }

    /// <summary>
    /// Save draft, or sign. A signed note cannot be changed here unless it was opened again with "Edit SOAP note".
    /// Signing again after an edit keeps the first signature time and records when it was re-signed.
    /// </summary>
    [HttpPut("visits/{encounterId:int}/soap"), RequestSizeLimit(2 * 1024 * 1024)]
    public async Task<IActionResult> SaveSoap(int encounterId, SaveSoapNoteRequest request)
    {
        var encounter = await db.ClinicalEncounters.Include(e => e.Appointment).FirstOrDefaultAsync(e => e.Id == encounterId);
        if (encounter == null) return NotFound();
        var note = await db.ClinicalNotes.FirstOrDefaultAsync(n => n.EncounterId == encounterId);
        if (note != null && note.SignedAtUtc != null && !note.IsReopened)
            return Conflict(new { message = "This note is signed. Use Edit SOAP note to change it." });
        if (request.Version != (note == null ? null : Convert.ToBase64String(note.RowVersion)))
            return Conflict(new { message = "This note changed in another window. Reload before saving." });
        if (request.Sign && (string.IsNullOrWhiteSpace(request.Assessment) || string.IsNullOrWhiteSpace(request.Plan)))
            return BadRequest(new { message = "Assessment and Plan are required before signing." });
        var changedStatement = SoapVisitNote.ChangedPatientStatement(note, request.Extras);
        await using var statementRead = changedStatement == null ? null :
            await db.Database.BeginTransactionAsync(IsolationLevel.RepeatableRead);
        if (changedStatement != null &&
            changedStatement != await PatientVisitStatement.ReadAsync(db, encounter.UserId, encounterId))
            return Conflict(new { message = "The patient's portal update has changed. Refresh the patient update before saving." });
        if (note == null)
        {
            note = new ClinicalNote { UserId = encounter.UserId, EncounterId = encounterId };
            db.ClinicalNotes.Add(note);
        }
        var now = DateTime.UtcNow;
        bool resigning = note.SignedAtUtc != null;
        var invalid = SoapVisitNote.Apply(note, request);
        if (invalid != null) return BadRequest(new { message = invalid });
        note.UpdatedAtUtc = now;
        note.UpdatedById = Actor;
        if (request.Sign)
        {
            if (resigning) { note.ResignedAtUtc = now; note.ResignedById = Actor; }
            else { note.SignedAtUtc = now; note.SignedById = Actor; }
            note.IsReopened = false;
            encounter.CompletedAtUtc ??= now;
            encounter.VisitType ??= FollowUp;
            if (encounter.Appointment != null) encounter.Appointment.Status = AppointmentStatus.Completed;
        }
        db.PortalAuditEvents.Add(new PortalAuditEvent
        {
            ActorUserId = Actor,
            PatientUserId = encounter.UserId,
            Action = !request.Sign ? "note-saved" : resigning ? "note-resigned" : "note-signed",
            RecordId = note.Id
        });
        try
        {
            await db.SaveChangesAsync();
            if (statementRead != null) await statementRead.CommitAsync();
        }
        catch (DbUpdateConcurrencyException) { return Conflict(new { message = "This note changed in another window. Reload before saving." }); }
        catch (Exception ex) when (ex.GetBaseException() is SqlException { Number: 1205 })
        { return Conflict(new { message = "This visit was being updated. Refresh the patient update and save again." }); }
        catch (DbUpdateException ex) when (ex.GetBaseException() is SqlException { Number: 2601 or 2627 })
        { return Conflict(new { message = "A note was created in another window. Reload before saving." }); }
        return Ok(new { id = note.Id, signedAtUtc = note.SignedAtUtc, resignedAtUtc = note.ResignedAtUtc, isReopened = note.IsReopened, updatedAtUtc = note.UpdatedAtUtc, version = Convert.ToBase64String(note.RowVersion) });
    }

    /// <summary>"Edit SOAP note": open a signed note again so it can be corrected and signed again.</summary>
    [HttpPost("visits/{encounterId:int}/soap/reopen")]
    public Task<IActionResult> ReopenSoap(int encounterId, SoapVersion? input) => SetReopened(encounterId, true, input?.Version);

    /// <summary>Cancel on a note that was opened with "Edit SOAP note": lock it again without changes.</summary>
    [HttpPost("visits/{encounterId:int}/soap/cancel-edit")]
    public Task<IActionResult> CancelSoapEdit(int encounterId, SoapVersion? input) => SetReopened(encounterId, false, input?.Version);

    public sealed record SoapVersion(string? Version);

    private async Task<IActionResult> SetReopened(int encounterId, bool reopened, string? version)
    {
        var note = await db.ClinicalNotes.FirstOrDefaultAsync(n => n.EncounterId == encounterId);
        if (note == null) return NotFound();
        if (note.SignedAtUtc == null) return Conflict(new { message = "This note is not signed yet." });
        if (version != null && version != Convert.ToBase64String(note.RowVersion))
            return Conflict(new { message = "The note changed. Reopen the current version before editing." });
        if (!reopened) SoapVisitNote.DiscardCorrection(note);
        note.IsReopened = reopened;
        db.PortalAuditEvents.Add(new PortalAuditEvent { ActorUserId = Actor, PatientUserId = note.UserId, Action = reopened ? "note-reopened" : "note-edit-cancelled", RecordId = note.Id });
        try { await db.SaveChangesAsync(); }
        catch (DbUpdateConcurrencyException) { return Conflict(new { message = "This note changed in another window. Reload before saving." }); }
        return Ok(new { id = note.Id, isReopened = note.IsReopened, version = Convert.ToBase64String(note.RowVersion) });
    }


    [HttpPost("visits/{encounterId:int}/soap/report")]
    public async Task<IActionResult> SignedSoapReport(int encounterId, SoapVersion input, CancellationToken ct)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct);
        try
        {
            var note = await db.ClinicalNotes.AsNoTracking().Include(n => n.Encounter)
                .SingleOrDefaultAsync(n => n.EncounterId == encounterId, ct);
            if (note?.Encounter == null) return NotFound();
            if (note.SignedAtUtc == null) return Conflict(new { message = "Sign the SOAP note before creating its report." });
            if (input.Version != Convert.ToBase64String(note.RowVersion))
                return Conflict(new { message = "The note changed. Reopen it before preparing the report." });
            var signers = await db.Users.AsNoTracking().Where(u => u.Id == note.SignedById || u.Id == note.ResignedById)
                .ToDictionaryAsync(u => u.Id, u => u.FirstName + " " + u.LastName, ct);
            var doc = SoapVisitNote.Report(note, note.Encounter.StartedAtUtc,
                signers.GetValueOrDefault(note.SignedById ?? 0, "the doctor"), signers.GetValueOrDefault(note.ResignedById ?? 0, "the doctor"));
            var json = JsonSerializer.Serialize(doc);
            var report = await db.PortalReports.Where(r => r.EncounterId == encounterId && r.UserId == note.UserId && r.Kind == SoapVisitNote.ReportKind)
                .OrderByDescending(r => r.Id).FirstOrDefaultAsync(ct);
            if (report == null || (report.DocumentJson != json && JsonSerializer.Serialize(LetterPdf.Read(report)) != json))
            {
                report = new PortalReport { UserId = note.UserId, EncounterId = encounterId, Kind = SoapVisitNote.ReportKind, Title = doc.Title,
                    CreatedById = Actor, DocumentJson = json };
                db.PortalReports.Add(report);
                db.PortalAuditEvents.Add(new PortalAuditEvent { ActorUserId = Actor, PatientUserId = note.UserId, Action = "soap-report-generated", RecordId = note.Id });
                await db.SaveChangesAsync(ct);
            }
            await transaction.CommitAsync(ct);
            return Ok(PortalService.ReportDto(report));
        }
        catch (Exception ex) when (ex.GetBaseException() is SqlException { Number: 1205 })
        { return Conflict(new { message = "Another window is preparing the report. Please open it again." }); }
    }

    // Voice recorder: item 9
    // Note attachments use negative list IDs. Files already indexed by the recording migration appear only once.
    private IQueryable<ClinicalRecording> NoteRecordings(int userId) =>
        from note in db.ClinicalNotes.AsNoTracking()
        where note.UserId == userId && note.AudioFileName != null && !db.ClinicalRecordings.Any(r =>
            r.UserId == userId && r.EncounterId == note.EncounterId && r.StoredFileName == note.AudioFileName)
        let upload = db.PortalAuditEvents.Where(e => e.PatientUserId == userId && e.RecordId == note.Id && e.Action == "audio-saved")
            .OrderByDescending(e => e.Id).FirstOrDefault()
        select new ClinicalRecording
        {
            Id = -note.Id, EncounterId = note.EncounterId, UserId = userId, StoredFileName = note.AudioFileName!,
            ContentType = note.AudioContentType ?? "application/octet-stream", DurationSeconds = note.AudioSeconds,
            RecordedAtUtc = upload != null ? upload.AtUtc : note.UpdatedAtUtc,
            RecordedById = upload != null ? upload.ActorUserId : note.UpdatedById
        };

    /// <summary>All recordings of a patient, newest first. The screen splits them into "this visit" and "earlier visits".</summary>
    [HttpGet("patients/{userId:int}/recordings")]
    public async Task<IActionResult> Recordings(int userId)
    {
        if (!await portal.IsPatient(userId)) return NotFound();
        var rows = await db.ClinicalRecordings.AsNoTracking().Where(r => r.UserId == userId).ToListAsync();
        rows.AddRange(await NoteRecordings(userId).ToListAsync());
        var doctorIds = rows.Select(r => r.RecordedById).Distinct().ToList();
        var doctors = await db.Users.AsNoTracking()
            .Where(u => doctorIds.Contains(u.Id)).Select(u => new { u.Id, u.FirstName, u.LastName }).ToListAsync();
        var visits = await db.ClinicalEncounters.AsNoTracking()
            .Where(e => e.UserId == userId).OrderBy(e => e.StartedAtUtc)
            .Select(e => new { e.Id, e.StartedAtUtc, e.VisitType }).ToListAsync();
        return Ok(rows.OrderByDescending(r => r.RecordedAtUtc).ThenByDescending(r => r.Id).Select(r =>
        {
            var doctor = doctors.FirstOrDefault(d => d.Id == r.RecordedById);
            int visitIndex = visits.FindIndex(v => v.Id == r.EncounterId);
            return new
            {
                id = r.Id,
                encounterId = r.EncounterId,
                durationSeconds = r.DurationSeconds,
                recordedAtUtc = r.RecordedAtUtc,
                contentType = r.ContentType,
                recordedBy = doctor == null ? "" : doctor.FirstName + " " + doctor.LastName,
                visitNumber = visitIndex + 1,
                visitStartedAtUtc = visitIndex >= 0 ? visits[visitIndex].StartedAtUtc : (DateTime?)null,
                visitType = visitIndex >= 0 ? visits[visitIndex].VisitType : null
            };
        }).ToList());
    }

    /// <summary>"Stop and save": add one recording to the visit. A visit can have many. Consent must be ticked.</summary>
    [HttpPost("visits/{encounterId:int}/recordings"), Consumes("multipart/form-data"), RequestSizeLimit(160 * 1024 * 1024), RequestFormLimits(MultipartBodyLengthLimit = 160 * 1024 * 1024)]
    public async Task<IActionResult> SaveRecording(int encounterId, IFormFile audio, [FromForm] double seconds, [FromForm] string? recordingId, [FromForm] bool consent, CancellationToken cancel)
    {
        var encounter = await db.ClinicalEncounters.AsNoTracking().FirstOrDefaultAsync(e => e.Id == encounterId, cancel);
        if (encounter == null) return NotFound();
        if (!consent) return Conflict(new { message = "Tick the patient's recording permission first." });
        Guid retryId = default;
        if (recordingId != null && !Guid.TryParse(recordingId, out retryId)) return BadRequest(new { message = "Invalid recording identifier." });
        if (audio.Length is <= 12 or > 150 * 1024 * 1024 || !double.IsFinite(seconds) || seconds is <= 0 or > 10800)
            return BadRequest(new { message = "Check the audio length and file size (up to 150 MB, 3 hours)." });

        var header = new byte[12];
        await using (var stream = audio.OpenReadStream()) await stream.ReadExactlyAsync(header, cancel);
        (string Extension, string Type)? format =
            header[0] == 0x1a && header[1] == 0x45 && header[2] == 0xdf && header[3] == 0xa3 ? (".webm", "audio/webm")
            : System.Text.Encoding.ASCII.GetString(header, 0, 4) == "OggS" ? (".ogg", "audio/ogg")
            : System.Text.Encoding.ASCII.GetString(header, 0, 4) == "RIFF" && System.Text.Encoding.ASCII.GetString(header, 8, 4) == "WAVE" ? (".wav", "audio/wav")
            : System.Text.Encoding.ASCII.GetString(header, 4, 4) == "ftyp" ? (".mp4", "audio/mp4")
            : null;
        if (format == null) return BadRequest(new { message = "Unsupported audio container." });

        var fileName = (retryId == Guid.Empty ? Guid.NewGuid() : retryId).ToString("N") + format.Value.Extension;
        // A dropped upload response can be retried without duplicating the audio.
        var existing = await db.ClinicalRecordings.AsNoTracking().FirstOrDefaultAsync(r => r.StoredFileName == fileName, cancel);
        if (existing != null)
            return existing.EncounterId == encounterId
                ? Ok(new { id = existing.Id, encounterId = existing.EncounterId, durationSeconds = existing.DurationSeconds, recordedAtUtc = existing.RecordedAtUtc })
                : Conflict(new { message = "This recording is already saved with another visit." });

        Directory.CreateDirectory(Path.Combine(env.ContentRootPath, "App_Data", "recordings"));
        var path = AudioPath(fileName);
        bool ownsFile = false;
        var recording = new ClinicalRecording
        {
            UserId = encounter.UserId,
            EncounterId = encounterId,
            StoredFileName = fileName,
            ContentType = format.Value.Type,
            DurationSeconds = seconds,
            ConsentConfirmed = true,
            RecordedById = Actor,
            RecordedAtUtc = DateTime.UtcNow
        };
        try
        {
            await using (var target = new FileStream(path, FileMode.CreateNew)) { ownsFile = true; await audio.CopyToAsync(target, cancel); }
            db.ClinicalRecordings.Add(recording);
            db.PortalAuditEvents.Add(new PortalAuditEvent { ActorUserId = Actor, PatientUserId = encounter.UserId, Action = "audio-saved" });
            await db.SaveChangesAsync(cancel);
        }
        catch (IOException) when (!ownsFile) { return Conflict(new { message = "This recording upload is already in progress. Retry save shortly." }); }
        catch { if (ownsFile) try { System.IO.File.Delete(path); } catch { } throw; }
        return Ok(new { id = recording.Id, encounterId = recording.EncounterId, durationSeconds = recording.DurationSeconds, recordedAtUtc = recording.RecordedAtUtc });
    }

    /// <summary>Play or download one recording.</summary>
    [HttpGet("recordings/{id:int}/audio")]
    public async Task<IActionResult> RecordingAudio(int id)
    {
        var recording = id < 0
            ? await db.ClinicalNotes.AsNoTracking().Where(n => n.Id == -(long)id && n.AudioFileName != null)
                .Select(n => new { FileName = n.AudioFileName!, ContentType = n.AudioContentType ?? "application/octet-stream" }).FirstOrDefaultAsync()
            : await db.ClinicalRecordings.AsNoTracking().Where(r => r.Id == id)
                .Select(r => new { FileName = r.StoredFileName, r.ContentType }).FirstOrDefaultAsync();
        if (recording == null) return NotFound();
        var path = AudioPath(recording.FileName);
        if (!System.IO.File.Exists(path))
            return NotFound(new { message = "The audio file is not on this server. Restore App_Data/recordings from your backup." });
        Response.Headers["X-Content-Type-Options"] = "nosniff";
        return PhysicalFile(path, string.IsNullOrEmpty(recording.ContentType) ? "application/octet-stream" : recording.ContentType, enableRangeProcessing: true);
    }
}
