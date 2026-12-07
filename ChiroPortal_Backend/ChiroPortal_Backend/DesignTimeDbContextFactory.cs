using DotNetEnv;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;
using ChiroPortal_Backend.Data;

/// <summary>
/// Used only by "dotnet ef" commands (migrations). Reads the same .env file as the app,
/// so no connection string is ever hardcoded in source.
/// </summary>
public class DesignTimeDbContextFactory : IDesignTimeDbContextFactory<AppDbContext>
{
    public AppDbContext CreateDbContext(string[] args)
    {
        Env.Load();

        var connectionString =
            Environment.GetEnvironmentVariable("DefaultConnection")
            ?? throw new InvalidOperationException("DefaultConnection not found. Copy .env.example to .env and fill it in.");

        var optionsBuilder = new DbContextOptionsBuilder<AppDbContext>();
        optionsBuilder.UseSqlServer(connectionString);

        return new AppDbContext(optionsBuilder.Options);
    }
}
