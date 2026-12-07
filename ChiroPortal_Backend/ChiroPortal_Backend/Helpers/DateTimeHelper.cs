namespace ChiroPortal_Backend.Helpers;

public static class DateTimeHelper
{
    public static (DateTime FromUtc, DateTime ToUtc) ClinicDayUtc(DateOnly day)
    {
        var zone = TimeZoneInfo.FindSystemTimeZoneById("America/Chicago");
        DateTime Start(DateOnly date) => TimeZoneInfo.ConvertTimeToUtc(date.ToDateTime(TimeOnly.MinValue, DateTimeKind.Unspecified), zone);
        return (Start(day), Start(day.AddDays(1)));
    }

    /// <summary>Current time at the clinic (Springfield, TX is US Central time).</summary>
    public static DateTime GetCentralTime()
    {
        // "America/Chicago" works on Windows, macOS and Linux with .NET 6+
        var zone = TimeZoneInfo.FindSystemTimeZoneById("America/Chicago");
        return TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, zone);
    }
}
