using ChiroPortal_Backend.Models;

namespace ChiroPortal_Backend.Services;

public interface ITokenService
{
    string GenerateToken(User user);
}
