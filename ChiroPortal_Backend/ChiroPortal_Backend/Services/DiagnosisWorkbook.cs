using System.IO.Compression;
using System.Xml;
using System.Xml.Linq;

namespace ChiroPortal_Backend.Services;

public sealed record DiagnosisCatalog(IReadOnlyList<DiagnosisCodeItem> ShortList, IReadOnlyList<DiagnosisCodeItem> FullList, string? Warning = null);

/// <summary>Both lists come from the same saved Excel version. An incomplete edit keeps the last readable version available.</summary>
public sealed class DiagnosisWorkbook(string path, ILogger logger)
{
    private readonly object gate = new();
    private (DateTime Modified, long Bytes)? loaded, failed;
    private DateTime retryAt;
    private DiagnosisCatalog? catalog;
    private const string Unavailable = "The diagnosis workbook could not be read. Check its file, sheet names and column headers.";
    private static readonly XNamespace Sheet = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
    private static readonly XNamespace Relations = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

    public DiagnosisCatalog Current
    {
        get
        {
            lock (gate)
            {
                var info = new FileInfo(path);
                var stamp = (info.LastWriteTimeUtc, info.Exists ? info.Length : -1);
                if (stamp != loaded && (stamp != failed || DateTime.UtcNow >= retryAt))
                {
                    try
                    {
                        using var stream = File.Open(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete);
                        catalog = Read(stream);
                        loaded = stamp;
                        failed = null;
                    }
                    catch (Exception ex) when (ex is IOException or InvalidDataException or XmlException or UnauthorizedAccessException or FormatException)
                    {
                        if (failed != stamp) logger.LogWarning("Cannot refresh the diagnosis workbook ({ErrorType}).", ex.GetType().Name);
                        failed = stamp;
                        retryAt = DateTime.UtcNow.AddSeconds(3);
                        if (catalog != null) catalog = catalog with { Warning = "The latest workbook could not be read. The previous diagnosis list is displayed." };
                    }
                }
                return catalog ?? throw new InvalidDataException(Unavailable);
            }
        }
    }

    public static DiagnosisCatalog Read(Stream stream)
    {
        using var zip = new ZipArchive(stream, ZipArchiveMode.Read, leaveOpen: true);
        XElement Part(string name)
        {
            var entry = zip.GetEntry(name) ?? throw new InvalidDataException(Unavailable);
            using var contents = entry.Open();
            using var xml = XmlReader.Create(contents, new XmlReaderSettings { MaxCharactersInDocument = 32_000_000 });
            return XElement.Load(xml);
        }
        var workbook = Part("xl/workbook.xml");
        var links = Part("xl/_rels/workbook.xml.rels").Elements();
        var shared = zip.GetEntry("xl/sharedStrings.xml") == null ? [] :
            Part("xl/sharedStrings.xml").Elements(Sheet + "si").Select(CellText).ToArray();

        List<DiagnosisCodeItem> Rows(string name)
        {
            var sheet = workbook.Descendants(Sheet + "sheet").FirstOrDefault(s => (string?)s.Attribute("name") == name);
            var id = (string?)sheet?.Attribute(Relations + "id") ?? throw new InvalidDataException(Unavailable);
            var target = (string?)links.FirstOrDefault(l => (string?)l.Attribute("Id") == id)?.Attribute("Target") ?? throw new InvalidDataException(Unavailable);
            var partPath = new Uri(new Uri("https://workbook.local/xl/workbook.xml"), target).AbsolutePath.TrimStart('/');
            var rows = Part(partPath).Element(Sheet + "sheetData")?.Elements(Sheet + "row") ?? [];
            string Value(XElement cell)
            {
                var raw = (string?)cell.Element(Sheet + "v") ?? "";
                return (string?)cell.Attribute("t") switch
                {
                    "s" => int.TryParse(raw, out var index) && index >= 0 && index < shared.Length ? shared[index].Trim() : throw new InvalidDataException(Unavailable),
                    "inlineStr" => CellText(cell).Trim(),
                    _ => raw.Trim()
                };
            }
            var headers = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            var result = new List<DiagnosisCodeItem>();
            var codes = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach (var row in rows)
            {
                var values = new Dictionary<string, string>();
                foreach (var cell in row.Elements(Sheet + "c"))
                {
                    var address = (string?)cell.Attribute("r") ?? "";
                    var column = new string(address.TakeWhile(char.IsAsciiLetter).ToArray());
                    values[column] = Value(cell);
                }
                if (values.Values.All(string.IsNullOrWhiteSpace)) continue;
                if (headers.Count == 0)
                {
                    foreach (var (column, label) in values) if (label != "") headers[label] = column;
                    if (!new[] { "Code", "Description", "Group", "Body", "Active" }.All(headers.ContainsKey)) throw new InvalidDataException(Unavailable);
                    continue;
                }
                string Get(string label) => headers.TryGetValue(label, out var column) ? values.GetValueOrDefault(column, "") : "";
                var active = Get("Active").ToLowerInvariant();
                if (active is "no" or "n" or "false" or "0") continue;
                if (active is not ("" or "yes" or "y" or "true" or "1")) throw new InvalidDataException(Unavailable);
                var code = Get("Code").ToUpperInvariant();
                if (code.Length == 0 || Get("Description").Length == 0 || !codes.Add(code)) throw new InvalidDataException(Unavailable);
                result.Add(new(code, Get("Description"), Get("Group"), Get("Body"), Get("Body part"), Get("Side"), Get("Condition"),
                    Get("Medicare").ToLowerInvariant() is "yes" or "true" or "1", Get("Region")));
            }
            if (headers.Count == 0) throw new InvalidDataException(Unavailable);
            return result;
        }
        return new(Rows("Shortlist"), Rows("Full list"));
    }

    private static string CellText(XElement cell) => string.Concat(cell.Descendants(Sheet + "t").Select(text => text.Value));
}
