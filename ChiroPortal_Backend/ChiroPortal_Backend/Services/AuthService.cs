using ChiroPortal_Backend.Models.DTOs;
using ChiroPortal_Backend.Repositories;

namespace ChiroPortal_Backend.Services;

public class AuthService : IAuthService
{
    private readonly IUserRepository _userRepository;
    private readonly ITokenService _tokenService;
    private readonly ILogger<AuthService> _logger;

    public AuthService(
        IUserRepository userRepository,
        ITokenService tokenService,
        ILogger<AuthService> logger)
    {
        _userRepository = userRepository;
        _tokenService = tokenService;
        _logger = logger;
    }

    public async Task<(bool Success, LoginResponse? Data, string? Error)> LoginAsync(LoginRequest request)
    {
        const string genericError = "Invalid email or password.";

        var user = await _userRepository.GetByEmailAsync(request.Email.Trim());

        // Same message for "no such user" and "wrong password" so attackers can't tell which emails exist.
        // Note: never log passwords or password hashes.
        if (user == null || !user.IsAccessGranted || !BCrypt.Net.BCrypt.Verify(request.Password, user.PasswordHash))
        {
            _logger.LogInformation("Failed login attempt for {Email}", request.Email);
            return (false, null, genericError);
        }

        var response = new LoginResponse
        {
            Id = user.Id,
            Token = _tokenService.GenerateToken(user),
            Email = user.Email,
            FirstName = user.FirstName,
            LastName = user.LastName,
            RoleName = user.Role?.RoleName ?? "STAFF"
        };

        return (true, response, null);
    }
}
