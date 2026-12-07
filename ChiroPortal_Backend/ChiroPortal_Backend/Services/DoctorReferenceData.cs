using System.Text.Json;

namespace ChiroPortal_Backend.Services;

/// <summary>
/// SubBody retains the chart's original API field name for the workbook's preferred Body.
/// </summary>
public sealed record DiagnosisCodeItem(string Code, string Description, string Group, string? SubBody = null, string? BodyPart = null, string? Side = null, string? Condition = null, bool Medicare = false, string? Region = null);
public sealed record ReferralDoctorItem(string Name, string Organization, string Specialty, string Phone, string Fax, string Address, string Group);

/// <summary>
/// Reference lists used by the doctor portal.
/// </summary>
public sealed class DoctorReferenceData
{
    private static readonly JsonSerializerOptions Options = new() { PropertyNameCaseInsensitive = true };

    private readonly DiagnosisWorkbook workbook;
    public DiagnosisCatalog Diagnoses => workbook.Current;
    public IReadOnlyList<ReferralDoctorItem> ReferralDoctors { get; }

    public DoctorReferenceData(IWebHostEnvironment env, IConfiguration configuration, ILogger<DoctorReferenceData> logger)
    {
        var folder = Path.Combine(env.ContentRootPath, "Config", "doctorReference");
        var path = configuration["DiagnosisWorkbookPath"] ?? Path.Combine(folder, "Excel", "DiagnosisCodes.xlsx");
        workbook = new DiagnosisWorkbook(Path.GetFullPath(path, env.ContentRootPath), logger);
        ReferralDoctors = Read<ReferralDoctorItem>(folder, "referralDoctors.json");
    }

    private static List<T> Read<T>(string folder, string file)
    {
        var path = Path.Combine(folder, file);
        if (!File.Exists(path)) return [];
        return JsonSerializer.Deserialize<List<T>>(File.ReadAllText(path), Options) ?? [];
    }

    /// <summary>Search the full ICD-10 list by code or by words in the description.</summary>
    public List<DiagnosisCodeItem> SearchFullList(string? query, int take = 30)
    {
        var words = (query ?? "").Trim().Split(' ', StringSplitOptions.RemoveEmptyEntries);
        if (words.Length == 0) return [];
        var catalog = Diagnoses;
        return catalog.ShortList.Concat(catalog.FullList).DistinctBy(item => item.Code, StringComparer.OrdinalIgnoreCase)
            .Where(item => words.All(word => item.Code.Contains(word, StringComparison.OrdinalIgnoreCase) || item.Description.Contains(word, StringComparison.OrdinalIgnoreCase)))
            .OrderBy(item => item.Code.StartsWith(words[0], StringComparison.OrdinalIgnoreCase) ? 0 : 1).ThenBy(item => item.Code)
            .Take(Math.Clamp(take, 1, 50)).ToList();
    }
}
