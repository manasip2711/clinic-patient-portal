using System.Globalization;
using ChiroPortal_Backend.Models;

namespace ChiroPortal_Backend.Services;

public sealed class PortalReportBuilder(PortalCatalog catalog, PatientQuestionnaireCatalog questionnaires)
{
    public static readonly string[] VisitQuestionnaireKinds = ["pain", "acn", "neck", "arm-hand", "back", "legs-feet", "headaches", "adl", "exam-scope"];

    public LetterReport VisitQuestionnaires(string patientName, string date, List<PortalForm> submitted)
    {
        var sections = new List<ReportSection>();
        foreach (var kind in VisitQuestionnaireKinds)
        {
            var form = submitted.Where(f => f.Kind == kind).OrderByDescending(f => f.UpdatedAtUtc).ThenByDescending(f => f.Id).FirstOrDefault();
            if (form != null) AddForm(form, sections);
        }
        return new("Visit questionnaires", patientName, date, sections);
    }

    public static readonly Dictionary<string, string> Titles = new()
    {
        ["health"] = "Health Questionnaire", ["fitness"] = "Fitness Questionnaire", ["rehab"] = "Rehab Report", ["fitness-report"] = "Fitness Report",
        ["aggregate-rehab"] = "Aggregate Rehab", ["aggregate-fitness"] = "Aggregate Fitness", ["wellness-plan"] = "Personal Wellness Plan",
        ["digestion"] = "Digestion", ["nutrition"] = "Nutrition", ["exercise"] = "Exercise", ["sleep"] = "Sleep", ["stress"] = "Stress"
    };
    public LetterReport Build(string kind, User user, PatientProfile profile, List<PortalForm> forms, int? encounterId, List<QuestionnaireResponse>? responses = null)
    {
        var sections = new List<ReportSection>();
        var inEncounter = forms.Where(f => f.IsSubmitted && (encounterId == null || f.EncounterId == encounterId || f.Kind is "health" or "fitness")).OrderByDescending(f => f.UpdatedAtUtc).ToList();
        if (kind is "health" or "fitness")
        {
            var tableCopy = responses?.Where(q => q.Kind.Equals(kind, StringComparison.OrdinalIgnoreCase)).OrderByDescending(q => q.SubmittedAtUtc).ThenByDescending(q => q.Id).FirstOrDefault();
            var detailedCopy = inEncounter.FirstOrDefault(f => f.Kind == kind);
            if (tableCopy != null && (detailedCopy == null || tableCopy.SubmittedAtUtc >= (detailedCopy.SubmittedAtUtc ?? detailedCopy.UpdatedAtUtc)))
            {
                AddTableQuestionnaire(kind, tableCopy, sections);
                return new LetterReport(Titles[kind], user.FirstName + " " + user.LastName, DateTime.UtcNow.ToString("yyyy-MM-dd 'UTC'"), sections);
            }
        }
        if (kind.StartsWith("aggregate-"))
        {
            var records = forms.Where(f => f.IsSubmitted && f.Kind == "measurements").OrderBy(f => f.SubmittedAtUtc).GroupBy(f => f.EncounterId ?? -f.Id).Select(g => g.Last()).OrderBy(f => f.SubmittedAtUtc).ToList();
            if (records.Count == 0) throw new InvalidOperationException("Submit at least one Rehab / Fitness Measurements form first.");
            foreach (var record in records) sections.Add(new ReportSection("Encounter " + (record.EncounterId?.ToString() ?? "not linked") + " | " + record.SubmittedAtUtc?.ToString("yyyy-MM-dd"), MeasurementLines(record, user, profile, kind == "aggregate-fitness")));
            if (records.Count > 1)
            {
                var first = PortalCatalog.ReadAnswers(records[0].AnswersJson); var last = PortalCatalog.ReadAnswers(records[^1].AnswersJson); var changes = new List<string>();
                foreach (var key in new[] { "weight", "flex1", "flex2", "flex3", "pushups", "situps", "gripLeft", "gripRight", "flexionEndurance", "extensionEndurance", "bridgeLeft", "bridgeRight" })
                    if (Number(first, key) is double a && Number(last, key) is double b) changes.Add(key + ": " + Format(a) + " -> " + Format(b) + "; change " + Format(b - a));
                sections.Add(new ReportSection("Change from first to latest recorded encounter", changes));
            }
        }
        else if (kind is "rehab" or "fitness-report")
        {
            var measurement = inEncounter.FirstOrDefault(f => f.Kind == "measurements") ?? throw new InvalidOperationException("Submit Rehab / Fitness Measurements for the selected encounter first.");
            sections.Add(new ReportSection("Measurements and reference calculations", MeasurementLines(measurement, user, profile, kind == "fitness-report")));
            var scope = inEncounter.FirstOrDefault(f => f.Kind == "exam-scope");
            var skipped = scope == null ? new HashSet<string>() : PortalCatalog.ReadAnswers(scope.AnswersJson).Where(x => x.Value == "not-indicated").Select(x => x.Key).ToHashSet();
            foreach (var form in inEncounter.Where(f => f.Kind.StartsWith("exam-") || new[] { "exam-scope", "pain", "acn", "neck", "arm-hand", "back", "legs-feet", "headaches", "adl" }.Contains(f.Kind)).Where(f => !skipped.Contains(f.Kind)).GroupBy(f => f.Kind).Select(g => g.First())) AddForm(form, sections);
        }
        else
        {
            var source = inEncounter.FirstOrDefault(f => f.Kind == kind) ?? throw new InvalidOperationException("Submit the corresponding questionnaire or inventory before generating this report.");
            AddForm(source, sections);
            if (kind == "stress")
            {
                var answers = PortalCatalog.ReadAnswers(source.AnswersJson); var averages = new List<string>();
                foreach (var group in new[] { ("house", "Household"), ("work", "Work"), ("self", "Self") })
                {
                    var values = answers.Where(a => a.Key.StartsWith(group.Item1 + "_") && !a.Key.EndsWith("_comment")).Select(a => int.TryParse(a.Value, out var n) ? (int?)n : null).Where(n => n is >= 1 and <= 10).ToArray();
                    averages.Add(group.Item2 + ": " + (values.Length == 0 ? "Not recorded" : ReferenceCalculations.StressAverage(values) + " / 10 from " + values.Length + " answered entries"));
                }
                averages.Add("Rounded means follow the supplied StressInventoryService.cs. Unanswered entries are excluded.");
                sections.Add(new ReportSection("Source stress averages", averages));
            }
        }
        return new LetterReport(Titles[kind], user.FirstName + " " + user.LastName, DateTime.UtcNow.ToString("yyyy-MM-dd 'UTC'"), sections);
    }
    private void AddTableQuestionnaire(string kind, QuestionnaireResponse response, List<ReportSection> sections)
    {
        using var doc = System.Text.Json.JsonDocument.Parse(response.AnswersJson);
        var root = doc.RootElement;
        if (kind == "health" && root.TryGetProperty("complaints", out var complaints) && complaints.ValueKind == System.Text.Json.JsonValueKind.Object)
        {
            sections.Add(new ReportSection("Patient health inventory", ["Submitted: " + response.SubmittedAtUtc.ToString("yyyy-MM-dd HH:mm 'UTC'"), "Inventory date: " + root.GetProperty("inventoryDate").GetString()]));
            foreach (var entry in questionnaires.Find("health").GetProperty("rows").EnumerateArray())
            {
                if (!complaints.TryGetProperty(entry.GetProperty("key").GetString()!, out var row)) continue;
                var treatment = row.GetProperty("desireTreatment");
                var requested = treatment.ValueKind == System.Text.Json.JsonValueKind.True ||
                    treatment.ValueKind == System.Text.Json.JsonValueKind.Number && treatment.GetInt32() == 1;
                sections.Add(new ReportSection(entry.GetProperty("label").GetString()!, [
                    "Left pain (0-10): " + row.GetProperty("leftPain").GetInt32(),
                    "Right pain (0-10): " + row.GetProperty("rightPain").GetInt32(),
                    "Request treatment: " + (requested ? "Yes" : "No")
                ]));
            }
            if (root.TryGetProperty("notes", out var inventoryNotes) && inventoryNotes.ValueKind == System.Text.Json.JsonValueKind.String && !string.IsNullOrWhiteSpace(inventoryNotes.GetString()))
                sections.Add(new ReportSection("Additional notes", [inventoryNotes.GetString()!]));
            return;
        }
        if (!root.TryGetProperty("rows", out var rows) || rows.ValueKind != System.Text.Json.JsonValueKind.Object)
            throw new InvalidOperationException("This saved questionnaire has an unsupported format. Review the original answers before generating a report.");
        var definition = questionnaires.Find(kind);
        sections.Add(new ReportSection("Patient questionnaire", ["Submitted: " + response.SubmittedAtUtc.ToString("yyyy-MM-dd HH:mm 'UTC'"), "Patient-entered answers; no regional or severity mapping has been applied."]));
        foreach (var entry in definition.GetProperty("rows").EnumerateArray())
        {
            var key = entry.GetProperty("key").GetString()!;
            if (!rows.TryGetProperty(key, out var row) || row.ValueKind != System.Text.Json.JsonValueKind.Object) continue;
            var lines = new List<string>();
            if (kind == "health")
                foreach (var column in definition.GetProperty("columns").EnumerateArray())
                {
                    var field = column.GetProperty("key").GetString()!;
                    var value = row.TryGetProperty(field, out var answer) && answer.ValueKind is System.Text.Json.JsonValueKind.True or System.Text.Json.JsonValueKind.False
                        ? answer.GetBoolean() ? "Yes" : "No" : "Not recorded";
                    lines.Add(column.GetProperty("label").GetString() + ": " + value);
                }
            else
            {
                lines.Add("Problem status: " + (row.TryGetProperty("status", out var status) && status.ValueKind == System.Text.Json.JsonValueKind.String ? status.GetString() : "Not recorded"));
                lines.Add("Desire behavior change program: " + (row.TryGetProperty("desireChange", out var change) && change.ValueKind is System.Text.Json.JsonValueKind.True or System.Text.Json.JsonValueKind.False ? change.GetBoolean() ? "Yes" : "No" : "Not recorded"));
                if (row.TryGetProperty("text", out var text) && text.ValueKind == System.Text.Json.JsonValueKind.String && !string.IsNullOrWhiteSpace(text.GetString())) lines.Add("Details: " + text.GetString());
            }
            sections.Add(new ReportSection(entry.GetProperty("label").GetString()!, lines));
        }
        if (root.TryGetProperty("otherComplaints", out var notes) && notes.ValueKind == System.Text.Json.JsonValueKind.String && !string.IsNullOrWhiteSpace(notes.GetString()))
            sections.Add(new ReportSection("Other complaints", [notes.GetString()!]));
    }

    private void AddForm(PortalForm form, List<ReportSection> sections)
    {
        var definition = catalog.Find(form.Kind); if (definition == null) return;
        var answers = PortalCatalog.ReadAnswers(form.AnswersJson);
        foreach (var section in definition.Value.GetProperty("sections").EnumerateArray())
        {
            var lines = new List<string>();
            foreach (var field in section.GetProperty("fields").EnumerateArray())
            {
                var id = field.GetProperty("id").GetString()!;
                if (!answers.TryGetValue(id, out var answer) || string.IsNullOrWhiteSpace(answer)) continue;
                if (field.TryGetProperty("options", out var opts))
                {
                    var chosen = opts.EnumerateArray().FirstOrDefault(o => o.GetProperty("value").GetString() == answer);
                    if (chosen.ValueKind != System.Text.Json.JsonValueKind.Undefined) answer = chosen.GetProperty("label").GetString()!;
                }
                lines.Add(field.GetProperty("label").GetString() + ": " + answer);
            }
            if (lines.Count > 0) sections.Add(new ReportSection(definition.Value.GetProperty("title").GetString() + " - " + section.GetProperty("title").GetString(), lines));
        }
    }
    private static double? Number(Dictionary<string, string> answers, string key) => answers.TryGetValue(key, out var raw) && double.TryParse(raw, NumberStyles.Float, CultureInfo.InvariantCulture, out var value) && double.IsFinite(value) ? value : null;
    private static string Format(double n) => Math.Round(n, 1).ToString("0.0", CultureInfo.InvariantCulture);
    private string MeasurementLabel(string key) => catalog.Find("measurements")!.Value.GetProperty("sections").EnumerateArray().SelectMany(s => s.GetProperty("fields").EnumerateArray()).Where(f => f.GetProperty("id").GetString() == key).Select(f => f.GetProperty("label").GetString()!).FirstOrDefault() ?? key;
    private List<string> MeasurementLines(PortalForm form, User user, PatientProfile profile, bool fitness)
    {
        var a = PortalCatalog.ReadAnswers(form.AnswersJson); var lines = new List<string>();
        string[] keys = fitness ? ["height", "weight", "systolic", "diastolic", "heartRate", "oxygen", "waist", "hips", "skinfold1", "skinfold2", "skinfold3", "flex1", "flex2", "flex3", "pushups", "situps", "gripLeft", "gripRight", "flexionEndurance", "extensionEndurance", "bridgeLeft", "bridgeRight"] : ["flex1", "flex2", "flex3", "pushups", "situps", "gripLeft", "gripRight", "flexionEndurance", "extensionEndurance", "bridgeLeft", "bridgeRight"];
        foreach (var key in keys) if (a.TryGetValue(key, out var value) && !string.IsNullOrWhiteSpace(value)) lines.Add(MeasurementLabel(key) + ": " + value);
        if (fitness && Number(a, "height") is double height && height > 0 && Number(a, "weight") is double weight && weight > 0) lines.Add("BMI: " + Format(ReferenceCalculations.Bmi(weight, height)) + " (lb / inches; prior source FitnessExamService)");
        if (fitness && Number(a, "skinfold1") is double s1 && Number(a, "skinfold2") is double s2 && Number(a, "skinfold3") is double s3 && s1 + s2 + s3 > 0 && Number(a, "weight") is double w && w > 0)
        {
            var now = DateOnly.FromDateTime(form.SubmittedAtUtc ?? form.CreatedAtUtc); int age = now.Year - profile.DateOfBirth.Year; if (profile.DateOfBirth.AddYears(age) > now) age--;
            string gender = profile.Gender.Trim().ToLowerInvariant(); bool male = gender is "male" or "man" or "m", female = gender is "female" or "woman" or "f";
            if (male || female)
            {
                double fat = ReferenceCalculations.BodyFat(s1, s2, s3, age, male);
                if (fat > 0 && fat < 100)
                {
                    double lean = ReferenceCalculations.LeanMass(w, fat), ideal = ReferenceCalculations.ReferenceWeight(lean, male);
                    lines.Add("REFERENCE ESTIMATES - simplified method from prior ClinicalCalculations.cs:");
                    lines.Add("Body fat: " + Format(fat) + "%; lean body mass: " + Format(lean) + " lb; reference weight: " + Format(ideal) + " lb.");
                    lines.Add("These source estimates require clinician review; they are not measured body composition or an automatic prescription.");
                    if (a.GetValueOrDefault("includeReferenceTargets") == "yes")
                        for (int month = 1; month <= 3; month++)
                        {
                            string text = "Source reference month " + month + ": weight " + Format(ReferenceCalculations.MonthlyWeight(w, ideal, month)) + " lb";
                            if (new[] { "flex1", "flex2", "flex3" }.All(k => Number(a, k) != null)) text += "; reach " + Format((Number(a, "flex1")!.Value + Number(a, "flex2")!.Value + Number(a, "flex3")!.Value) / 3 + month * 2) + " inches";
                            if (Number(a, "pushups") is double push) text += "; push-ups " + Format(push + month * 2);
                            if (Number(a, "situps") is double sit) text += "; curl-ups " + Format(sit + month * 2);
                            lines.Add(text + ". Clinician approval required.");
                        }
                }
            }
        }
        if (new[] { "flex1", "flex2", "flex3" }.All(k => Number(a, k) != null)) lines.Add("Mean reach: " + Format((Number(a, "flex1")!.Value + Number(a, "flex2")!.Value + Number(a, "flex3")!.Value) / 3) + " inches.");
        if (a.TryGetValue("goals", out var goals) && !string.IsNullOrWhiteSpace(goals)) lines.Add("Clinician-reviewed norms / Goals / Plan: " + goals);
        lines.Add("Unentered measurements are omitted. Questionnaire interpretation is documented by the clinician; undocumented scoring rules are not inferred.");
        return lines;
    }
}
