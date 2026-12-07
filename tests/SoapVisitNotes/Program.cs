using System.Text;
using System.Text.Json;
using ChiroPortal_Backend.Models;
using ChiroPortal_Backend.Models.DTOs;
using ChiroPortal_Backend.Services;

// Synthetic encounters only. The app and database do not need to be running.
var visit = new DateTime(2030, 1, 10, 18, 0, 0, DateTimeKind.Utc);
var note = new ClinicalNote { UserId = 887766, EncounterId = 665544 };
var input = new SaveSoapNoteRequest {
    Assessment = "Reviewed today", Plan = "Follow up",
    Extras = JsonSerializer.SerializeToElement(new { daily = new {
        complaints = new[] { new { name = "Shoulder", side = "Left", before = "3", after = "1",
            previousBefore = "1", previousAfter = "0", adherenceReason = "Travel" } },
        services = new[] { new { code = "SYN", name = "Synthetic procedure", details = "Intensity recorded", price = "FEE-ONLY" } },
        patientStatement = "Improved since check-in", measures = new { pnfLeftBegin = "0", flex1 = "-12", flexDone = "Performed" },
        previousMeasures = new { visitStartedAtUtc = visit.AddDays(-2), measures = new { pnfLeftBegin = "18" } }
    } })
};
Check(SoapVisitNote.ChangedPatientStatement(null, input.Extras) == "Improved since check-in",
    "A new snapshot requires verification against the portal.");
Check(SoapVisitNote.Apply(note, input) == null, "The daily visit should save.");
Check(SoapVisitNote.ChangedPatientStatement(note, input.Extras) == null,
    "An unchanged snapshot must survive subsequent edits in the portal.");
var replacement = JsonSerializer.SerializeToElement(new { daily = new { patientStatement = "Replacement" } });
Check(SoapVisitNote.ChangedPatientStatement(note, replacement) == "Replacement",
    "A changed snapshot requires verification against the portal.");
note.SignedAtUtc = visit;
var signed = SoapVisitNote.Report(note, visit, "Test clinician", null);
var pdf = Encoding.Latin1.GetString(LetterPdf.Create(signed));
Check(signed.PatientName == "" && !pdf.Contains("887766") && !pdf.Contains("665544"), "The signed report contains chart identifiers.");
foreach (var expected in new[] { "Improved since check-in", "Side: Left", "Travel",
    "PNF left, begin: 0", "PNF left, begin: 18", "Flexibility height 1: -12", "Intensity recorded", "Test clinician" })
    Check(pdf.Contains(expected), "The signed report omitted " + expected);
Check(signed.Sections.Single(s => s.Heading == "Subjective").Lines.Any(s => s.Contains("Previous signed note checkout: 0/10")),
    "A previous zero score must be displayed.");
Check(!pdf.Contains("FEE-ONLY"), "Billing fields should stay in the editor.");

var old = signed with { PatientName = "SYNTHETIC-ID", Sections = [
    new("Visit", ["Patient ID: 887766", "Visit ID: 665544"]),
    .. signed.Sections] };
var archived = new PortalReport { Kind = SoapVisitNote.ReportKind, DocumentJson = JsonSerializer.Serialize(old) };
Check(JsonSerializer.Serialize(LetterPdf.Read(archived)) == JsonSerializer.Serialize(signed), "An old report should have the same display as the new copy.");
Check(archived.DocumentJson.Contains("SYNTHETIC-ID"), "The archived signed snapshot changed.");
archived.Kind = "another-report";
Check(LetterPdf.Read(archived).PatientName == "SYNTHETIC-ID", "Other report kinds should retain their header.");

note.IsReopened = true;
input.Assessment = "Pending correction";
Check(SoapVisitNote.Apply(note, input) == null, "Correction draft should save.");
Check(SoapVisitNote.Read(note, editing: true).Assessment == "Pending correction", "The editor lost its correction.");
Check(JsonSerializer.Serialize(SoapVisitNote.Report(note, visit, "Test clinician", null)) == JsonSerializer.Serialize(signed),
    "An unsigned correction changed the signed report.");

input.Extras = JsonSerializer.SerializeToElement(new { daily = new {
    complaints = new[] { new { name = "Shoulder", previousBefore = "11" } }, services = Array.Empty<object>() } });
Check(SoapVisitNote.Apply(note, input) != null, "Invalid comparison scores should be rejected.");
input.Extras = JsonSerializer.SerializeToElement(new { daily = new {
    complaints = Array.Empty<object>(), services = Array.Empty<object>(), measures = new { flex1 = "32768" } } });
Check(SoapVisitNote.Apply(note, input) != null, "An out-of-range measurement should be rejected.");
input.Extras = JsonSerializer.SerializeToElement(new { daily = new {
    complaints = Array.Empty<object>(), services = Array.Empty<object>(), measures = new { flexDone = "Not performed", flex1 = "0" } } });
Check(SoapVisitNote.Apply(note, input) != null, "A contradictory flexibility status should be rejected.");
Console.WriteLine("SOAP signed report, correction, privacy and field validation checks passed.");

static void Check(bool condition, string message)
{
    if (!condition) throw new InvalidOperationException(message);
}
