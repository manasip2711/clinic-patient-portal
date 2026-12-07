using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ChiroPortal_Backend.Data;
using ChiroPortal_Backend.Helpers;
using ChiroPortal_Backend.Models;
using ChiroPortal_Backend.Models.DTOs;
using ChiroPortal_Backend.Services;

namespace ChiroPortal_Backend.Controllers;

[ApiController, Authorize(Roles = "ADMIN"), Route("api/doctor"), ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public class DoctorPortalController(AppDbContext db, PortalService portal, PortalCatalog catalog, PortalReportBuilder reports, ILogger<DoctorPortalController> logger) : ControllerBase
{
    private int Actor => PortalService.ActorId(User);
    private static readonly TimeZoneInfo Central = TimeZoneInfo.FindSystemTimeZoneById("America/Chicago");
    private static DateTime Utc(DateTime central) => TimeZoneInfo.ConvertTimeToUtc(DateTime.SpecifyKind(central, DateTimeKind.Unspecified), Central);
    [HttpGet("dashboard")]
    public async Task<IActionResult> Dashboard()
    {
        var now = DateTimeHelper.GetCentralTime(); var today = now.Date; var week = today.AddDays(-((int)today.DayOfWeek + 6) % 7);
        async Task<object> Period(DateTime? from, DateTime? to)
        {
            DateTime? utcFrom = from.HasValue ? Utc(from.Value) : null, utcTo = to.HasValue ? Utc(to.Value) : null;
            var users = db.Users.Where(u => u.Role!.RoleName == "PATIENT" && u.IsAccessGranted);
            if (utcFrom.HasValue) users = users.Where(u => u.CreatedAt >= utcFrom && u.CreatedAt < utcTo);
            
            // Count appointments from both Appointment and AcuityAppointment tables
            var appts = db.Appointments.Where(a => a.Status != AppointmentStatus.Cancelled && a.Status != AppointmentStatus.NoShow);
            var acuityAppts = db.AcuityAppointments.Where(a => a.Status != "Cancelled");
            if (from.HasValue) 
            { 
                var f = DateOnly.FromDateTime(from.Value); 
                var t = DateOnly.FromDateTime(to!.Value); 
                appts = appts.Where(a => a.Date >= f && a.Date < t);
                acuityAppts = acuityAppts.Where(a => a.Date >= f && a.Date < t);
            }
            
            // Count check-ins from both tables
            var checkedIn = db.Appointments.Where(a => a.CheckedInAtUtc != null);
            var acuityCheckedIn = db.AcuityAppointments.Where(a => a.CheckedInAtUtc != null);
            if (from.HasValue) 
            { 
                var f = DateOnly.FromDateTime(from.Value);
                var t = DateOnly.FromDateTime(to!.Value);
                checkedIn = checkedIn.Where(a => a.CheckedInAtUtc.HasValue && DateOnly.FromDateTime(a.CheckedInAtUtc.Value) >= f && DateOnly.FromDateTime(a.CheckedInAtUtc.Value) < t);
                acuityCheckedIn = acuityCheckedIn.Where(a => a.CheckedInAtUtc.HasValue && DateOnly.FromDateTime(a.CheckedInAtUtc.Value) >= f && DateOnly.FromDateTime(a.CheckedInAtUtc.Value) < t);
            }
            
            int appointmentCount = await appts.CountAsync() + await acuityAppts.CountAsync();
            int returning = await appts.Where(a => (a.UserId ?? a.Patient!.UserId) != null && db.Appointments.Any(previous => (previous.UserId ?? previous.Patient!.UserId) == (a.UserId ?? a.Patient!.UserId) && previous.Status == AppointmentStatus.Completed && (previous.Date < a.Date || previous.Date == a.Date && previous.Time < a.Time))).Select(a => a.UserId ?? a.Patient!.UserId).Distinct().CountAsync();
            int checkedInCount = await checkedIn.CountAsync() + await acuityCheckedIn.CountAsync();
            return new { signups = await users.CountAsync(), returningPatients = returning, bookedAppointments = appointmentCount, checkIns = checkedInCount };
        }
        return Ok(new { now = now.ToString("yyyy-MM-ddTHH:mm:ss"), timeZone = "America/Chicago", today = await Period(today, today.AddDays(1)), week = await Period(week, week.AddDays(7)), total = await Period(null, null) });
    }
    [HttpGet("patients")]
    public async Task<IActionResult> Patients(string? q, int page = 1, int pageSize = 8)
    {
        page = Math.Max(1, page); pageSize = Math.Clamp(pageSize, 1, 25);
        var query =
            from user in db.Users.AsNoTracking()
            where user.Role!.RoleName == "PATIENT"
            join profile in db.PatientProfiles.AsNoTracking() on user.Id equals profile.UserId into profiles
            from profile in profiles.DefaultIfEmpty()
            select new { User = user, Profile = profile };
        if (!string.IsNullOrWhiteSpace(q))
        {
            var term = q.Trim();
            query = query.Where(x => x.User.FirstName.Contains(term) || x.User.LastName.Contains(term)
                || (x.User.FirstName + " " + x.User.LastName).Contains(term) || x.User.Id.ToString() == term);
        }
        var total = await query.CountAsync();
        logger.LogInformation("Doctor portal patient list matched {PatientCount} patients", total);
        var patients = await query.OrderBy(x => x.User.LastName).ThenBy(x => x.User.FirstName)
            .Skip((page - 1) * pageSize).Take(pageSize)
            .Select(x => new
            {
                userId = x.User.Id,
                firstName = x.User.FirstName,
                lastName = x.User.LastName,
                dateOfBirth = x.Profile == null ? (DateOnly?)null : x.Profile.DateOfBirth
            }).ToListAsync();
        var userIds = patients.Select(x => x.userId).ToArray();
        var today = DateOnly.FromDateTime(DateTimeHelper.GetCentralTime());
        var questionnaireForms = await db.PortalForms.AsNoTracking()
            .Where(f => userIds.Contains(f.UserId) && f.IsSubmitted && (f.Kind.ToLower() == "health" || f.Kind.ToLower() == "fitness"))
            .Select(f => new { f.UserId, f.Kind }).Distinct().ToListAsync();
        var questionnaireResponses = await db.QuestionnaireResponses.AsNoTracking()
            .Where(r => userIds.Contains(r.UserId) && (r.Kind.ToLower() == "health" || r.Kind.ToLower() == "fitness"))
            .Select(r => new { r.UserId, r.Kind }).Distinct().ToListAsync();
        var completedQuestionnaires = questionnaireForms.Concat(questionnaireResponses)
            .GroupBy(x => x.UserId)
            .ToDictionary(x => x.Key, x => x.Select(v => v.Kind.ToLowerInvariant()).ToHashSet());
        var appointments = await db.Appointments.AsNoTracking()
            .Where(a => a.UserId.HasValue && userIds.Contains(a.UserId.Value)
                || a.UserId == null && a.Patient!.UserId.HasValue && userIds.Contains(a.Patient.UserId.Value))
            .OrderByDescending(a => a.Date).ThenByDescending(a => a.Time).ThenByDescending(a => a.Id)
            .Select(a => new { userId = a.UserId ?? a.Patient!.UserId, a.Date })
            .ToListAsync();
        
        // Also include AcuityAppointments
        var acuityAppointments = await db.AcuityAppointments.AsNoTracking()
            .Where(a => userIds.Contains(a.UserId))
            .OrderByDescending(a => a.Date).ThenByDescending(a => a.Time).ThenByDescending(a => a.Id)
            .Select(a => new { userId = (int?)a.UserId, a.Date })
            .ToListAsync();
        
        var allAppointments = appointments.Concat(acuityAppointments)
            .OrderByDescending(a => a.Date).ThenByDescending(a => a.userId);
        
        var latestAppointmentDates = allAppointments.Where(a => a.userId.HasValue)
            .GroupBy(a => a.userId!.Value)
            .ToDictionary(g => g.Key, g => g.First().Date);
        
        return Ok(new
        {
            total,
            page,
            pageSize,
            items = patients.Select(patient =>
            {
                bool hasQuestionnaires = completedQuestionnaires.TryGetValue(patient.userId, out var kinds);
                var dob = patient.dateOfBirth;
                int? age = dob.HasValue && dob.Value.Year >= 1900 && dob.Value <= today
                    ? today.Year - dob.Value.Year - (dob.Value.AddYears(today.Year - dob.Value.Year) > today ? 1 : 0)
                    : null;
                return new
                {
                    patient.userId,
                    patient.firstName,
                    patient.lastName,
                    age,
                    related = latestAppointmentDates.TryGetValue(patient.userId, out var appointmentDate) ? (DateOnly?)appointmentDate : null,
                    healthSubmitted = hasQuestionnaires && kinds!.Contains("health"),
                    fitnessSubmitted = hasQuestionnaires && kinds!.Contains("fitness")
                };
            }).ToList()
        });
    }
    [HttpGet("schedule")]
    public async Task<IActionResult> Schedule(DateOnly? date, int page = 1, int noShowPage = 1, int pageSize = 6, string? q = null)
    {
        page = Math.Max(1, page); noShowPage = Math.Max(1, noShowPage); pageSize = Math.Clamp(pageSize, 1, 25);
        var local = DateTimeHelper.GetCentralTime(); var day = date ?? DateOnly.FromDateTime(local);
        var hours = await db.ClinicHours.AsNoTracking().FirstOrDefaultAsync(h => h.Day == day.DayOfWeek);
        var fromUtc = Utc(day.ToDateTime(TimeOnly.MinValue)); var toUtc = Utc(day.AddDays(1).ToDateTime(TimeOnly.MinValue));
        var open = hours?.OpenTime; var close = hours?.CloseTime;
        var scheduled = db.Appointments.AsNoTracking().Include(a => a.Patient).Where(a => a.Status != AppointmentStatus.Cancelled && a.Status != AppointmentStatus.NoShow && (a.Date == day && open != null && close != null && a.Time >= open && a.Time < close || a.CheckedInAtUtc >= fromUtc && a.CheckedInAtUtc < toUtc));
        
        // Include AcuityAppointments that are not cancelled and fall within the day's hours
        var acuityScheduled = db.AcuityAppointments.AsNoTracking().Include(a => a.User).Where(a => a.Status != "Cancelled" && a.Date == day && open != null && close != null && a.Time >= open && a.Time < close);
        
        var since = DateTime.UtcNow.AddDays(-7);
        var noShows = db.Appointments.AsNoTracking().Include(a => a.Patient).Where(a => a.Status == AppointmentStatus.NoShow && a.NoShowAtUtc >= since);
        if (!string.IsNullOrWhiteSpace(q))
        {
            var term = q.Trim();
            scheduled = scheduled.Where(a => a.Patient!.FullName.Contains(term)
                || a.User != null && (a.User.FirstName + " " + a.User.LastName).Contains(term)
                || a.Patient.User != null && (a.Patient.User.FirstName + " " + a.Patient.User.LastName).Contains(term));
            acuityScheduled = acuityScheduled.Where(a => a.User != null && (a.User.FirstName + " " + a.User.LastName).Contains(term));
            noShows = noShows.Where(a => a.Patient!.FullName.Contains(term)
                || a.User != null && (a.User.FirstName + " " + a.User.LastName).Contains(term)
                || a.Patient.User != null && (a.Patient.User.FirstName + " " + a.Patient.User.LastName).Contains(term));
        }
        
        async Task<List<object>> Rows(IQueryable<Appointment> query, int atPage)
        {
            var list = await query.OrderBy(a => a.Date).ThenBy(a => a.Time).ThenBy(a => a.Id)
                .Skip((atPage - 1) * pageSize).Take(pageSize)
                .Select(a => new
                {
                    a.Id, a.PatientId, userId = a.UserId ?? a.Patient!.UserId, a.Patient!.FullName,
                    accountFirstName = a.User != null ? a.User.FirstName : a.Patient.User != null ? a.Patient.User.FirstName : null,
                    accountLastName = a.User != null ? a.User.LastName : a.Patient.User != null ? a.Patient.User.LastName : null,
                    related = a.Service != null ? a.Service.Title : null,
                    a.Date, a.Time, a.Status, a.VisitType, a.CheckedInAtUtc, a.NoShowAtUtc
                }).ToListAsync();
            var userIds = list.Where(x => x.userId.HasValue).Select(x => x.userId!.Value).Distinct().ToArray();
            var appointmentIds = list.Select(x => x.Id).ToArray();
            var profiles = await db.PatientProfiles.AsNoTracking()
                .Where(p => userIds.Contains(p.UserId) && p.User!.Role!.RoleName == "PATIENT")
                .ToDictionaryAsync(p => p.UserId, p => p.DateOfBirth);
            var submitted = await db.PortalForms.AsNoTracking()
                .Where(f => userIds.Contains(f.UserId) && f.IsSubmitted && (f.Kind.ToLower() == "health" || f.Kind.ToLower() == "fitness"))
                .Select(f => new { f.UserId, f.Kind }).Distinct().ToListAsync();
            var tableCopies = await db.QuestionnaireResponses.AsNoTracking()
                .Where(f => userIds.Contains(f.UserId)).Select(f => new { f.UserId, f.Kind }).Distinct().ToListAsync();
            var completed = submitted.Concat(tableCopies).GroupBy(f => f.UserId)
                .ToDictionary(g => g.Key, g => g.Select(f => f.Kind.ToLowerInvariant()).ToHashSet());
            var encounters = await db.ClinicalEncounters.AsNoTracking()
                .Where(e => e.AppointmentId.HasValue && appointmentIds.Contains(e.AppointmentId.Value))
                .ToDictionaryAsync(e => e.AppointmentId!.Value, e => e.Id);
            var today = DateOnly.FromDateTime(local);
            return list.Select(x =>
            {
                var linked = x.userId.HasValue && profiles.ContainsKey(x.userId.Value);
                var kinds = x.userId.HasValue && completed.TryGetValue(x.userId.Value, out var saved) ? saved : [];
                bool health = kinds.Contains("health"), fitness = kinds.Contains("fitness");
                int? age = null;
                if (linked)
                {
                    var dob = profiles[x.userId!.Value];
                    if (dob.Year >= 1900 && dob <= today)
                    {
                        var years = today.Year - dob.Year;
                        if (dob.AddYears(years) > today) years--;
                        age = years;
                    }
                }
                bool canCheckIn = linked && health && fitness
                    && x.Status is not (AppointmentStatus.Cancelled or AppointmentStatus.Completed or AppointmentStatus.CheckedIn);
                return (object)new
                {
                    x.Id, x.PatientId, x.userId,
                    firstName = x.accountFirstName ?? x.FullName.Split(' ', 2)[0],
                    lastName = x.accountLastName ?? (x.FullName.Contains(' ') ? x.FullName.Split(' ', 2)[1] : ""),
                    x.Date, x.Time, x.Status, x.VisitType, x.CheckedInAtUtc, x.NoShowAtUtc,
                    age, x.related, healthSubmitted = health, fitnessSubmitted = fitness,
                    questionnairesComplete = health && fitness, canCheckIn,
                    canMarkNoShow = x.Date == today && x.Status is not (AppointmentStatus.CheckedIn or AppointmentStatus.Completed or AppointmentStatus.Cancelled or AppointmentStatus.NoShow),
                    encounterId = encounters.TryGetValue(x.Id, out var encounterId) ? (int?)encounterId : null,
                    checkInBlockedReason = !linked ? "Patient account not linked"
                        : !health && !fitness ? "Health and Fitness questionnaires pending"
                        : !health ? "Health questionnaire pending"
                        : !fitness ? "Fitness questionnaire pending"
                        : null
                };
            }).ToList();
        }
        
        // Get Acuity appointments
        var acuityList = await acuityScheduled.OrderBy(a => a.Date).ThenBy(a => a.Time).ThenBy(a => a.Id)
            .Skip((page - 1) * pageSize).Take(pageSize)
            .Select(a => new
            {
                a.Id, a.UserId, a.User!.FirstName, a.User.LastName, a.AppointmentType,
                a.Date, a.Time
            }).ToListAsync();
        
        var acuityUserIds = acuityList.Select(x => x.UserId).Distinct().ToArray();
        var acuityProfiles = await db.PatientProfiles.AsNoTracking()
            .Where(p => acuityUserIds.Contains(p.UserId) && p.User!.Role!.RoleName == "PATIENT")
            .ToDictionaryAsync(p => p.UserId, p => p.DateOfBirth);
        
        // Get questionnaire status for Acuity appointments
        var acuitySubmitted = await db.PortalForms.AsNoTracking()
            .Where(f => acuityUserIds.Contains(f.UserId) && f.IsSubmitted && (f.Kind.ToLower() == "health" || f.Kind.ToLower() == "fitness"))
            .Select(f => new { f.UserId, f.Kind }).Distinct().ToListAsync();
        var acuityTableCopies = await db.QuestionnaireResponses.AsNoTracking()
            .Where(q => acuityUserIds.Contains(q.UserId))
            .Select(q => new { q.UserId, q.Kind }).Distinct().ToListAsync();
        var acuityCompleted = acuitySubmitted.Concat(acuityTableCopies)
            .GroupBy(x => x.UserId)
            .ToDictionary(g => g.Key, g => g.Select(x => x.Kind.ToLowerInvariant()).ToHashSet());
        
        var acuityRows = acuityList.Select(x =>
        {
            var linked = acuityProfiles.ContainsKey(x.UserId);
            int? age = null;
            if (linked)
            {
                var dob = acuityProfiles[x.UserId];
                if (dob.Year >= 1900 && dob <= day)
                {
                    var years = day.Year - dob.Year;
                    if (dob.AddYears(years) > day) years--;
                    age = years;
                }
            }
            var kinds = acuityCompleted.TryGetValue(x.UserId, out var saved) ? saved : [];
            bool health = kinds.Contains("health"), fitness = kinds.Contains("fitness");
            return (object)new
            {
                x.Id, PatientId = (int?)null, userId = (int?)x.UserId,
                firstName = x.FirstName,
                lastName = x.LastName,
                x.Date, x.Time, Status = AppointmentStatus.Requested, VisitType = VisitType.NewPatient, CheckedInAtUtc = (DateTime?)null, NoShowAtUtc = (DateTime?)null,
                age, related = x.AppointmentType, healthSubmitted = health, fitnessSubmitted = fitness,
                questionnairesComplete = health && fitness, canCheckIn = false,
                canMarkNoShow = false, encounterId = (int?)null,
                checkInBlockedReason = "Acuity booking (not yet checked in)"
            };
        }).ToList();
        
        int acuityTotal = await acuityScheduled.CountAsync();
        
        return Ok(new { date = day, now = local.ToString("yyyy-MM-ddTHH:mm:ss"), hours = new { open = hours?.OpenTime, close = hours?.CloseTime }, pageSize, page, noShowPage, total = await scheduled.CountAsync() + acuityTotal, noShowTotal = await noShows.CountAsync(), items = (await Rows(scheduled, page)).Concat(acuityRows).ToList(), noShows = await Rows(noShows, noShowPage) });
    }
    [HttpPost("appointments/{id:int}/{actionName}")]
    public async Task<IActionResult> Attendance(int id, string actionName)
    {
        var a = await db.Appointments.Include(x => x.Patient).FirstOrDefaultAsync(x => x.Id == id);
        if (a == null) return NotFound();
        var today = DateOnly.FromDateTime(DateTimeHelper.GetCentralTime());
        var patientUserId = a.UserId ?? a.Patient?.UserId;
        ClinicalEncounter? visit = null;
        if (a.Status is AppointmentStatus.Cancelled or AppointmentStatus.Completed) return Conflict(new { message = "This visit is closed." });
        if (actionName == "check-in")
        {
            if (patientUserId == null || !await portal.IsPatient(patientUserId.Value)) return Conflict(new { message = "This legacy booking is not linked to a patient account. Complete the reviewed account mapping before opening a clinical encounter." });
            var eligibility = await portal.Eligibility(patientUserId.Value);
            if (!eligibility.Health || !eligibility.Fitness)
                return Conflict(new { message = "Both Health and Fitness questionnaires must be submitted before check-in." });
            a.Status = AppointmentStatus.CheckedIn; a.CheckedInAtUtc ??= DateTime.UtcNow;
            visit = await db.ClinicalEncounters.FirstOrDefaultAsync(e => e.AppointmentId == id);
            if (visit == null)
            {
                visit = new ClinicalEncounter { UserId = patientUserId.Value, AppointmentId = id, CreatedById = Actor };
                db.ClinicalEncounters.Add(visit);
            }
        }
        else if (actionName == "no-show")
        {
            if (a.Date != today || a.Status == AppointmentStatus.CheckedIn) return Conflict(new { message = "Only today's unstarted appointments can be marked no-show." });
            a.Status = AppointmentStatus.NoShow; a.NoShowAtUtc ??= DateTime.UtcNow;
        }
        else return BadRequest(new { message = "Unknown attendance action." });
        db.PortalAuditEvents.Add(new PortalAuditEvent { ActorUserId = Actor, PatientUserId = patientUserId ?? 0, Action = actionName, RecordId = id });
        await db.SaveChangesAsync(); return Ok(new { a.Id, a.Status, UserId = patientUserId, EncounterId = visit?.Id });
    }
    [HttpGet("patients/{userId:int}")]
    public async Task<IActionResult> Patient(int userId)
    {
        if (!await portal.IsPatient(userId)) return NotFound();
        return Ok(await portal.Snapshot(userId, true));
    }
    [HttpPost("patients/{userId:int}/encounters")]
    public async Task<IActionResult> Encounter(int userId, EncounterRequest request)
    {
        if (!await portal.IsPatient(userId)) return NotFound();
        if (request.AppointmentId != null && !await db.Appointments.AnyAsync(a => a.Id == request.AppointmentId && (a.UserId == userId || a.UserId == null && a.Patient!.UserId == userId) && a.Status == AppointmentStatus.CheckedIn)) return BadRequest(new { message = "Check in the matching appointment first." });
        var existing = await db.ClinicalEncounters.FirstOrDefaultAsync(e => e.UserId == userId && e.CompletedAtUtc == null && e.AppointmentId == request.AppointmentId);
        if (existing != null) return Ok(new { existing.Id, existing.StartedAtUtc });
        var eligibility = await portal.Eligibility(userId);
        if (!eligibility.Health || !eligibility.Fitness)
            return Conflict(new { message = "Both Health and Fitness questionnaires must be submitted before check-in." });
        var encounter = new ClinicalEncounter { UserId = userId, AppointmentId = request.AppointmentId, CreatedById = Actor };
        db.ClinicalEncounters.Add(encounter); await db.SaveChangesAsync(); return Ok(new { encounter.Id, encounter.StartedAtUtc });
    }
    [HttpPut("patients/{userId:int}/forms/{kind}"), RequestSizeLimit(128 * 1024)]
    public async Task<IActionResult> Form(int userId, string kind, SavePortalFormRequest request)
    {
        if (!await portal.IsPatient(userId)) return NotFound();
        if (catalog.Find(kind) is not { } definition || definition.GetProperty("audience").GetString() != "doctor" || request.EncounterId == null) return BadRequest(new { message = "Select an encounter and a clinical form." });
        var (data, error) = await portal.SaveForm(userId, kind, request, Actor);
        return error == null ? Ok(data) : Conflict(new { message = error });
    }
    [HttpPost("patients/{userId:int}/reports")]
    public async Task<IActionResult> Generate(int userId, GenerateReportRequest request)
    {
        if (!PortalReportBuilder.Titles.ContainsKey(request.Kind)) return BadRequest(new { message = "Unknown report." });
        if (!await portal.IsPatient(userId)) return NotFound();
        if (request.Kind is not ("health" or "fitness" or "aggregate-rehab" or "aggregate-fitness") && request.EncounterId == null) return BadRequest(new { message = "Select the encounter for this report." });
        if (request.EncounterId != null && !await db.ClinicalEncounters.AnyAsync(e => e.Id == request.EncounterId && e.UserId == userId)) return NotFound();
        var u = await db.Users.AsNoTracking().FirstAsync(u => u.Id == userId); var p = await db.PatientProfiles.AsNoTracking().FirstAsync(p => p.UserId == userId);
        var forms = await db.PortalForms.AsNoTracking().Where(f => f.UserId == userId && f.IsSubmitted).ToListAsync();
        var questionnaireResponses = await db.QuestionnaireResponses.AsNoTracking().Where(q => q.UserId == userId).ToListAsync();
        LetterReport doc;
        try { doc = reports.Build(request.Kind, u, p, forms, request.EncounterId, questionnaireResponses); }
        catch (InvalidOperationException e) { return Conflict(new { message = e.Message }); }
        var r = new PortalReport { UserId = userId, Kind = request.Kind, Title = doc.Title, EncounterId = request.EncounterId, CreatedById = Actor, DocumentJson = JsonSerializer.Serialize(doc) };
        db.PortalReports.Add(r); db.PortalAuditEvents.Add(new PortalAuditEvent { ActorUserId = Actor, PatientUserId = userId, Action = "report-generated" });
        await db.SaveChangesAsync(); return Ok(PortalService.ReportDto(r));
    }
    [HttpPost("reports/{id:int}/release")]
    public async Task<IActionResult> Release(int id, ReleaseReportRequest request)
    {
        var r = await db.PortalReports.FindAsync(id); if (r == null) return NotFound();
        if (r.ReleasedAtUtc != null) return Ok(PortalService.ReportDto(r));
        if (!request.Reviewed || request.Version != Convert.ToBase64String(r.RowVersion)) return Conflict(new { message = "Review the current report before sharing it." });
        r.ReleasedAtUtc = DateTime.UtcNow; r.ReleasedById = Actor;
        db.PortalAuditEvents.Add(new PortalAuditEvent { ActorUserId = Actor, PatientUserId = r.UserId, Action = "report-released", RecordId = r.Id });
        try { await db.SaveChangesAsync(); } catch (DbUpdateConcurrencyException) { return Conflict(new { message = "The report changed. Reload it and review the current version." }); }
        return Ok(PortalService.ReportDto(r));
    }
    [HttpGet("patients/{userId:int}/notes/{encounterId:int}")]
    public async Task<IActionResult> Note(int userId, int encounterId)
    {
        if (!await db.ClinicalEncounters.AnyAsync(e => e.Id == encounterId && e.UserId == userId)) return NotFound();
        var n = await db.ClinicalNotes.AsNoTracking().FirstOrDefaultAsync(n => n.EncounterId == encounterId && n.UserId == userId);
        return Ok(n == null ? null : NoteDto(n));
    }
    [HttpPut("patients/{userId:int}/notes"), RequestSizeLimit(2 * 1024 * 1024)]
    public async Task<IActionResult> SaveNote(int userId, SaveClinicalNoteRequest request)
    {
        var encounter = await db.ClinicalEncounters.Include(e => e.Appointment).FirstOrDefaultAsync(e => e.Id == request.EncounterId && e.UserId == userId);
        if (encounter == null) return NotFound();
        var n = await db.ClinicalNotes.FirstOrDefaultAsync(n => n.EncounterId == request.EncounterId);
        if (encounter.CompletedAtUtc != null || n?.SignedAtUtc != null) return Conflict(new { message = "This signed encounter is read-only." });
        if (n != null && request.Version != Convert.ToBase64String(n.RowVersion)) return Conflict(new { message = "This note changed in another window. Reload before saving." });
        if (request.Sign && (string.IsNullOrWhiteSpace(request.Assessment) || string.IsNullOrWhiteSpace(request.Plan))) return BadRequest(new { message = "Assessment and Plan are required before signing." });
        if (n == null) { n = new ClinicalNote { UserId = userId, EncounterId = request.EncounterId }; db.ClinicalNotes.Add(n); }
        n.Subjective = request.Subjective; n.Objective = request.Objective; n.Assessment = request.Assessment; n.Plan = request.Plan;
        if (request.RecordingConsentConfirmed && !n.RecordingConsentConfirmed) n.RecordingConsentAtUtc = DateTime.UtcNow;
        n.RecordingConsentConfirmed = n.RecordingConsentConfirmed || request.RecordingConsentConfirmed;
        n.UpdatedAtUtc = DateTime.UtcNow; n.UpdatedById = Actor;
        if (request.Sign) { n.SignedAtUtc = DateTime.UtcNow; n.SignedById = Actor; encounter.CompletedAtUtc = DateTime.UtcNow; if (encounter.Appointment != null) encounter.Appointment.Status = AppointmentStatus.Completed; }
        db.PortalAuditEvents.Add(new PortalAuditEvent { ActorUserId = Actor, PatientUserId = userId, Action = request.Sign ? "note-signed" : "note-saved", RecordId = n.Id });
        try { await db.SaveChangesAsync(); } catch (DbUpdateConcurrencyException) { return Conflict(new { message = "This note changed in another window. Reload before saving." }); }
        return Ok(NoteDto(n));
    }
    public static object NoteDto(ClinicalNote n) => new { n.Id, n.EncounterId, n.Subjective, n.Objective, n.Assessment, n.Plan, hasAudio = n.AudioFileName != null, n.AudioSeconds, n.RecordingConsentConfirmed, n.SignedAtUtc, n.UpdatedAtUtc, version = Convert.ToBase64String(n.RowVersion) };
}
