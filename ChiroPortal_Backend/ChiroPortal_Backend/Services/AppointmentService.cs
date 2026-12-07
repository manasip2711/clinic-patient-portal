using Microsoft.EntityFrameworkCore;
using ChiroPortal_Backend.Data;
using ChiroPortal_Backend.Helpers;
using ChiroPortal_Backend.Models;
using ChiroPortal_Backend.Models.DTOs;

namespace ChiroPortal_Backend.Services;

public class AppointmentService : IAppointmentService
{
    private const int SlotMinutes = 30;
    private readonly AppDbContext _db;

    public AppointmentService(AppDbContext db)
    {
        _db = db;
    }

    /// <summary>All 30-minute slots for a day, flagged unavailable when taken or already in the past.</summary>
    public async Task<List<SlotDto>> GetSlotsAsync(DateOnly date)
    {
        var slots = new List<SlotDto>();

        var hours = await _db.ClinicHours.AsNoTracking().FirstOrDefaultAsync(h => h.Day == date.DayOfWeek);
        if (hours?.OpenTime == null || hours.CloseTime == null)
            return slots;   // closed that day

        var taken = await _db.Appointments.AsNoTracking()
            .Where(a => a.Date == date && a.Status != AppointmentStatus.Cancelled && a.Status != AppointmentStatus.NoShow)
            .Select(a => a.Time)
            .ToListAsync();

        var now = DateTimeHelper.GetCentralTime();
        var open = hours.OpenTime.Value;
        var close = hours.CloseTime.Value;

        for (var minutes = open.Hour * 60 + open.Minute; minutes < close.Hour * 60 + close.Minute; minutes += SlotMinutes)
        {
            var time = new TimeOnly(minutes / 60, minutes % 60);
            var inPast = date.ToDateTime(time) <= now;
            slots.Add(new SlotDto
            {
                Time = time.ToString("HH:mm"),
                Available = !inPast && !taken.Contains(time)
            });
        }

        return slots;
    }

    public async Task<(AppointmentConfirmationDto? Data, string? Error)> CreateAsync(CreateAppointmentRequest request, int? userId = null)
    {
        using var transaction = await _db.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable);
        var wanted = request.Time.ToString("HH:mm");
        var slot = (await GetSlotsAsync(request.Date)).FirstOrDefault(s => s.Time == wanted);

        if (slot == null)
            return (null, "The clinic is not open at that time.");
        if (!slot.Available)
            return (null, "That time is no longer available. Please choose another.");

        if (request.ServiceId.HasValue && !await _db.Services.AnyAsync(s => s.Id == request.ServiceId.Value))
            return (null, "Unknown service.");

        // Signed-in patients are linked by account; staff-created legacy records stay unlinked.
        var phone = request.Phone.Trim();
        var patient = userId.HasValue
            ? await _db.Patients.FirstOrDefaultAsync(p => p.UserId == userId)
            : await _db.Patients.FirstOrDefaultAsync(p => p.Phone == phone && p.UserId == null);
        if (patient == null)
        {
            patient = new Patient
            {
                UserId = userId,
                FullName = request.FullName.Trim(),
                Phone = phone,
                Email = string.IsNullOrWhiteSpace(request.Email) ? null : request.Email.Trim()
            };
            _db.Patients.Add(patient);
        }

        var appointment = new Appointment
        {
            Patient = patient,
            UserId = userId,
            ServiceId = request.ServiceId,
            Date = request.Date,
            Time = new TimeOnly(request.Time.Hour, request.Time.Minute),
            VisitType = request.VisitType,
            Notes = string.IsNullOrWhiteSpace(request.Notes) ? null : request.Notes.Trim(),
            Status = AppointmentStatus.Requested,
            CreatedAt = DateTime.UtcNow
        };
        _db.Appointments.Add(appointment);
        await _db.SaveChangesAsync();
        await transaction.CommitAsync();

        return (new AppointmentConfirmationDto
        {
            Id = appointment.Id,
            Date = appointment.Date,
            Time = appointment.Time,
            VisitType = appointment.VisitType.ToString(),
            Status = appointment.Status.ToString()
        }, null);
    }

    public async Task<List<AppointmentListItemDto>> GetAllAsync(AppointmentStatus? status, DateOnly? from)
    {
        var query = _db.Appointments.AsNoTracking().AsQueryable();

        if (status.HasValue)
            query = query.Where(a => a.Status == status.Value);
        if (from.HasValue)
            query = query.Where(a => a.Date >= from.Value);

        var rows = await query
            .OrderBy(a => a.Date).ThenBy(a => a.Time)
            .Select(a => new
            {
                a.Id, a.Date, a.Time, a.VisitType, a.Status, a.Notes, a.CreatedAt,
                PatientName = a.Patient!.FullName,
                a.Patient.Phone,
                a.Patient.Email,
                ServiceTitle = a.Service != null ? a.Service.Title : null
            })
            .ToListAsync();

        return rows.Select(a => new AppointmentListItemDto
        {
            Id = a.Id,
            Date = a.Date,
            Time = a.Time,
            VisitType = a.VisitType.ToString(),
            Status = a.Status.ToString(),
            PatientName = a.PatientName,
            Phone = a.Phone,
            Email = a.Email,
            ServiceTitle = a.ServiceTitle,
            Notes = a.Notes,
            CreatedAt = a.CreatedAt
        }).ToList();
    }

    public async Task<bool> UpdateStatusAsync(int id, AppointmentStatus status)
    {
        var appointment = await _db.Appointments.FirstOrDefaultAsync(a => a.Id == id);
        if (appointment == null)
            return false;

        appointment.Status = status;
        await _db.SaveChangesAsync();
        return true;
    }
}
