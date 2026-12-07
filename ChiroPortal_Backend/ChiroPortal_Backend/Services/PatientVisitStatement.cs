using Microsoft.EntityFrameworkCore;
using ChiroPortal_Backend.Data;
using ChiroPortal_Backend.Helpers;
using ChiroPortal_Backend.Models;

namespace ChiroPortal_Backend.Services;

internal static class PatientVisitStatement
{
    public const string Kind = "patient-visit-statement";

    public static IQueryable<ClinicalEncounter> ActiveToday(IQueryable<ClinicalEncounter> visits, IQueryable<ClinicalNote> notes, int userId)
    {
        var today = DateOnly.FromDateTime(DateTimeHelper.GetCentralTime());
        var (start, end) = DateTimeHelper.ClinicDayUtc(today);
        return visits.Where(e => e.UserId == userId && e.CompletedAtUtc == null &&
            e.StartedAtUtc >= start && e.StartedAtUtc < end &&
            (e.VisitType != null || e.Appointment != null && e.Appointment.Status == AppointmentStatus.CheckedIn) &&
            !notes.Any(n => n.EncounterId == e.Id && n.SignedAtUtc != null));
    }

    // The filtered unique PortalForms index allows exactly one editable statement per patient and visit.
    public static IQueryable<PortalForm> ForVisit(AppDbContext db, int userId, int encounterId) =>
        db.PortalForms.Where(f => f.UserId == userId && f.EncounterId == encounterId && f.Kind == Kind && !f.IsSubmitted);

    public static string Text(string? json) => json == null ? "" : PortalCatalog.ReadAnswers(json).GetValueOrDefault("statement") ?? "";

    public static async Task<string> ReadAsync(AppDbContext db, int userId, int encounterId) =>
        Text(await ForVisit(db, userId, encounterId).Select(f => f.AnswersJson).SingleOrDefaultAsync());
}
