using System.Globalization;
using System.Text.Json.Nodes;
using Microsoft.EntityFrameworkCore;
using ChiroPortal_Backend.Data;
using ChiroPortal_Backend.Models;

namespace ChiroPortal_Backend.Services;

public static class TreatmentPlanStore
{
    public const string Format = "visit-plan-v1";
    public const string ReportKind = "visit-treatment-plan";
    private static readonly string[] SignatureFields = ["signedAtUtc", "signedBy", "releasedReportId", "signedVersion"];

    public static bool SameContent(JsonObject current, JsonObject incoming)
    {
        var saved = current.DeepClone().AsObject();
        var proposed = incoming.DeepClone().AsObject();
        foreach (var key in SignatureFields)
        {
            saved.Remove(key);
            proposed.Remove(key);
        }
        return JsonNode.DeepEquals(saved, proposed);
    }

    public static async Task<JsonObject> Read(AppDbContext db, ChartSection row)
    {
        var plan = JsonNode.Parse(row.DataJson)!.AsObject();
        if (Value(plan, "format") != Format) return plan;
        var services = await db.TreatmentPlanServices.AsNoTracking().Include(s => s.Locations)
            .Where(s => s.ChartSectionId == row.Id).OrderBy(s => s.Position).ToListAsync();
        plan["services"] = new JsonArray(services.Select(ServiceJson).ToArray());
        return plan;
    }

    private static JsonNode ServiceJson(TreatmentPlanService service)
    {
        var line = JsonNode.Parse(service.DetailsJson)!.AsObject();
        line["code"] = service.ProcedureCode;
        line["price"] = service.Price.ToString("0.00", CultureInfo.InvariantCulture);
        line["locations"] = new JsonArray(service.Locations.OrderBy(l => l.Position)
            .Select(l => (JsonNode)new JsonObject { ["name"] = l.Location, ["side"] = l.Direction }).ToArray());
        return line;
    }

    public static string Value(JsonNode? node, string key) => node?[key]?.ToString().Trim() ?? "";
    public static IEnumerable<JsonObject> Items(JsonNode node, string key) =>
        node[key] is JsonArray items ? items.OfType<JsonObject>() : [];

    private static decimal Number(JsonNode row, string key, decimal max, bool optional = true, bool integer = false)
    {
        var raw = Value(row, key);
        if (optional && raw == "") return 0;
        if (!decimal.TryParse(raw, NumberStyles.AllowDecimalPoint, CultureInfo.InvariantCulture, out var value)
            || value < 0 || value > max || integer && decimal.Truncate(value) != value)
            throw new ArgumentException($"Enter a valid {key} between 0 and {max}.");
        return value;
    }

    public static async Task Prepare(AppDbContext db, ChartSection row, JsonObject plan, int visitNumber)
    {
        if (Value(plan, "format") != Format || plan["services"] is not JsonArray services || services.Count > 100)
            throw new ArgumentException("Use the visit treatment plan and enter up to 100 service rows.");
        if (plan["complaints"] is not JsonArray complaints || complaints.Count > 100)
            throw new ArgumentException("Review the complaints for this visit.");
        var complaintIds = new HashSet<string>();
        foreach (var item in complaints)
        {
            if (item is not JsonObject c || Value(c, "id") == "" || !complaintIds.Add(Value(c, "id")))
                throw new ArgumentException("Each complaint needs its own identifier.");
            Number(c, "arrival", 10, integer: true); Number(c, "departure", 10, integer: true);
            if (Value(c, "adherence") is "Partially" or "Not at all" && Value(c, "adherenceReason") == "")
                throw new ArgumentException("Enter the reason for partial or missed home care.");
        }
        var catalog = await db.TreatmentProcedures.AsNoTracking().ToDictionaryAsync(p => p.Code);
        if (plan["course"] != null)
        {
            if (plan["course"] is not JsonObject course)
                throw new ArgumentException("Review the stages of care.");
            var active = TreatmentPlanCourse.Validate(course, visitNumber);
            if (active == null && services.Count != 0)
                throw new ArgumentException("Add or extend a stage to schedule services for this visit.");
            plan["frequency"] = TreatmentPlanCourse.Frequency(active);
            foreach (var stage in Items(course, "stages"))
            {
                var scheduled = (JsonArray)stage["services"]!;
                if (scheduled.Count == 0) continue;
                var templates = PrepareLines(row, scheduled, complaintIds, catalog);
                stage["services"] = new JsonArray(templates.Select(ServiceJson).ToArray());
            }
        }
        var replacements = PrepareLines(row, services, complaintIds, catalog);
        // Signature and release metadata can only come from the sign-and-share endpoint.
        foreach (var key in SignatureFields) plan.Remove(key);
        if (row.Id != 0) db.TreatmentPlanServices.RemoveRange(await db.TreatmentPlanServices.Where(s => s.ChartSectionId == row.Id).ToListAsync());
        db.TreatmentPlanServices.AddRange(replacements);
        plan.Remove("services");
        row.DataJson = plan.ToJsonString();
    }

    private static List<TreatmentPlanService> PrepareLines(ChartSection row, JsonArray services,
        HashSet<string> complaintIds, Dictionary<string, TreatmentProcedure> catalog)
    {
        var replacements = new List<TreatmentPlanService>();
        var ids = new HashSet<string>();
        foreach (var item in services)
        {
            if (item is not JsonObject line || !ids.Add(Value(line, "id")) || Value(line, "id") == ""
                || !catalog.TryGetValue(Value(line, "code"), out var procedure))
                throw new ArgumentException("Choose a catalog procedure for each service.");
            if (Value(line, "status") is not ("Planned" or "Performed" or "Deferred"))
                throw new ArgumentException("Choose a service status.");
            if (Value(line, "reportName").Length > 200 || Value(line, "combinationCode").Length > 60)
                throw new ArgumentException("Shorten the patient report name or the combination name.");
            if (line["complaintIds"] is not JsonArray links || links.Any(id => !complaintIds.Contains(id?.ToString() ?? "")))
                throw new ArgumentException("A linked complaint is missing from this plan.");
            var price = Number(line, "price", 9999999999.99m, optional: false);
            if (decimal.Round(price, 2) != price) throw new ArgumentException("Enter a price with up to two decimal places.");
            Number(line, "minutes", 1440); Number(line, "sets", 1000, integer: true); Number(line, "reps", 10000, integer: true); Number(line, "weight", 10000);
            Number(line, "repeat", 1000, integer: true);
            if (Value(line, "program").Length > 160) throw new ArgumentException("Shorten the IDD program.");
            if (line["locations"] is not JsonArray locations || locations.Count > 50)
                throw new ArgumentException("Use up to 50 locations per service.");
            var service = new TreatmentPlanService { ChartSection = row, Position = replacements.Count, ProcedureCode = procedure.Code, Price = price };
            foreach (var location in locations)
            {
                if (location is not JsonObject loc || Value(loc,"name").Length > 160 || Value(loc,"side") is not ("" or "Left" or "Right" or "Bilateral"))
                    throw new ArgumentException("Check the service location and side.");
                service.Locations.Add(new() { Position = service.Locations.Count, Location = Value(loc, "name"), Direction = Value(loc, "side") });
            }
            var details = line.DeepClone().AsObject();
            details.Remove("code"); details.Remove("price"); details.Remove("locations");
            details["name"] = procedure.Name;
            service.DetailsJson = details.ToJsonString();
            replacements.Add(service);
        }
        return replacements;
    }

    public static string ReportName(string code, string name) => code switch
    {
        "98940" or "98941" or "98942" => "Spinal adjustment",
        "98943" => "Joint adjustment outside the spine",
        "97010" => "Cold or heat pack",
        "97012" => "Traction treatment",
        "97014" or "G0283" => "Electrical muscle stimulation",
        "97035" => "Ultrasound therapy",
        "97110" => "Guided exercise",
        "97112" => "Movement and coordination training",
        "97116" => "Walking practice",
        "97122" => "Hands-on traction treatment",
        "97140" => "Hands-on therapy",
        "97150" => "Group exercise",
        "97530" => "Activity training",
        "97535" => "Practice with daily activities",
        "97703" => "Check of your support device",
        "97760" => "Support device assessment and training",
        "99002" => "Fitting for a support device",
        "99080" => "Written clinical report",
        "99090" => "Review of clinical information",
        "99201" or "99202" or "99203" or "99204" or "99205" => "Initial exam",
        "99211" or "99212" or "99213" or "99214" or "99215" => "Office visit",
        "99384" or "99385" or "99386" or "99387" or "99394" or "99395" or "99396" => "Preventive visit",
        "99442" => "Consultation with the doctor",
        _ => name
    };

    public static List<ReportSection> ReportSections(JsonObject plan)
    {
        var sections = new List<ReportSection>();
        var services = Items(plan, "services").ToList();
        foreach (var (status, heading) in new[] { ("Performed", "Care you received"), ("Planned", "Planned services"), ("Deferred", "Postponed services") })
        {
            var lines = services.Where(s => Value(s, "status") == status).Select(s =>
            {
                var name = Value(s, "reportName");
                if (name.Length == 0) name = ReportName(Value(s, "code"), Value(s, "name"));
                var areas = Items(s, "locations").Where(l => Value(l, "name") != "").Select(l =>
                {
                    var recorded = Value(l, "name");
                    var area = recorded.ToLowerInvariant() switch
                    {
                        "tmj" => "Jaw joint", "cervical spine" => "Neck",
                        "thoracic spine" => "Mid back", "lumbar spine" => "Lower back",
                        _ => recorded
                    };
                    var side = Value(l, "side");
                    if (side == "Bilateral") side = "both sides";
                    return side == "" ? area : area + " (" + side.ToLowerInvariant() + ")";
                }).Distinct(StringComparer.OrdinalIgnoreCase);
                var locations = string.Join(", ", areas);
                return locations.Length == 0 ? name : name + " — " + locations;
            }).ToList();
            if (lines.Count > 0) sections.Add(new(heading, lines));
        }
        if (Value(plan, "homeCare") is { Length: > 0 } homeCare) sections.Add(new("Home care", [homeCare]));
        var followUp = new List<string>();
        if (Value(plan, "frequency") is { Length: > 0 } frequency) followUp.Add("Visit frequency: " + frequency);
        if (Value(plan, "nextReview") is { Length: > 0 } review)
            followUp.Add("Next review: " + (DateOnly.TryParseExact(review, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var day)
                ? day.ToString("MMMM d, yyyy", CultureInfo.InvariantCulture) : review));
        if (followUp.Count > 0) sections.Add(new("Follow-up", followUp));
        return sections;
    }
}
