using ChiroPortal_Backend.Models.DTOs;

namespace ChiroPortal_Backend.Services;

public interface IPatientSignupService
{
    Task<bool> IsEmailAvailableAsync(string email);

    Task<(PatientSignupResult Result, PatientSignupResponse? Data, string? Error)> RegisterAsync(
        PatientSignupRequest request, string? ipAddress);
}
