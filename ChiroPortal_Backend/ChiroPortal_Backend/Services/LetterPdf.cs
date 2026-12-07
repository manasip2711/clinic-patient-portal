using System.Globalization;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace ChiroPortal_Backend.Services;

public sealed record ReportSection(string Heading, List<string> Lines);
public sealed record LetterReport(string Title, string PatientName, string DateLabel, List<ReportSection> Sections)
{
    public JsonElement? ReleaseForm { get; init; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public FindingsAcknowledgement? FindingsAcknowledgement { get; init; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public PaymentAgreementSignature? PaymentAgreementSignature { get; init; }

    // A source report and its own signature sections follow its original-date marker.
    public IEnumerable<ReportSection> OriginalSections() => Sections.TakeWhile(s =>
        !(s.Lines is [var line] && line.StartsWith("Original report date: ", StringComparison.Ordinal)));
}

// Small dependency-free PDF writer. Reports use US Letter pages and searchable text.
// Unicode is normalized to the built-in PDF font's Latin-1 repertoire.
public static class LetterPdf
{
    public static List<List<string>> Pages(LetterReport report)
    {
        var lines = new List<string>();
        foreach (var section in report.FindingsAcknowledgement?.PrintableSections(report) ?? report.Sections)
        {
            lines.Add(section.Heading.ToUpperInvariant());
            foreach (var text in section.Lines) lines.AddRange(Wrap(text, 78));
            lines.Add("");
        }
        return lines.Count == 0 ? [[]] : lines.Chunk(36).Select(x => x.ToList()).ToList();
    }
    private static readonly int[] Widths = [278,278,278,278,278,278,278,278,278,278,278,278,278,278,278,278,278,278,278,278,278,278,278,278,278,278,278,278,278,278,278,278,278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500];
    private static IEnumerable<string> Wrap(string text, int unused)
    {
        foreach (var paragraph in text.Replace("\r", "").Split('\n'))
        {
            var remaining = paragraph;
            while (remaining.Length > 0)
            {
                double width = 0; int end = 0;
                while (end < remaining.Length)
                {
                    int c = remaining[end]; double next = (c < Widths.Length ? Widths[c] : 600) * 12.0 / 1000;
                    if (end > 0 && width + next > 516) break;
                    width += next; end++;
                }
                if (end == remaining.Length) { yield return remaining; remaining = ""; }
                else
                {
                    int space = remaining.LastIndexOf(' ', end - 1);
                    if (space > end / 3) end = space;
                    yield return remaining[..end]; remaining = remaining[end..].TrimStart();
                }
            }
            if (paragraph.Length == 0) yield return "";
        }
    }
    public static byte[] Create(LetterReport report)
    {
        var pages = Pages(report); var objects = new List<byte[]>();
        byte[] Bytes(string x) => Encoding.Latin1.GetBytes(x);
        int fontId = 3 + pages.Count * 2;
        objects.Add(Bytes("<< /Type /Catalog /Pages 2 0 R >>"));
        objects.Add(Bytes("<< /Type /Pages /Count " + pages.Count + " /Kids [" + string.Join(" ", Enumerable.Range(0, pages.Count).Select(i => (3 + i * 2) + " 0 R")) + "] >>"));
        for (int i = 0; i < pages.Count; i++)
        {
            objects.Add(Bytes($"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 {fontId} 0 R >> >> /Contents {4 + i * 2} 0 R >>"));
            var stream = new StringBuilder();
            void Text(string text, double x, double y, int size, string color = "0.10 0.14 0.20") => stream.Append(CultureInfo.InvariantCulture, $"BT /F1 {size} Tf {color} rg 1 0 0 1 {x} {y} Tm ({Escape(text)}) Tj ET\n");
            Text("Demo Chiropractic Clinic", 48, 748, 18, "0.78 0.06 0.18");
            Text(report.Title, 48, 722, 16);
            Text(string.Join(" | ", new[] { report.PatientName, report.DateLabel }.Where(s => !string.IsNullOrWhiteSpace(s))), 48, 700, 11);
            stream.Append("0.85 0.87 0.90 RG 48 687 m 564 687 l S\n");
            double y = 666;
            foreach (var line in pages[i]) { Text(line, 48, y, 12); y -= 16; }
            Text($"Page {i + 1} of {pages.Count} | US Letter 8.5 x 11 in", 48, 40, 10);
            var content = Bytes(stream.ToString());
            using var contentObject = new MemoryStream();
            contentObject.Write(Bytes("<< /Length " + content.Length + " >>\nstream\n")); contentObject.Write(content); contentObject.Write(Bytes("endstream"));
            objects.Add(contentObject.ToArray());
        }
        objects.Add(Bytes("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"));
        using var output = new MemoryStream(); output.Write(Bytes("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n")); var offsets = new List<long> { 0 };
        for (int i = 0; i < objects.Count; i++) { offsets.Add(output.Position); output.Write(Bytes((i + 1) + " 0 obj\n")); output.Write(objects[i]); output.Write(Bytes("\nendobj\n")); }
        long xref = output.Position; output.Write(Bytes("xref\n0 " + offsets.Count + "\n0000000000 65535 f \n"));
        foreach (long offset in offsets.Skip(1)) output.Write(Bytes(offset.ToString("D10") + " 00000 n \n"));
        output.Write(Bytes("trailer\n<< /Size " + offsets.Count + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n"));
        return output.ToArray();
    }
    private static string Escape(string text)
    {
        var value = text.Replace('’', '\'').Replace('‘', '\'').Replace('“', '"').Replace('”', '"').Replace('–', '-').Replace('—', '-').Replace('×', 'x').Replace("…", "...");
        return new string(value.Select(c => c is >= ' ' and <= '\u00ff' ? c : ' ').ToArray()).Replace("\\", "\\\\").Replace("(", "\\(").Replace(")", "\\)");
    }
    public static LetterReport Read(string json) => JsonSerializer.Deserialize<LetterReport>(json) ?? throw new InvalidOperationException("Invalid report document.");
    public static LetterReport Read(Models.PortalReport record)
    {
        var document = Read(record.DocumentJson);
        return record.Kind == SoapVisitNote.ReportKind ? SoapVisitNote.DisplayReport(document) : document;
    }
}
