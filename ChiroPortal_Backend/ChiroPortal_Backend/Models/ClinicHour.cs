namespace ChiroPortal_Backend.Models;

public class ClinicHour
{
    public int Id { get; set; }
    public DayOfWeek Day { get; set; }
    public TimeOnly? OpenTime { get; set; }    // null = closed that day
    public TimeOnly? CloseTime { get; set; }
}
