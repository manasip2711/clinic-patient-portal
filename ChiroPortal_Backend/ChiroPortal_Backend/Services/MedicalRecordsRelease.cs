using System.Buffers.Binary;
using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json.Nodes;

namespace ChiroPortal_Backend.Services;

/// <summary>Signs an exact release in the existing History JSON. Fax fields are a manual log, never a transmission.</summary>
public static class MedicalRecordsRelease
{
    public sealed record Patient(string Name, string DateOfBirth, string Phone);
    private static readonly string[] RecordTypes = ["Clinical records", "Films / CD — MRI, X-rays, CT scans, ultrasound or other diagnostic testing", "Reports only — MRI, X-rays, CT scans, ultrasound or other diagnostic testing", "Laboratory reports — blood, urine, saliva, etc."];
    private static readonly string[] RecipientTypes = ["Physician", "Patient", "Attorney", "Insurance company", "Imaging center"];
    private static readonly string[] FaxStatuses = ["Draft", "Ready to fax", "Faxed", "Failed", "Received"];
    private const string Authorization = "I hereby authorize the release of the records selected above to Demo Chiropractic Clinic at the address below.";
    private static string Text(JsonNode? node) => node is JsonValue v && v.TryGetValue<string>(out var text) ? text.Trim() : "";
    private static bool Flag(JsonNode? node) => node is JsonValue v && v.TryGetValue<bool>(out var flag) && flag;
    private static string Limited(JsonNode? node, int max, string label)
    {
        var text = Text(node);
        if (text.Length > max) throw new ArgumentException(label + " is too long.");
        return text;
    }
    private static string Fingerprint(JsonObject document) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(document.ToJsonString())));
    private static JsonObject Document(JsonObject release, Patient patient)
    {
        string letterDate = Text(release["letterDate"]), type = Text(release["recipientType"]);
        if (!DateOnly.TryParseExact(letterDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out _)) throw new ArgumentException("Choose a valid letter date before signing the release.");
        if (!RecipientTypes.Contains(type)) throw new ArgumentException("Choose a valid records recipient type.");
        var recipient = release["recipient"] as JsonObject ?? new JsonObject();
        var name = Limited(recipient["name"], 160, "Recipient name");
        if (name.Length == 0) throw new ArgumentException("Choose or enter the physician / recipient before signing the release.");
        var chosen = release["records"] as JsonArray ?? new JsonArray();
        if (chosen.Any(node => !RecordTypes.Contains(Text(node)))) throw new ArgumentException("Choose a valid record type.");
        var records = new JsonArray(RecordTypes.Where(type => chosen.Any(node => Text(node) == type)).Select(type => (JsonNode?)JsonValue.Create(type)).ToArray());
        var other1 = Limited(release["other1"], 500, "Other records");
        var other2 = Limited(release["other2"], 500, "Other records");
        if (records.Count == 0 && other1.Length == 0 && other2.Length == 0) throw new ArgumentException("Select at least one record type before signing the release.");
        return new JsonObject {
            ["version"] = "2026-11-v1", ["letterDate"] = letterDate, ["recipientType"] = type,
            ["recipient"] = new JsonObject { ["name"] = name, ["organization"] = Limited(recipient["organization"], 200, "Organization"), ["phone"] = Limited(recipient["phone"], 40, "Phone"), ["fax"] = Limited(recipient["fax"], 80, "Fax"), ["address"] = Limited(recipient["address"], 1000, "Address") },
            ["records"] = records, ["other1"] = other1, ["other2"] = other2,
            ["patient"] = new JsonObject { ["name"] = patient.Name, ["dateOfBirth"] = patient.DateOfBirth, ["phone"] = patient.Phone },
            ["clinic"] = new JsonObject { ["name"] = "Demo Chiropractic Clinic", ["address"] = "123 Main Street, Springfield, TX 75000", ["phone"] = "555-010-0100", ["fax"] = "555-010-0101" }, ["authorization"] = Authorization
        };
    }
    private static void ValidateDrawing(string image)
    {
        const string prefix = "data:image/png;base64,";
        if (!image.StartsWith(prefix, StringComparison.Ordinal) || image.Length > 140_000) throw new ArgumentException("Draw the signature again; a PNG signature under 100 KB is required.");
        byte[] bytes;
        try { bytes = Convert.FromBase64String(image[prefix.Length..]); }
        catch (FormatException) { throw new ArgumentException("The drawn signature is invalid. Draw it again."); }
        ReadOnlySpan<byte> png = [137, 80, 78, 71, 13, 10, 26, 10];
        if (bytes.Length < 100 || bytes.Length > 100_000 || !bytes.AsSpan(0, 8).SequenceEqual(png)
            || Encoding.ASCII.GetString(bytes, 12, 4) != "IHDR" || BinaryPrimitives.ReadInt32BigEndian(bytes.AsSpan(16, 4)) != 720 || BinaryPrimitives.ReadInt32BigEndian(bytes.AsSpan(20, 4)) != 180)
            throw new ArgumentException("The drawn signature is invalid. Draw it again in the signature box.");
    }
    public static string PrepareHistory(string json, string? previousJson, Patient patient, int doctorId)
    {
        var history = JsonNode.Parse(json) as JsonObject ?? throw new ArgumentException("History must be an object.");
        var previous = string.IsNullOrWhiteSpace(previousJson) ? new JsonObject() : JsonNode.Parse(previousJson) as JsonObject ?? new JsonObject();
        var oldRelease = previous["recordsRelease"] as JsonObject;
        var oldSignature = oldRelease?["signature"] as JsonObject;
        var release = history["recordsRelease"] as JsonObject;
        var signature = release?["signature"] as JsonObject;
        // Never trust a client-supplied archive of previously signed releases.
        var archive = previous["recordsReleaseArchive"]?.DeepClone() as JsonArray ?? new JsonArray();
        history["recordsReleaseArchive"] = archive;
        if (release != null)
        {
            if (signature != null)
            {
                if (!Flag(history["addRecordsRelease"])) throw new ArgumentException("Enable the records release before capturing its signature.");
                var document = Document(release, patient);
                if (Flag(signature["requested"]))
                {
                    var mode = Text(signature["mode"]);
                    var signedName = Limited(signature["signedName"], 160, "Patient signature name");
                    if (mode is not ("typed" or "drawn") || signedName.Length < 2 || !Flag(signature["acknowledged"])) throw new ArgumentException("The patient must enter their full name and confirm the new release authorization.");
                    var image = Text(signature["imageDataUrl"]);
                    if (mode == "drawn") ValidateDrawing(image);
                    signature = new JsonObject { ["mode"] = mode, ["signedName"] = signedName, ["imageDataUrl"] = mode == "drawn" ? image : null,
                        ["acknowledged"] = true, ["signedAtUtc"] = DateTime.UtcNow.ToString("O"), ["recordedByDoctorId"] = doctorId,
                        ["documentHash"] = Fingerprint(document), ["document"] = document };
                    release["signature"] = signature;
                }
                else
                {
                    if (oldSignature == null || !JsonNode.DeepEquals(signature, oldSignature)) throw new ArgumentException("Capture a fresh signature for this release; saved signature details cannot be changed.");
                    if (Text(oldSignature["documentHash"]) != Fingerprint(document)) throw new ArgumentException("This release changed after signing. Create a revised release and obtain a fresh signature.");
                    release["signature"] = oldSignature.DeepClone();
                }
            }
            var status = Text(release["faxStatus"]);
            if (status.Length == 0) status = "Draft";
            if (!FaxStatuses.Contains(status)) throw new ArgumentException("Choose a valid manual fax status.");
            if (status != "Draft" && signature == null) throw new ArgumentException("Save a freshly signed release before recording a fax outcome.");
            if (status is "Faxed" or "Failed" or "Received")
            {
                if (!DateOnly.TryParseExact(Text(release["faxDate"]), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out _)) throw new ArgumentException("Enter the fax / status date for this manual fax outcome.");
                if (status == "Faxed" && Text(release["recipient"]?["fax"]).Length == 0) throw new ArgumentException("Enter the recipient fax number on a revised signed release before marking it faxed.");
            }
            release["faxStatus"] = status; release["faxDeliveryMode"] = "manual";
            Limited(release["faxNotes"], 4000, "Fax notes");
        }
        if (oldSignature != null && !JsonNode.DeepEquals(oldSignature, release?["signature"])) archive.Add(oldRelease!.DeepClone());
        var result = history.ToJsonString();
        if (result.Length > 400_000) throw new ArgumentException("This History section is too large to save with its retained signed releases. Contact support to archive earlier releases.");
        return result;
    }
}
