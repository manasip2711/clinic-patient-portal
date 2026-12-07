using System.Globalization;
using System.Text.Json.Nodes;

namespace ChiroPortal_Backend.Services;

internal static class TreatmentPlanCourse
{
    private static string Text(JsonObject row, string key) => TreatmentPlanStore.Value(row, key);

    private static int Positive(JsonObject row, string key, int limit, string label, bool optional = false)
    {
        var text = Text(row, key);
        if (optional && text == "") return 0;
        if (int.TryParse(text, NumberStyles.None, CultureInfo.InvariantCulture, out int value) && value >= 1 && value <= limit)
            return value;
        throw new ArgumentException($"Enter a whole number from 1 to {limit} for {label}.");
    }

    internal static JsonObject? Validate(JsonObject course, int visitNumber)
    {
        var first = Positive(course, "startVisit", int.MaxValue, "the first visit");
        if (first > visitNumber || !DateOnly.TryParseExact(Text(course, "startDate"), "yyyy-MM-dd", CultureInfo.InvariantCulture,
            DateTimeStyles.None, out _)) throw new ArgumentException("Check the first visit and the treatment start date.");
        if (course["stages"] is not JsonArray stages || stages.Count == 0)
            throw new ArgumentException("Add a stage of care.");
        var ids = new HashSet<string>();
        JsonObject? active = null;
        long nextVisit = first;
        foreach (var item in stages)
        {
            if (item is not JsonObject stage || Text(stage, "id").Length is 0 or > 100 || !ids.Add(Text(stage, "id"))
                || Text(stage, "name").Length is 0 or > 120)
                throw new ArgumentException("Give each stage a name and a distinct identifier.");
            var visits = Positive(stage, "visits", 999, "planned visits");
            Positive(stage, "times", 999, "visit frequency", true);
            Positive(stage, "length", 999, "duration", true);
            if (Text(stage, "per") is not ("week" or "month" or "day") || Text(stage, "unit") is not ("weeks" or "months"))
                throw new ArgumentException("Choose the frequency and duration units for each stage.");
            if (stage["services"] is not JsonArray lines || lines.Count > 100)
                throw new ArgumentException("A stage can contain up to 100 services.");
            if (visitNumber >= nextVisit && visitNumber < nextVisit + visits)
            {
                active = stage;
                if (lines.Count != 0) throw new ArgumentException("Save the current stage's services with this visit.");
            }
            nextVisit += visits;
        }
        if (Text(course, "activeId") != (active == null ? "" : Text(active, "id")))
            throw new ArgumentException("The stage for this visit changed. Reload the visit and review the schedule.");
        return active;
    }

    internal static string Frequency(JsonObject? stage) => stage == null ? "" :
        Text(stage, "times") is { Length: > 0 } times ? times + " per " + Text(stage, "per") : Text(stage, "frequencyNote");
}
