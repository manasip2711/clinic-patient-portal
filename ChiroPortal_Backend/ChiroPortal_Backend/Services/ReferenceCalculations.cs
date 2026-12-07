namespace ChiroPortal_Backend.Services;

/// <summary>Arithmetic ported from the supplied prior-team source; no new clinical cutoffs.</summary>
public static class ReferenceCalculations
{
    public static double Bmi(double pounds, double inches) => Math.Round(pounds * 703.0 / (inches * inches), 1);
    public static double BodyFat(double sf1, double sf2, double sf3, int age, bool male)
    {
        double sum = sf1 + sf2 + sf3;
        if (sum <= 0) return 0;
        double factor = male ? age < 30 ? 5.0 : age < 40 ? 7.5 : age < 50 ? 9.0 : 10.5 : age < 30 ? 12.0 : age < 40 ? 14.5 : age < 50 ? 16.0 : 18.5;
        return sum * (male ? .15 : .18) + factor;
    }
    public static double LeanMass(double pounds, double fatPercent) => pounds * (1 - fatPercent / 100);
    public static double ReferenceWeight(double leanMass, bool male) => leanMass / (1 - (male ? .15 : .22));
    public static int StressAverage(IEnumerable<int?> scores)
    {
        var valid = scores.Where(s => s is >= 1 and <= 10).Select(s => s!.Value).ToArray();
        return valid.Length == 0 ? 0 : (int)Math.Round(valid.Average());
    }
    public static double MonthlyWeight(double current, double ideal, int month)
    {
        var difference = current - ideal;
        return Math.Abs(difference) < 5 ? current : difference > 0 ? current - Math.Min(difference, month * 4.0) : current + Math.Min(Math.Abs(difference), month * 2.0);
    }
}
