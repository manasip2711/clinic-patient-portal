using System.Net;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.Extensions.Configuration;
using ChiroPortal_Backend.Services;

// Regression check at the HTTP boundary, with synthetic chart data and an in-process provider.
var http = new RecordingProvider();
var settings = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
{
    ["TreatmentPlanAiEnabled"] = "true", ["TreatmentPlanAiEndpoint"] = "https://test.openai.azure.com",
    ["TreatmentPlanAiApiKey"] = "test-only"
}).Build();
var fields = new SuggestionExamFields(new() { ["Neck"] = ["neckPain"] }, new()
{
    ["Cervical spine"] = new(["SCM musculature"], ["Flexion"], ["Foraminal compression"], ["Biceps (C5)"], [])
});
var service = new TreatmentSuggestionService(new HttpClient(http), settings, fields);
var consultation = JsonNode.Parse("""{"complaints":[{"uid":"PRIVATE-chart-id","title":"Left neck pain","misc":"PRIVATE-name or age"}]}""");
var sections = new Dictionary<string, JsonNode?>
{
    ["1"] = JsonNode.Parse("""{"name":"PRIVATE-history","age":27}"""),
    ["3C"] = JsonNode.Parse("""{"report1":{"Flexion":{"deg":42,"pain":"Yes","note":"PRIVATE-exam"},"PRIVATE-key":{"deg":90}}}"""),
    ["3D"] = JsonNode.Parse("""{"orthopedic":{"cervical":{"Foraminal compression":{"Left":"N"}}}}"""),
    ["4"] = JsonNode.Parse("""{"diagnoses":[{"code":"M54.2","description":"PRIVATE-diagnosis-note"}],"confirmedBy":"PRIVATE-signer","aiDraft":{"text":"PRIVATE-old-draft"}}""")
};
var plan = JsonNode.Parse("""{"complaints":[{"id":"PRIVATE-chart-id","departure":3,"progress":"PRIVATE-progress"}],"services":[{"code":"97110","status":"Planned","minutes":12,"reason":"PRIVATE-rationale","locations":[{"name":"PRIVATE-place"}]}]}""");
var regional = new Dictionary<string, object>
{
    ["hand"] = new { encounterId = 234567, data = new { ExamSide = "Left", ThumbFlexionStrength = 3, Comments = "PRIVATE-comment" } }
};
var catalog = new DiagnosisCatalog([new("M54.2", "Cervicalgia", "Cervical", "Neck")], []);
Task<object> Suggest() => service.Request(234567, consultation, sections, regional, plan,
    catalog, new Dictionary<string, string> { ["97110"] = "Therapeutic exercise" }, default);
Check(service.Enabled, "Azure suggestions must be available with the endpoint and key and no model setting.");
var result = JsonSerializer.SerializeToNode(await Suggest(), JsonSerializerOptions.Web)!;
Check((string?)http.Payload!["model"] == "auto", "An omitted Azure model setting must send auto.");
var clinical = JsonNode.Parse((string)http.Payload!["input"]!)!["clinical"]!;
Check(!http.Payload.ToJsonString().Contains("PRIVATE") && !http.Payload.ToJsonString().Contains("234567") &&
    !clinical.ToJsonString().Contains("\"age\""), "Identifiers, raw notes and History must stay out of provider requests.");
Check((string?)clinical["complaints"]![0]!["location"] == "Neck" && (string?)clinical["complaints"]![0]!["side"] == "Left" &&
    clinical["examination"]!.ToJsonString().Contains("ThumbFlexionStrength") && clinical["examination"]!.ToJsonString().Contains("Foraminal compression"),
    "The selected complaint and structured examination findings must be available.");
Check((string?)clinical["confirmedDiagnoses"]![0] == "M54.2" && (string?)clinical["selectedServices"]![0]!["code"] == "97110" &&
    (int?)clinical["visitOutcomes"]![0]!["departure"] == 3, "Confirmed diagnoses and recovery information must be available.");
Check((string?)result["services"]![0]!["complaintIds"]![0] == "PRIVATE-chart-id", "Restore the complaint link only inside the portal.");
foreach (var (setting, expected) in new[] { ("  ", "auto"), (" AUTO ", "auto"), ("clinic-deployment", "clinic-deployment") })
{
    settings["TreatmentPlanAiModel"] = setting;
    Check(service.Enabled, "Both Azure Auto and explicitly configured deployments must be available.");
    await Suggest();
    Check((string?)http.Payload!["model"] == expected, "Unexpected model selection.");
}
settings["TreatmentPlanAiModel"] = null;
http.Status = HttpStatusCode.NotFound;
var previousRequests = http.Requests;
try { await Suggest(); throw new InvalidOperationException("Unavailable Azure Auto should report a provider error."); }
catch (TreatmentProviderException e)
{
    Check(e.Status == 503 && e.Message.Contains("automatic model routing") && !e.Message.Contains("PRIVATE"),
        "Report Auto unavailability without exposing provider details or requesting the client's deployment name.");
}
Check(http.Requests == previousRequests + 1, "An unavailable Azure route must not trigger additional requests with chart data.");
settings["TreatmentPlanAiApiKey"] = "";
Check(!service.Enabled, "Azure Auto must still require the server's API key.");
settings["TreatmentPlanAiApiKey"] = "test-only";
settings["TreatmentPlanAiEndpoint"] = "https://api.openai.com";
Check(!service.Enabled, "Azure's automatic default belongs only to Azure endpoints.");
settings["TreatmentPlanAiModel"] = "explicit-model";
Check(service.Enabled, "Explicit model configuration remains available for the public OpenAI endpoint.");
Console.WriteLine("Diagnosis suggestion privacy, Azure Auto and explicit model checks passed.");

static void Check(bool ok, string message) { if (!ok) throw new InvalidOperationException(message); }

sealed class RecordingProvider : HttpMessageHandler
{
    public JsonObject? Payload { get; private set; }
    public HttpStatusCode Status { get; set; } = HttpStatusCode.OK;
    public int Requests { get; private set; }
    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
    {
        Requests++;
        Payload = JsonNode.Parse(await request.Content!.ReadAsStringAsync(ct))!.AsObject();
        if (request.RequestUri?.AbsoluteUri != "https://test.openai.azure.com/openai/v1/responses" ||
            !request.Headers.Contains("api-key") || request.Headers.Authorization != null || (bool?)Payload["store"] != false)
            throw new InvalidOperationException("Unexpected Azure endpoint, authentication or storage configuration.");
        if (Status != HttpStatusCode.OK)
            return new HttpResponseMessage(Status) { Content = new StringContent("""{"error":{"code":"DeploymentNotFound","message":"PRIVATE-provider-detail"}}""", Encoding.UTF8, "application/json") };
        var suggestions = """{"diagnoses":[],"services":[{"code":"97110","location":"Neck","side":"Left","status":"Suggested","minutes":null,"sets":null,"reps":null,"reason":"Synthetic","findings":"Synthetic","complaintIds":["C1"]}]}""";
        var body = JsonSerializer.Serialize(new { status = "completed", output = new[] { new { type = "message", content = new[] { new { type = "output_text", text = suggestions } } } } });
        return new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(body, Encoding.UTF8, "application/json") };
    }
}
