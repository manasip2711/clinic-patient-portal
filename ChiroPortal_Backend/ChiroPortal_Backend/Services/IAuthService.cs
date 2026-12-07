using ChiroPortal_Backend.Models.DTOs;

namespace ChiroPortal_Backend.Services;

public interface IAuthService
{
    Task<(bool Success, LoginResponse? Data, string? Error)> LoginAsync(LoginRequest request);
}
