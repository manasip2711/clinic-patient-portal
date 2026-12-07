using ChiroPortal_Backend.Models;
using ChiroPortal_Backend.Models.DTOs;

namespace ChiroPortal_Backend.Services;

public interface IAppointmentService
{
    Task<List<SlotDto>> GetSlotsAsync(DateOnly date);
    Task<(AppointmentConfirmationDto? Data, string? Error)> CreateAsync(CreateAppointmentRequest request, int? userId = null);
    Task<List<AppointmentListItemDto>> GetAllAsync(AppointmentStatus? status, DateOnly? from);
    Task<bool> UpdateStatusAsync(int id, AppointmentStatus status);
}
