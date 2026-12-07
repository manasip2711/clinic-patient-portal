using System.Text.Json;
using System.Globalization;
using ChiroPortal_Backend.Helpers;

namespace ChiroPortal_Backend.Services;

/// <summary>Preserves the colleague's table questionnaire keys and labels without mapping
/// them to the doctor's different regional questionnaire. Both formats remain readable.</summary>
public sealed class PatientQuestionnaireCatalog
{
    public JsonElement Data { get; }

    public PatientQuestionnaireCatalog(IWebHostEnvironment env)
    {
        using var doc = JsonDocument.Parse(File.ReadAllText(Path.Combine(env.ContentRootPath, "Config", "patientQuestionnaires.json")));
        Data = doc.RootElement.Clone();
    }

    public JsonElement Find(string kind) => Data.GetProperty(kind.ToLowerInvariant());

    public string? Validate(string kind, string json)
    {
        try
        {
            using var doc = JsonDocument.Parse(json);
            var root = doc.RootElement;
            // The patient Health Inventory sends pain scores, not the legacy Past/Current table.
            // Store that original payload so the doctor can read the exact scores and treatment requests.
            if (kind == "health" && root.ValueKind == JsonValueKind.Object && root.TryGetProperty("complaints", out _))
                return ValidateInventory(root);
            if (root.ValueKind != JsonValueKind.Object || !root.TryGetProperty("rows", out var rows) || rows.ValueKind != JsonValueKind.Object)
                return "Please complete the questionnaire before saving.";
            var definition = Find(kind);
            var expected = definition.GetProperty("rows").EnumerateArray().Select(r => r.GetProperty("key").GetString()!).ToHashSet();
            if (rows.EnumerateObject().Count() != expected.Count || rows.EnumerateObject().Any(p => !expected.Contains(p.Name)))
                return "The questionnaire has changed. Reload it and try again.";
            foreach (var key in expected)
            {
                if (!rows.TryGetProperty(key, out var row) || row.ValueKind != JsonValueKind.Object)
                    return "Please complete every questionnaire row.";
                var boolFields = kind == "health" ? new[] { "past", "current", "desireTreatment" } : new[] { "desireChange" };
                foreach (var field in boolFields)
                    if (!row.TryGetProperty(field, out var value) || value.ValueKind is not (JsonValueKind.True or JsonValueKind.False))
                        return "Please check the questionnaire answers.";
                if (kind == "fitness")
                {
                    if (!row.TryGetProperty("status", out var status) || status.ValueKind != JsonValueKind.String ||
                        !definition.GetProperty("statuses").EnumerateArray().Any(s => s.GetString() == status.GetString()))
                        return "Please choose a valid problem status.";
                    if (row.TryGetProperty("text", out var text) && (text.ValueKind != JsonValueKind.String || text.GetString()!.Length > 2000))
                        return "Please shorten the additional answer.";
                }
            }
            if (root.TryGetProperty("otherComplaints", out var notes) && (notes.ValueKind != JsonValueKind.String || notes.GetString()!.Length > 2000))
                return "Please shorten the other complaints to 2,000 characters.";
            return null;
        }
        catch (JsonException) { return "We could not read your answers. Please try again."; }
    }

    private string? ValidateInventory(JsonElement root)
    {
        if (!root.TryGetProperty("inventoryDate", out var date) || date.ValueKind != JsonValueKind.String ||
            !DateOnly.TryParseExact(date.GetString(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var inventoryDate) ||
            // +1 day: the page fills in "today" from the patient's own computer clock, which can be a day
            // ahead of clinic (Central) time when that computer is set to a later timezone.
            inventoryDate > DateOnly.FromDateTime(DateTimeHelper.GetCentralTime()).AddDays(1))
            return "Please check the inventory date. It cannot be in the future.";

        var complaints = root.GetProperty("complaints");
        var expected = Find("health").GetProperty("rows").EnumerateArray().Select(r => r.GetProperty("key").GetString()!).ToHashSet();
        if (complaints.ValueKind != JsonValueKind.Object || complaints.EnumerateObject().Count() != expected.Count ||
            complaints.EnumerateObject().Any(p => !expected.Contains(p.Name)))
            return "Please complete every health inventory area. Reload the page if the questionnaire has changed.";
        foreach (var key in expected)
        {
            if (!complaints.TryGetProperty(key, out var row) || row.ValueKind != JsonValueKind.Object)
                return "Please complete every health inventory area.";
            foreach (var field in new[] { "leftPain", "rightPain" })
                if (!row.TryGetProperty(field, out var pain) || pain.ValueKind != JsonValueKind.Number ||
                    !pain.TryGetInt32(out var score) || score is < 0 or > 10)
                    return "Please choose whole-number pain scores from 0 to 10.";
            if (!row.TryGetProperty("desireTreatment", out var treatment) ||
                !(treatment.ValueKind is JsonValueKind.True or JsonValueKind.False ||
                  treatment.ValueKind == JsonValueKind.Number && treatment.TryGetInt32(out var flag) && flag is 0 or 1))
                return "Please check the treatment requests.";
        }
        if (root.TryGetProperty("notes", out var notes) && (notes.ValueKind != JsonValueKind.String || notes.GetString()!.Length > 2000))
            return "Please shorten the additional notes to 2,000 characters.";

        // OPQRST answers (optional): { "neckPain": { "when": "...", "worse": ["Sitting"], ... }, ... }
        // Only known body areas; every answer is short text or a short list of short texts.
        if (root.TryGetProperty("opqrst", out var opqrst) && opqrst.ValueKind != JsonValueKind.Null)
        {
            if (opqrst.ValueKind != JsonValueKind.Object || opqrst.EnumerateObject().Count() > expected.Count)
                return "Please check your answers about your pain.";
            foreach (var area in opqrst.EnumerateObject())
            {
                if (!expected.Contains(area.Name) || area.Value.ValueKind != JsonValueKind.Object || area.Value.EnumerateObject().Count() > 20)
                    return "Please check your answers about your pain.";
                foreach (var answer in area.Value.EnumerateObject())
                {
                    var ok = answer.Value.ValueKind switch
                    {
                        JsonValueKind.String => answer.Value.GetString()!.Length <= 300,
                        JsonValueKind.Array => answer.Value.GetArrayLength() <= 20 && answer.Value.EnumerateArray()
                            .All(item => item.ValueKind == JsonValueKind.String && item.GetString()!.Length <= 60),
                        _ => false
                    };
                    if (!ok) return "Please check your answers about your pain.";
                }
            }
        }
        return null;
    }
}
