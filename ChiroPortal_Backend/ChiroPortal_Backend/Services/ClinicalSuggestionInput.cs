using System.ComponentModel.DataAnnotations;
using System.Globalization;
using System.Reflection;
using System.Text.Json;
using System.Text.Json.Nodes;
using ChiroPortal_Backend.Models;

namespace ChiroPortal_Backend.Services;

public sealed record ExamChoices(string[] Palpation, string[] Motions, string[] Orthopedic, string[] Reflexes, string[] Strength);
public sealed record SuggestionExamFields(Dictionary<string, string[]> Locations, Dictionary<string, ExamChoices> Regions)
{
    public static SuggestionExamFields Load(IWebHostEnvironment env)
    {
        var path = Path.Combine(env.ContentRootPath, "Config", "doctorReference", "suggestionExamFields.json");
        return JsonSerializer.Deserialize<SuggestionExamFields>(File.ReadAllText(path), JsonSerializerOptions.Web)!;
    }
}

/// <summary>Constructs the entire patient-specific input to the provider from controlled clinical values.
/// Patient-entered strings, dictionary keys, chart identifiers and raw section JSON must never be copied through.</summary>
public sealed class ClinicalSuggestionInput(SuggestionExamFields fields)
{
    private readonly Dictionary<string, string> originalIds = new();
    private readonly Dictionary<string, string> aliases = new();
    private readonly JsonArray findings = [];
    private static readonly string[] Sides = ["Left", "Right", "Bilateral", "Both", "Central"];

    private static string Text(JsonNode? value) => value is JsonValue ? value.ToString().Trim() : "";
    private static JsonNode? At(JsonNode? obj, string key) => (obj as JsonObject)?[key];
    private static IEnumerable<JsonObject> Rows(JsonNode? obj, string key) => At(obj, key) is JsonArray a ? a.OfType<JsonObject>() : [];
    private static string? Choice(JsonNode? value, IEnumerable<string> allowed) =>
        allowed.FirstOrDefault(option => option.Equals(Text(value), StringComparison.OrdinalIgnoreCase));
    private static void Pick(JsonObject target, JsonNode? source, string key, params string[] allowed)
    {
        if (Choice(At(source, key), allowed) is { } selected) target[key] = selected;
    }
    private static void Number(JsonObject target, JsonNode? source, string key, decimal min, decimal max)
    {
        if (decimal.TryParse(Text(At(source, key)), NumberStyles.AllowDecimalPoint | NumberStyles.AllowLeadingSign, CultureInfo.InvariantCulture, out var n)
            && n >= min && n <= max) target[key] = n;
    }
    private string? Region(JsonNode? value) => Choice(value, fields.Regions.Keys);

    private void Finding(string type, string? region, string? test, JsonObject values)
    {
        if (values.Count == 0) return;
        values["finding"] = type;
        if (region != null) values["region"] = region;
        if (test != null) values["test"] = test;
        findings.Add(values);
    }

    // Older doctor-entered complaints may have only a title, such as "Right knee pain".
    // Accept a complete match to a known anatomical label and return only the catalog wording.
    private static (string? Location, string? Side) TitleLocation(JsonNode? value, IReadOnlySet<string> locations)
    {
        var title = Text(value).TrimEnd('.');
        foreach (var prefix in new[] { "pain in the ", "pain in " })
            if (title.StartsWith(prefix, StringComparison.OrdinalIgnoreCase)) { title = title[prefix.Length..]; break; }
        var side = Sides.FirstOrDefault(s => title.StartsWith(s + " ", StringComparison.OrdinalIgnoreCase));
        if (side != null) title = title[(side.Length + 1)..];
        if (title.EndsWith(" pain", StringComparison.OrdinalIgnoreCase)) title = title[..^5];
        var location = locations.FirstOrDefault(name => name.Equals(title.Trim(), StringComparison.OrdinalIgnoreCase));
        return (location, location == null ? null : side);
    }

    private JsonArray Complaints(JsonNode? section, IReadOnlySet<string> locations)
    {
        var result = new JsonArray();
        foreach (var row in Rows(section, "complaints"))
        {
            var id = Text(row["uid"]);
            if (id == "" || aliases.ContainsKey(id)) continue;
            var title = TitleLocation(row["title"], locations);
            var location = Choice(row["symptomLocation"], fields.Locations.Keys) ??
                fields.Locations.FirstOrDefault(pair => pair.Value.Contains(Text(row["areaKey"]), StringComparer.OrdinalIgnoreCase)).Key ??
                title.Location;
            var region = Region(row["examRegion"]);
            if (location == null && region == null) continue;
            var token = $"C{result.Count + 1}";
            originalIds.Add(token, id);
            aliases.Add(id, token);
            var item = new JsonObject { ["id"] = token };
            if (location != null) item["location"] = location;
            if (location == title.Location && title.Side != null) item["side"] = title.Side;
            if (region != null) item["examRegion"] = region;
            if (row["additionalRegions"] is JsonArray additional)
            {
                var selected = additional.Select(Region).OfType<string>().Distinct().ToArray();
                if (selected.Length > 0) item["additionalRegions"] = JsonSerializer.SerializeToNode(selected);
            }
            foreach (var key in new[] { "left", "right", "today" }) Number(item, row, key, 0, 10);
            Pick(item, row, "freq", "Constant", "Intermittent");
            Pick(item, row, "radiates", "Yes", "No");
            result.Add(item);
        }
        return result;
    }

    private void ExamGrid(string kind, string region, JsonNode? grid)
    {
        if (grid is not JsonObject || !fields.Regions.TryGetValue(region, out var spec)) return;
        var labels = kind switch { "Palpation" => spec.Palpation, "ROM" => spec.Motions, "Orthopedic" => spec.Orthopedic,
            "Gait test" => ["Heel walk", "Toe walk"], _ => spec.Strength };
        foreach (var label in labels)
        {
            var source = At(grid, label);
            var values = new JsonObject();
            switch (kind)
            {
                case "ROM":
                    Number(values, source, "deg", -90, 360);
                    Pick(values, source, "pain", "Yes", "No", "Yes · end range");
                    break;
                case "Strength":
                    foreach (var side in new[] { "Left", "Right" }) Number(values, source, side, 0, 5);
                    break;
                default:
                    var choices = kind == "Palpation" ? new[] { "T", "S", "N", "P" } : ["P", "N"];
                    foreach (var side in new[] { "Left", "Right", "Result" }) Pick(values, source, side, choices);
                    break;
            }
            Finding(kind, region, label, values);
        }
    }

    private void Neurology(string region, JsonNode? grid)
    {
        if (!fields.Regions.TryGetValue(region, out var spec)) return;
        foreach (var strength in new[] { false, true })
        foreach (var label in strength ? spec.Strength : spec.Reflexes)
        {
            var values = new JsonObject();
            foreach (var side in new[] { "left", "right" })
            {
                var key = (strength ? "Strength · " : "") + label + " · " + side;
                var grade = Text(At(grid, key));
                if (strength && grade.EndsWith("/5", StringComparison.Ordinal)) grade = grade[..^2];
                if (int.TryParse(grade, out var score) && score >= 0 && score <= (strength ? 5 : 3)) values[side] = score;
            }
            Finding(strength ? "Strength" : "Reflex", region, label, values);
        }
    }

    private void Examination(IReadOnlyDictionary<string, JsonNode?> sections, IReadOnlyDictionary<string, object> regionRows)
    {
        var vitals = new JsonObject();
        foreach (var key in new[] { "systolic", "diastolic", "heartRate", "oxygen", "temperature", "weight", "height" })
            Number(vitals, sections.GetValueOrDefault("3A"), key, 0, 1500);
        Finding("Vital signs", null, null, vitals);
        var body = sections.GetValueOrDefault("3B");
        var inspection = new JsonObject();
        Pick(inspection, body, "posture", "Normal", "Forward head", "Rounded shoulders", "Increased lumbar lordosis", "Antalgic lean");
        Pick(inspection, body, "gait", "Normal", "Antalgic", "Limp left", "Limp right");
        Finding("Inspection", null, null, inspection);
        foreach (var row in Rows(body, "observations"))
        {
            var values = new JsonObject();
            Pick(values, row, "swelling", "None", "Effusion", "Edema", "Both");
            if (values.Count > 0) { Pick(values, row, "side", Sides); Finding("Inspection", Region(row["region"]), null, values); }
        }
        var palpation = At(body, "palpation");
        var rom = sections.GetValueOrDefault("3C");
        var ortho = At(sections.GetValueOrDefault("3D"), "orthopedic");
        var neuro = At(sections.GetValueOrDefault("3D"), "neurological");
        foreach (var (key, slot, region) in new[] { ("cervical", "report1", "Cervical spine"), ("lumbar", "report2", "Lumbar spine") })
        {
            ExamGrid("Palpation", region, At(palpation, slot));
            ExamGrid("ROM", region, At(rom, slot));
            ExamGrid("Orthopedic", region, At(ortho, key));
            ExamGrid("Strength", region, At(neuro, "strength"));
            Neurology(region, At(neuro, key));
        }
        ExamGrid("Gait test", "Lumbar spine", At(neuro, "gait"));
        foreach (var (kind, source) in new[] { ("Palpation", palpation), ("ROM", rom), ("Orthopedic", ortho), ("Neurological", neuro) })
        foreach (var row in Rows(source, "added"))
        {
            if (Region(row["region"]) is not { } region) continue;
            if (kind == "Neurological") Neurology(region, row["values"]); else ExamGrid(kind, region, row["values"]);
        }
        foreach (var (region, dto) in regionRows)
        {
            if (!RegionExamTypes.ByKey.TryGetValue(region, out var type)) continue;
            var data = At(JsonSerializer.SerializeToNode(dto), "data");
            var values = new JsonObject();
            foreach (var property in RegionExamStore.Fields(type))
            {
                var value = At(data, property.Name);
                if (value is not JsonValue scalar) continue;
                if (property.GetCustomAttribute<RangeAttribute>() is { } range)
                    Number(values, data, property.Name, Convert.ToDecimal(range.Minimum), Convert.ToDecimal(range.Maximum));
                else if (property.PropertyType == typeof(bool?) && scalar.TryGetValue<bool>(out var flag)) values[property.Name] = flag;
                else if (property.GetCustomAttribute<ExamOptionsAttribute>() is { } options) Pick(values, data, property.Name, options.Options);
                else if (property.GetCustomAttribute<ExamLettersAttribute>() is { } letters)
                {
                    var recorded = Text(value);
                    if (recorded.Length > 0 && recorded.All(letters.Letters.Contains))
                        values[property.Name] = new string(letters.Letters.Where(recorded.Contains).ToArray());
                }
            }
            if (values.Count > (values.ContainsKey("ExamSide") ? 1 : 0)) Finding("Regional examination", region, null, values);
        }
        var fitness = new JsonObject();
        var exam = sections.GetValueOrDefault("3E");
        foreach (var key in new[] { "sitReach1","sitReach2","sitReach3","gripLeft1","gripLeft2","gripLeft3","gripRight1","gripRight2","gripRight3",
            "pushUps","curlUps","flexionEndurance","extensionEndurance","leftBridge","rightBridge" }) Number(fitness, exam, key, -30, 10000);
        Pick(fitness, exam, "armRaiseResult", "WNL", "Positive");
        Pick(fitness, exam, "kneeSquatResult", "WNL", "Positive");
        Finding("Fitness examination", null, null, fitness);
    }

    public JsonObject Build(JsonNode? consultation, IReadOnlyDictionary<string, JsonNode?> sections,
        IReadOnlyDictionary<string, object> regional, JsonNode? plan, IReadOnlySet<string> diagnosisCodes, IReadOnlySet<string> procedures,
        IReadOnlySet<string> locations)
    {
        var complaints = Complaints(consultation, locations);
        Examination(sections, regional);
        if (complaints.Count == 0 || findings.Count == 0)
            throw new ArgumentException("Save a consultation complaint with a symptom location or joint and at least one structured examination finding. You can also enter the diagnosis and plan manually.");
        var diagnoses = Rows(sections.GetValueOrDefault("4"), "diagnoses").Select(r => Text(r["code"]).ToUpperInvariant())
            .Where(diagnosisCodes.Contains).Distinct().ToArray();
        var outcomes = new JsonArray();
        foreach (var row in Rows(plan, "complaints"))
        {
            if (!aliases.TryGetValue(Text(row["id"]), out var id)) continue;
            var outcome = new JsonObject();
            Number(outcome, row, "arrival", 0, 10); Number(outcome, row, "departure", 0, 10);
            Pick(outcome, row, "status", "Active", "Monitoring", "Released");
            Pick(outcome, row, "adherence", "Complete", "Partially", "Not at all", "Not assigned");
            if (outcome.Count > 0) { outcome["complaintId"] = id; outcomes.Add(outcome); }
        }
        var services = new JsonArray();
        foreach (var row in Rows(plan, "services"))
        {
            var code = Text(row["code"]);
            if (!procedures.Contains(code)) continue;
            var service = new JsonObject { ["code"] = code };
            Pick(service, row, "status", "Planned", "Performed", "Deferred");
            foreach (var key in new[] { "minutes", "sets", "reps" }) Number(service, row, key, 0, 10000);
            var places = new JsonArray();
            foreach (var place in Rows(row, "locations"))
            {
                if (Choice(place["name"], locations) is not { } name) continue;
                var location = new JsonObject { ["name"] = name };
                Pick(location, place, "side", Sides);
                places.Add(location);
            }
            service["locations"] = places;
            if (row["complaintIds"] is JsonArray ids) service["complaintIds"] = JsonSerializer.SerializeToNode(
                ids.Select(id => aliases.GetValueOrDefault(Text(id))).Where(id => id != null).Distinct());
            services.Add(service);
        }
        return new JsonObject { ["complaints"] = complaints, ["examination"] = findings, ["confirmedDiagnoses"] = JsonSerializer.SerializeToNode(diagnoses),
            ["visitOutcomes"] = outcomes, ["selectedServices"] = services };
    }

    public bool RestoreComplaintLinks(JsonObject service)
    {
        if (service["complaintIds"] is not JsonArray ids || ids.Count == 0 || ids.Any(id => !originalIds.ContainsKey(Text(id)))) return false;
        service["complaintIds"] = JsonSerializer.SerializeToNode(ids.Select(id => originalIds[Text(id)]).Distinct().ToArray());
        return true;
    }
}
