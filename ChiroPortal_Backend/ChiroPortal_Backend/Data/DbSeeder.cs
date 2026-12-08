using Microsoft.EntityFrameworkCore;
using ChiroPortal_Backend.Models;

namespace ChiroPortal_Backend.Data;

/// <summary>
/// Adds starter rows when EnableDbSeeder=true in .env. Safe to run on every startup:
/// each block only inserts when its table is empty (or the admin email is missing).
/// Replace the [bracketed] values with the clinic's real information.
/// </summary>
public static class DbSeeder
{
    public static async Task SeedAsync(IServiceProvider services)
    {
        using var scope = services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var logger = scope.ServiceProvider.GetRequiredService<ILoggerFactory>().CreateLogger("DbSeeder");

        // 1. Roles
        if (!await db.Roles.AnyAsync())
        {
            db.Roles.AddRange(
                new Role { Id = 1, RoleName = "ADMIN" },
                new Role { Id = 2, RoleName = "STAFF" });
            await db.SaveChangesAsync();
        }

        // 2. Admin account (email + password come from .env, never from code)
        var email = Environment.GetEnvironmentVariable("SeedAdminEmail");
        var password = Environment.GetEnvironmentVariable("SeedAdminPassword");
        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(password))
        {
            logger.LogWarning("SeedAdminEmail / SeedAdminPassword not set in .env. No admin account was created.");
        }
        else if (!await db.Users.AnyAsync(u => u.Email == email))
        {
            db.Users.Add(new User
            {
                Email = email.Trim().ToLowerInvariant(),
                PasswordHash = BCrypt.Net.BCrypt.HashPassword(password),
                FirstName = Environment.GetEnvironmentVariable("SeedAdminFirstName") ?? "Jane",
                LastName = Environment.GetEnvironmentVariable("SeedAdminLastName") ?? "Demo",
                RoleId = 1,
                IsAccessGranted = true,
                CreatedAt = DateTime.UtcNow
            });
            await db.SaveChangesAsync();
            logger.LogInformation("Seeded admin account {Email}", email);
        }

        // 3. Services
        if (!await db.Services.AnyAsync())
        {
            db.Services.AddRange(
                new Service { DisplayOrder = 1, Category = "pain", Title = "Spinal adjustments",
                    Summary = "Hands-on adjustments that restore joint motion and ease pressure.",
                    Description = "Precise, controlled adjustments to the spine and joints that restore normal motion and reduce irritation." },
                new Service { DisplayOrder = 2, Category = "pain", Title = "Back & neck pain care",
                    Summary = "Relief for acute and long-term back and neck pain.",
                    Description = "A combined plan of adjustments, soft-tissue work and simple exercises to calm pain and keep it from coming back." },
                new Service { DisplayOrder = 3, Category = "sports", Title = "Sports injury care",
                    Summary = "Care for strains, sprains and overuse injuries.",
                    Description = "Assessment and treatment for active people, with a clear plan for getting back to training safely." },
                new Service { DisplayOrder = 4, Category = "sports", Title = "Exercise rehabilitation",
                    Summary = "Strength and mobility programs from an exercise physiologist.",
                    Description = "Guided programs that rebuild strength, mobility and confidence." },
                new Service { DisplayOrder = 5, Category = "wellness", Title = "Posture correction",
                    Summary = "Relief for desk-job strain and everyday imbalances.",
                    Description = "We assess how you sit, stand and move, then use adjustments and habit changes to correct strain." });
            await db.SaveChangesAsync();
        }

        // 4. Insurance companies we accept (sample list in the portfolio version).
        //    Shown on the Insurance page and in the sign-up "Insurance company" list. Change them in the
        //    InsurancePlans table (through SQL or an admin screen), not here.
        if (!await db.InsurancePlans.AnyAsync())
        {
            string[] accepted =
            [
                "Aetna",
                "BlueCross BlueShield",
                "Cigna",
                "Humana",
                "Medicare",
                "Medicare Supplement Plan",
                "UnitedHealthcare",
                "Example Health Plan",
                "Sample Mutual Insurance"
            ];
            db.InsurancePlans.AddRange(accepted.Select(name => new InsurancePlan { Name = name }));
            await db.SaveChangesAsync();
        }

        // 5. Clinic hours (placeholder: Mon-Fri 9:00-17:00, closed weekends)
        if (!await db.ClinicHours.AnyAsync())
        {
            foreach (DayOfWeek day in Enum.GetValues<DayOfWeek>())
            {
                var open = day != DayOfWeek.Saturday && day != DayOfWeek.Sunday;
                db.ClinicHours.Add(new ClinicHour
                {
                    Day = day,
                    OpenTime = open ? new TimeOnly(9, 0) : null,
                    CloseTime = open ? new TimeOnly(17, 0) : null
                });
            }
            await db.SaveChangesAsync();
        }
    }
}
