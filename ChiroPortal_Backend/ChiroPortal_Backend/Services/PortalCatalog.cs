using System.Globalization;
using System.Text.Json;

namespace ChiroPortal_Backend.Services;

public sealed class PortalCatalog
{
    public JsonElement Data { get; }
    public PortalCatalog(IWebHostEnvironment env)
    {
        using var doc = JsonDocument.Parse(File.ReadAllText(Path.Combine(env.ContentRootPath, "Config", "portalCatalog.json")));
        Data = doc.RootElement.Clone();
    }
    public JsonElement? Find(string kind) => Data.GetProperty("forms").EnumerateArray()
        .Where(x => x.GetProperty("kind").GetString() == kind).Select(x => (JsonElement?)x).FirstOrDefault();
    public string? Validate(string kind, Dictionary<string, string> answers, bool submit)
    {
        var definition = Find(kind);
        if (definition == null) return "Unknown questionnaire.";
        var fields = definition.Value.GetProperty("sections").EnumerateArray().SelectMany(s => s.GetProperty("fields").EnumerateArray()).ToList();
        var ids = fields.Select(f => f.GetProperty("id").GetString()!).ToHashSet();
        if (answers.Count > 1000 || answers.Keys.Any(k => !ids.Contains(k))) return "An unrecognized field was submitted.";
        foreach (var f in fields)
        {
            string id = f.GetProperty("id").GetString()!, label = f.GetProperty("label").GetString()!;
            answers.TryGetValue(id, out var value);
            if (string.IsNullOrWhiteSpace(value))
            {
                if (submit && f.GetProperty("required").GetBoolean()) return "Please complete: " + label;
                continue;
            }
            if (value.Length > 4000) return "Please shorten: " + label;
            var type = f.GetProperty("type").GetString();
            if (type == "choice" && !f.GetProperty("options").EnumerateArray().Any(o => o.GetProperty("value").GetString() == value)) return "Please choose a valid answer for: " + label;
            if (type == "number")
            {
                if (!double.TryParse(value, NumberStyles.Float, CultureInfo.InvariantCulture, out var n) || !double.IsFinite(n)) return "Please enter a number for: " + label;
                if (f.TryGetProperty("min", out var min) && n < min.GetDouble() || f.TryGetProperty("max", out var max) && n > max.GetDouble()) return "Please check the range for: " + label;
                if (f.TryGetProperty("step", out var step) && step.GetDouble() == 1 && n != Math.Truncate(n)) return "Please enter a whole number for: " + label;
            }
            if (type == "date" && !DateOnly.TryParseExact(value, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out _)) return "Please check the date for: " + label;
            if (type == "time" && !TimeOnly.TryParse(value, CultureInfo.InvariantCulture, out _)) return "Please check the time for: " + label;
        }
        return null;
    }
    public static Dictionary<string, string> ReadAnswers(string json) => JsonSerializer.Deserialize<Dictionary<string, string>>(json) ?? [];
}
