using Microsoft.EntityFrameworkCore;
using ChiroPortal_Backend.Data;
using ChiroPortal_Backend.Models;

namespace ChiroPortal_Backend.Services;

internal static class TreatmentPlanHistory
{
    internal const string Deleted = "treatment-plan-draft-deleted";
    private const string Saved = "treatment-plan-saved", Autosaved = "treatment-plan-autosaved";
    internal sealed record Entry(string Kind, DateTime AtUtc);

    private static IQueryable<PortalAuditEvent> Saves(AppDbContext db, ChartSection row) =>
        db.PortalAuditEvents.AsNoTracking().Where(e => e.PatientUserId == row.UserId && e.RecordId == row.EncounterId
            && (e.Action == Saved || e.Action == Autosaved));

    internal static PortalAuditEvent SaveEvent(ChartSection row, bool autosave) => new()
    {
        ActorUserId = row.UpdatedById, PatientUserId = row.UserId, RecordId = row.EncounterId,
        AtUtc = row.UpdatedAtUtc, Action = autosave ? Autosaved : Saved
    };

    // Older unsigned plans have one known save time on the section. Keep it before the next write overwrites it.
    internal static async Task PreservePriorSave(AppDbContext db, ChartSection row, bool signed)
    {
        if (!signed && !await Saves(db, row).AnyAsync(e => e.AtUtc == row.UpdatedAtUtc))
            db.PortalAuditEvents.Add(SaveEvent(row, false));
    }

    internal static async Task<List<Entry>> Read(AppDbContext db, ChartSection row, bool signed)
    {
        var saves = Saves(db, row).Where(e => e.AtUtc <= row.UpdatedAtUtc)
            .Select(e => new { Kind = e.Action == Autosaved ? "autosaved" : "saved", e.AtUtc });
        var releases = db.PortalReports.AsNoTracking()
            .Where(r => r.UserId == row.UserId && r.EncounterId == row.EncounterId
                && r.Kind == TreatmentPlanStore.ReportKind && r.ReleasedAtUtc <= row.UpdatedAtUtc)
            .Select(r => new { Kind = "shared", AtUtc = r.ReleasedAtUtc!.Value });
        var deletions = db.PortalAuditEvents.AsNoTracking().Where(e => e.PatientUserId == row.UserId && e.RecordId == row.EncounterId
            && e.Action == Deleted && e.AtUtc <= row.UpdatedAtUtc).Select(e => new { Kind = "deleted", e.AtUtc });
        var entries = await saves.Concat(releases).Concat(deletions).ToListAsync();
        if (!signed && !entries.Any(e => e.Kind != "shared" && e.AtUtc == row.UpdatedAtUtc))
            entries.Add(new { Kind = "saved", AtUtc = row.UpdatedAtUtc });
        return entries.OrderByDescending(e => e.AtUtc).ThenByDescending(e => e.Kind == "shared")
            .Select(e => new Entry(e.Kind, DateTime.SpecifyKind(e.AtUtc, DateTimeKind.Utc))).ToList();
    }
}
