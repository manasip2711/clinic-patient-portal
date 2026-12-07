using ChiroPortal_Backend.Models;

namespace ChiroPortal_Backend.Repositories;

public interface IUserRepository
{
    Task<User?> GetByEmailAsync(string email);
    Task<User?> GetByIdAsync(int id);
}
