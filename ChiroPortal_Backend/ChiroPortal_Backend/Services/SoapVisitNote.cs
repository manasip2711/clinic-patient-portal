using System.Globalization;
using System.Text.Json;
using System.Text.Json.Nodes;
using ChiroPortal_Backend.Models;
using ChiroPortal_Backend.Models.DTOs;

namespace ChiroPortal_Backend.Services;

public sealed record SoapContent(string Subjective, string Objective, string Assessment, string Plan, JsonObject Extras);

public static class SoapVisitNote
{
    public const string ReportKind = "soap-note";
    // The four note columns always contain the last signed text while a correction is in progress.
    private const string Amendment = "_pendingSoapCorrection";
    private static readonly TimeZoneInfo Clinic = TimeZoneInfo.FindSystemTimeZoneById("America/Chicago");

    private static JsonObject Stored(ClinicalNote n)
    {
        try { return JsonNode.Parse(n.ExtrasJson) as JsonObject ?? new(); }
        catch (JsonException) { return new(); }
    }

    public static SoapContent Read(ClinicalNote n, bool editing = false)
    {
        var extras = Stored(n);
        var pending = extras[Amendment] as JsonObject;
        extras.Remove(Amendment);
        if (editing && n.IsReopened && pending != null)
            return new(Text(pending, "subjective"), Text(pending, "objective"), Text(pending, "assessment"),
                Text(pending, "plan"), pending["extras"] as JsonObject ?? extras);
        return new(n.Subjective, n.Objective, n.Assessment, n.Plan, extras);
    }

    public static string? Apply(ClinicalNote n, SaveSoapNoteRequest input)
    {
        var extras = input.Extras.ValueKind == JsonValueKind.Object
            ? JsonNode.Parse(input.Extras.GetRawText())!.AsObject() : Read(n, true).Extras;
        extras.Remove(Amendment);
        if (extras.ToJsonString().Length > 128_000) return "The visit details are too large to save.";
        var error = Validate(extras);
        if (error != null) return error;
        if (n.SignedAtUtc != null && n.IsReopened && !input.Sign)
        {
            var signed = Stored(n);
            signed[Amendment] = new JsonObject {
                ["subjective"] = input.Subjective, ["objective"] = input.Objective, ["assessment"] = input.Assessment,
                ["plan"] = input.Plan, ["extras"] = extras.DeepClone()
            };
            n.ExtrasJson = signed.ToJsonString();
        }
        else
        {
            n.Subjective = input.Subjective; n.Objective = input.Objective;
            n.Assessment = input.Assessment; n.Plan = input.Plan;
            n.ExtrasJson = extras.ToJsonString();
        }
        return null;
    }

    public static void DiscardCorrection(ClinicalNote n)
    {
        var extras = Stored(n);
        if (extras.Remove(Amendment)) n.ExtrasJson = extras.ToJsonString();
    }

    // Saved snapshots remain valid if the patient later updates the portal entry.
    public static string? ChangedPatientStatement(ClinicalNote? existing, JsonElement extras)
    {
        if (extras.ValueKind != JsonValueKind.Object || !extras.TryGetProperty("daily", out var daily) ||
            daily.ValueKind != JsonValueKind.Object || !daily.TryGetProperty("patientStatement", out var value) ||
            value.ValueKind != JsonValueKind.String || string.IsNullOrWhiteSpace(value.GetString())) return null;
        var stored = existing == null ? null : Read(existing, editing: true).Extras["daily"] as JsonObject;
        var statement = value.GetString();
        return statement == Text(stored, "patientStatement") ? null : statement;
    }

    private static string Text(JsonObject? row, string key) => row?[key] is JsonValue scalar ? scalar.ToString().Trim() : "";
    private static bool ValidPain(JsonNode? value) => value == null || value is JsonValue &&
        (value.ToString() == "" || int.TryParse(value.ToString(), NumberStyles.None, CultureInfo.InvariantCulture, out var n) && n is >= 0 and <= 10);

    private static readonly string[] PnfFields = ["pnfLeftBegin", "pnfLeftEnd", "pnfRightBegin", "pnfRightEnd"];
    private static readonly string[] FlexFields = ["flex1", "flex2", "flex3"];

    private static string? ValidateMeasures(JsonNode? data)
    {
        if (data == null) return null;
        if (data is not JsonObject measures) return "Check the PNF and flexibility measurements.";
        var status = Text(measures, "flexDone");
        if ((measures["flexDone"] != null && measures["flexDone"] is not JsonValue) ||
            status is not ("" or "Performed" or "Not performed"))
            return "Choose a recorded flexibility testing status or leave it blank.";
        foreach (var key in PnfFields.Concat(FlexFields))
        {
            if (measures[key] == null) continue;
            if (measures[key] is not JsonValue scalar) return "Measurements must be whole numbers.";
            var value = scalar.ToString().Trim();
            if (value.Length == 0) continue;
            if (!int.TryParse(value, NumberStyles.AllowLeadingSign, CultureInfo.InvariantCulture, out var reading))
                return "Measurements must be whole numbers within the supported range.";
            if (!FlexFields.Contains(key)) continue;
            if (reading is < short.MinValue or > short.MaxValue) return "The flexibility reading is outside the supported range.";
            if (status == "Not performed") return "Flexibility readings cannot be recorded with testing marked as not performed.";
        }
        return null;
    }

    private static string? Validate(JsonObject extras)
    {
        const string scoreError = "Pain scores must be whole numbers from 0 to 10 or left blank.";
        if (!ValidPain(extras["pain"])) return scoreError;
        if (extras["daily"] == null) return null;
        if (extras["daily"] is not JsonObject daily || daily["complaints"] is not JsonArray complaints || daily["services"] is not JsonArray services)
            return "Check the complaint and procedure lists before saving.";
        if (daily["patientStatement"] != null && (daily["patientStatement"] is not JsonValue statement ||
            !statement.TryGetValue<string>(out var patientText) || patientText.Length > 2000))
            return "Use the patient's visit update from the portal.";
        foreach (var row in complaints)
        {
            if (row is not JsonObject c || Text(c, "name").Length == 0) return "Enter a name for each complaint.";
            if (!ValidPain(c["before"]) || !ValidPain(c["after"]) ||
                !ValidPain(c["previousBefore"]) || !ValidPain(c["previousAfter"])) return scoreError;
        }
        if (services.Any(row => row is not JsonObject service || Text(service, "code").Length == 0))
            return "A performed procedure needs its procedure code.";
        if (daily["previousMeasures"] != null && daily["previousMeasures"] is not JsonObject)
            return "Check the previous visit measurements.";
        return ValidateMeasures(daily["measures"]) ?? ValidateMeasures(daily["previousMeasures"]?["measures"]);
    }

    private static void Add(List<string> lines, string label, string? value)
    {
        if (!string.IsNullOrWhiteSpace(value)) lines.Add(label + ": " + value.Trim());
    }
    private static void Narrative(List<ReportSection> sections, string title, string value, List<string>? details = null)
    {
        var lines = new List<string>();
        if (!string.IsNullOrWhiteSpace(value)) lines.Add(value.Trim());
        if (details != null) lines.AddRange(details);
        if (lines.Count > 0) sections.Add(new(title, lines));
    }
    private static string Stamp(DateTime value) => TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(value, DateTimeKind.Utc), Clinic)
        .ToString("MMM d, yyyy h:mm tt", CultureInfo.InvariantCulture) + " CT";

    private static List<string> MeasurementLines(JsonObject? measures)
    {
        var lines = new List<string>();
        Add(lines, "PNF left, begin", Text(measures, "pnfLeftBegin"));
        Add(lines, "PNF left, end", Text(measures, "pnfLeftEnd"));
        Add(lines, "PNF right, begin", Text(measures, "pnfRightBegin"));
        Add(lines, "PNF right, end", Text(measures, "pnfRightEnd"));
        Add(lines, "Flexibility testing", Text(measures, "flexDone"));
        Add(lines, "Flexibility height 1", Text(measures, "flex1"));
        Add(lines, "Flexibility height 2", Text(measures, "flex2"));
        Add(lines, "Flexibility height 3", Text(measures, "flex3"));
        return lines;
    }

    // Old report snapshots printed chart identifiers in a generated Visit section.
    // Suppress those fields on display without changing stored clinical text or signed snapshots.
    public static LetterReport DisplayReport(LetterReport report) => report with
    {
        PatientName = "",
        Sections = report.Sections.Select(section => section.Heading == "Visit"
            ? section with { Lines = section.Lines.Where(line => !line.StartsWith("Patient ID: ", StringComparison.Ordinal)
                && !line.StartsWith("Visit ID: ", StringComparison.Ordinal)).ToList() }
            : section).Where(section => section.Lines.Count != 0).ToList()
    };

    public static LetterReport Report(ClinicalNote note, DateTime visitDate, string signer, string? resigner)
    {
        var written = Read(note);
        var daily = written.Extras["daily"] as JsonObject;
        var sections = new List<ReportSection>();
        var symptoms = new List<string>();
        Add(symptoms, "Today's patient check-in", Text(daily, "patientStatement"));
        if (daily?["complaints"] is JsonArray complaints)
            foreach (var c in complaints.OfType<JsonObject>())
            {
                var scores = new List<string>();
                Add(scores, "Side", Text(c, "side"));
                foreach (var (key, label) in new[] {
                    ("previousBefore", "Previous signed note check-in"), ("previousAfter", "Previous signed note checkout"),
                    ("before", "Before treatment"), ("after", "After treatment") })
                    if (Text(c, key) is { Length: > 0 } value) Add(scores, label, value + "/10");
                Add(scores, "Change", Text(c, "change")); Add(scores, "Home-care adherence", Text(c, "adherence"));
                Add(scores, "Adherence reason", Text(c, "adherenceReason")); Add(scores, "Progress", Text(c, "progress"));
                symptoms.Add(string.Join(" | ", new[] { Text(c, "name") }.Concat(scores)));
            }
        if (Text(written.Extras, "pain") is { Length: > 0 } pain) Add(symptoms, "Overall pain", pain + "/10");
        Narrative(sections, "Subjective", written.Subjective, symptoms);
        var findings = new List<string>();
        Add(findings, "Cervical findings", Text(daily, "cervical")); Add(findings, "Lumbar findings", Text(daily, "lumbar"));
        Narrative(sections, "Objective", written.Objective, findings);
        if (daily?["previousMeasures"] is JsonObject previousMeasurements)
        {
            var lines = MeasurementLines(previousMeasurements["measures"] as JsonObject);
            if (lines.Count > 0 && DateTimeOffset.TryParse(Text(previousMeasurements, "visitStartedAtUtc"),
                CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal, out var previousTime))
                lines.Insert(0, "Visit: " + Stamp(previousTime.UtcDateTime));
            Narrative(sections, "Previous signed PNF and flexibility", "", lines);
        }
        Narrative(sections, "Today's PNF and flexibility", "", MeasurementLines(daily?["measures"] as JsonObject));

        var actions = new List<string>();
        if (daily?["services"] is JsonArray services)
            foreach (var service in services.OfType<JsonObject>())
            {
                var line = new List<string> { Text(service, "code") + " " + Text(service, "name") };
                Add(line, "Location and direction", Text(service, "location"));
                Add(line, "Sets", Text(service, "sets")); Add(line, "Reps", Text(service, "reps")); Add(line, "Minutes", Text(service, "minutes"));
                Add(line, "Procedure details", Text(service, "details"));
                Add(line, "Outcome", Text(service, "outcome")); actions.Add(string.Join(" | ", line));
            }
        if (written.Extras["treatments"] is JsonObject legacy)
            actions.AddRange(legacy.Where(p => p.Value is JsonValue v && v.TryGetValue<bool>(out var performed) && performed).Select(p => p.Key));
        if (daily != null && actions.Count == 0) actions.Add("No performed procedures recorded.");
        Narrative(sections, "Action - procedures performed", "", actions);
        if (daily?["mobility"] is JsonObject mobility)
        {
            var values = new List<string>();
            foreach (var (site, _) in mobility)
            {
                var code = Text(mobility, site);
                var location = site switch { "Pelvis left" => "Ilium left", "Pelvis right" => "Ilium right", _ => site };
                if (code is "NM" or "NC" or "SC" or "EC" or "N/A") Add(values, location, code);
            }
            Narrative(sections, "Joint mobility", "", values);
        }
        Narrative(sections, "Examination findings", Text(daily, "examFindings"));
        Narrative(sections, "Imaging", Text(daily, "imaging"));
        Narrative(sections, "Assessment", written.Assessment);
        var plan = new List<string>();
        Add(plan, "Care decision", Text(daily, "decision"));
        Add(plan, "Home care", Text(daily, "homeCare")); Add(plan, "Next visit", Text(daily, "nextVisit"));
        Narrative(sections, "Plan", written.Plan, plan);
        Narrative(sections, "Stage of care", Text(daily, "stage"));
        Narrative(sections, "Goals of care", Text(daily, "goals"));
        Narrative(sections, "Treatment instructions", Text(daily, "treatment"));
        var schedule = new List<string>();
        Add(schedule, "Scheduling", Text(daily, "scheduling")); Add(schedule, "Re-evaluation", Text(daily, "nextReview"));
        if (written.Extras["plan"] is JsonObject previous)
        {
            Add(schedule, "Visit", Text(previous, "visit"));
            if (Text(previous, "format") != "visit-plan-v1")
            {
                Add(schedule, "Stage", Text(previous, "stage")); Add(schedule, "Visits planned", Text(previous, "total"));
                if (Text(previous, "times") is { Length: > 0 } times) Add(schedule, "Frequency", times + " per " + Text(previous, "per"));
                if (Text(previous, "len") is { Length: > 0 } length) Add(schedule, "Duration", length + " " + Text(previous, "unit"));
                Add(schedule, "Start", Text(previous, "start")); Add(schedule, "End", Text(previous, "end"));
                Add(schedule, "Next examination", Text(previous, "next"));
                if (previous["confirmed"] is JsonValue v && v.TryGetValue<bool>(out var confirmed) && confirmed) schedule.Add("Confirmed with the patient.");
            }
        }
        Narrative(sections, "Scheduling", "", schedule);
        var signatures = new List<string> { "Signed by " + signer + " on " + Stamp(note.SignedAtUtc!.Value) };
        if (note.ResignedAtUtc.HasValue) signatures.Add("Re-signed by " + resigner + " on " + Stamp(note.ResignedAtUtc.Value));
        sections.Add(new("Signature", signatures));
        return new("SOAP visit note", "", Stamp(visitDate), sections);
    }
}
