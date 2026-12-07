using System.Globalization;

namespace ChiroPortal_Backend.Services;

public sealed record PaymentAgreementSignature(string SignedName, string SignerRole, DateTime SignedAtUtc, bool AcceptedDiscount);

public sealed record FindingsPaymentAgreement(ReportSection Section, string? Acceptance, bool DiscountPending)
{
    public const string Kind = "payment-agreement";
    public const string Title = "Payment agreement";
    private const string Pending = "Proposed payment agreement awaiting signature.";
    private const string DiscountPendingLine = "Discount awaiting signature.";
    private const string Accepted = "Agreement accepted by ";
    private const string DiscountAccepted = "Discount accepted by ";

    public static FindingsPaymentAgreement? Read(LetterReport report)
    {
        var section = report.OriginalSections().FirstOrDefault(s => s.Heading == Title);
        if (section == null) return null;
        var lines = section.Lines;
        var acceptance = lines.FirstOrDefault(line => line.StartsWith(Accepted, StringComparison.Ordinal));
        if (acceptance == null && !lines.Contains(Pending)) return null;
        if (!lines.Any(line => HasAmount(line, "Patient balance: "))) return null;
        var installments = lines.Contains("Payment arrangement: Installments");
        if (installments ? !lines.Any(line => line.Contains(" payments, ") && line.Contains(". Regular amount $") && line.Contains(", final payment $"))
                         : !lines.Contains("Payment arrangement: At time of service")) return null;
        var discount = lines.FirstOrDefault(line => line.StartsWith("Time-of-service discount: ", StringComparison.Ordinal));
        var discountPending = lines.Contains(DiscountPendingLine);
        var discountSigned = lines.Any(line => line.StartsWith(DiscountAccepted, StringComparison.Ordinal));
        if (discount != null && (!HasAmount(discount, "Time-of-service discount: ", positive: true) || discountPending == discountSigned)) return null;
        if (discount == null && (discountPending || discountSigned)) return null;
        return new(section, acceptance, discountPending);
    }

    private static bool HasAmount(string line, string prefix, bool positive = false) =>
        line.StartsWith(prefix + "$", StringComparison.Ordinal) &&
        decimal.TryParse(line.AsSpan(prefix.Length), NumberStyles.Currency, CultureInfo.GetCultureInfo("en-US"), out var value) &&
        (positive ? value > 0 : value >= 0);

    public static ReportSection ForNewReport(ReportSection section) => section.Heading != Title ? section :
        section with { Lines = section.Lines.Select(line =>
            line.StartsWith(Accepted, StringComparison.Ordinal) ? Pending :
            line.StartsWith(DiscountAccepted, StringComparison.Ordinal) ? DiscountPendingLine : line).ToList() };

    public LetterReport Sign(LetterReport report, PaymentAgreementSignature signature)
    {
        var signer = signature.SignedName + " (" + signature.SignerRole + ") on " +
            signature.SignedAtUtc.ToString("yyyy-MM-dd HH:mm 'UTC'", CultureInfo.InvariantCulture);
        var signedSection = Section with { Lines = Section.Lines.Select(line => line switch
        {
            Pending => Accepted + signer,
            DiscountPendingLine when signature.AcceptedDiscount => DiscountAccepted + signer,
            _ => line
        }).ToList() };
        return report with { PaymentAgreementSignature = signature,
            Sections = report.Sections.Select(section => ReferenceEquals(section, Section) ? signedSection : section).ToList() };
    }

    public LetterReport Document(LetterReport report) => new(Title, report.PatientName, report.DateLabel, [Section]);
}
