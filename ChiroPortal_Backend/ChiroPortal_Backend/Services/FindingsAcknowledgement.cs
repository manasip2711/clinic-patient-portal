using System.Globalization;

namespace ChiroPortal_Backend.Services;

public sealed record FindingsAcknowledgement(string SignedName, DateTime SignedAtUtc)
{
    private const string PatientLine = "Patient signature and date: ______________________________";
    private const string DoctorLine = "Doctor signature and date: ______________________________";
    private const string SignedPrefix = "Acknowledged by ";

    private static bool IsSignatureBlock(ReportSection section) =>
        section.Heading == "Acknowledgement" && section.Lines is [var patient, DoctorLine] &&
        (patient == PatientLine || patient.StartsWith(SignedPrefix, StringComparison.Ordinal));

    private static ReportSection? OriginalBlock(LetterReport report) => report.OriginalSections().FirstOrDefault(IsSignatureBlock);

    public static string? PreviouslyRecorded(LetterReport report)
    {
        var line = OriginalBlock(report)?.Lines[0];
        return line?.StartsWith(SignedPrefix, StringComparison.Ordinal) == true ? line : null;
    }

    public static bool IsAcknowledged(LetterReport report) =>
        report.FindingsAcknowledgement != null || PreviouslyRecorded(report) != null;

    // Older chart clients could include the previous visit signature when building a new packet.
    public static ReportSection ForNewReport(ReportSection section) =>
        IsSignatureBlock(section) ? section with { Lines = [PatientLine, DoctorLine] } : FindingsPaymentAgreement.ForNewReport(section);

    public IEnumerable<ReportSection> PrintableSections(LetterReport report)
    {
        var previous = OriginalBlock(report);
        var lines = new List<string> { "I have reviewed this Report of Findings.", SignedPrefix + SignedName,
            SignedAtUtc.ToString("yyyy-MM-dd HH:mm 'UTC'", CultureInfo.InvariantCulture) };
        if (previous != null) lines.Add(DoctorLine);
        var receipt = new ReportSection("Patient acknowledgement", lines);
        return previous == null ? report.Sections.Append(receipt)
            : report.Sections.Select(section => ReferenceEquals(section, previous) ? receipt : section);
    }
}
