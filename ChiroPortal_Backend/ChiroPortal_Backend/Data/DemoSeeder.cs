using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using ChiroPortal_Backend.Helpers;
using ChiroPortal_Backend.Models;

namespace ChiroPortal_Backend.Data;

/// <summary>
/// DEMO DATA ONLY. Fills an EMPTY database with made-up patients, appointments, insurance, consents and
/// questionnaires so every portal screen has something to show. No photos/documents are added.
///
/// Runs when SeedDemoData=true in .env, and ONLY if the database has no patient accounts yet,
/// so it can never mix fake rows into real data. Every person here is fictional (emails end in @example.com).
/// The demo patients' password comes from SeedDemoPatientPassword in .env (never from code).
/// </summary>
public static class DemoSeeder
{
    private const int PatientRoleId = 3;

    private record Person(string First, string Last, string Mi, DateOnly Dob, string Gender, string Marital,
        string Company, string Type, string? Group, bool Health, bool Fitness, bool Sms, int JoinedDaysAgo);

    private static readonly Person[] People =
    [
        new("Rose", "Miller", "A", new(1941, 3, 14), "Female", "Widowed", "Medicare", "Medicare", null, true, true, true, 60),
        new("Frank", "Hall", "J", new(1946, 7, 2), "Male", "Married", "Aetna", "PPO", "AET-4410", true, false, true, 45),
        new("Ana", "Lopez", "M", new(1944, 11, 20), "Female", "Married", "United Healthcare", "HMO", "UHC-2208", false, false, false, 0),
        new("Paul", "Grant", "R", new(1936, 1, 9), "Male", "Widowed", "Medicare", "Medicare", null, true, true, true, 90),
        new("Mary", "Chen", "L", new(1945, 5, 30), "Female", "Married", "BlueCross BlueShield", "PPO", "BCB-7731", true, true, true, 30),
        new("George", "Diaz", "T", new(1938, 9, 17), "Male", "Married", "Humana", "Medicare", "HUM-5520", true, true, false, 75),
        new("Linda", "Ross", "K", new(1943, 2, 25), "Female", "Divorced", "Medicare", "Medicare", null, true, true, true, 3),
        new("Walter", "Price", "E", new(1940, 12, 4), "Male", "Married", "Aetna", "PPO", "AET-9902", true, true, true, 120),
        new("Helen", "Brooks", "D", new(1937, 6, 11), "Female", "Widowed", "Medicare", "Medicare", null, true, false, true, 1),
        new("James", "Carter", "W", new(1947, 8, 23), "Male", "Married", "United Healthcare", "PPO", "UHC-6614", true, true, true, 150),
        new("Betty", "Nguyen", "S", new(1942, 4, 6), "Female", "Married", "BlueCross BlueShield", "HMO", "BCB-1180", true, true, true, 20),
        new("Robert", "King", "P", new(1939, 10, 28), "Male", "Widowed", "Self-pay", "Other", null, false, true, false, 0),
    ];

    private static readonly string[] Streets = ["12 Oak Lane", "418 Bayview Blvd", "77 Pinecrest Dr", "903 Center Pkwy", "25 Magnolia Ct", "1610 El Camino Real"];
    private static readonly string[] Cities = ["Springfield", "Shelbyville", "Riverside", "Lakeview", "Hillcrest", "Fairview"];

    public static async Task SeedAsync(IServiceProvider services)
    {
        using var scope = services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var logger = scope.ServiceProvider.GetRequiredService<ILoggerFactory>().CreateLogger("DemoSeeder");

        if (await db.Users.AnyAsync(u => u.Role!.RoleName == "PATIENT"))
        {
            logger.LogWarning("Demo data skipped: the database already has patient accounts. Reset the database first (see LOCAL_SETUP notes).");
            return;
        }
        var password = Environment.GetEnvironmentVariable("SeedDemoPatientPassword");
        if (string.IsNullOrWhiteSpace(password) || password.Length < 8)
        {
            logger.LogWarning("Demo data skipped: set SeedDemoPatientPassword (8+ characters) in .env.");
            return;
        }

        foreach (var (id, name) in new[] { (1, "ADMIN"), (2, "STAFF"), (PatientRoleId, "PATIENT") })
            if (!await db.Roles.AnyAsync(r => r.Id == id)) db.Roles.Add(new Role { Id = id, RoleName = name });
        await db.SaveChangesAsync();

        var zone = TimeZoneInfo.FindSystemTimeZoneById("America/Chicago");
        DateTime ToUtc(DateOnly day, int hour, int minute) =>
            TimeZoneInfo.ConvertTimeToUtc(DateTime.SpecifyKind(day.ToDateTime(new TimeOnly(hour, minute)), DateTimeKind.Unspecified), zone);
        var now = DateTimeHelper.GetCentralTime();
        var today = DateOnly.FromDateTime(now);
        var hash = BCrypt.Net.BCrypt.HashPassword(password);
        var serviceIds = await db.Services.OrderBy(s => s.DisplayOrder).Select(s => (int?)s.Id).ToListAsync();
        int? Service(int i) => serviceIds.Count == 0 ? null : serviceIds[i % serviceIds.Count];

        // ---- Patients and everything they filled in at sign-up ----
        var accounts = new List<(Person P, User U, Patient Legacy)>();
        for (var i = 0; i < People.Length; i++)
        {
            var p = People[i];
            var joined = today.AddDays(-p.JoinedDaysAgo);
            var user = new User
            {
                Email = $"demo.{p.First}.{p.Last}@example.com".ToLowerInvariant(),
                PasswordHash = hash, FirstName = p.First, LastName = p.Last,
                RoleId = PatientRoleId, IsAccessGranted = true, CreatedAt = ToUtc(joined, 8, 15 + i),
            };
            var phone = $"281-555-01{i:00}";
            db.Users.Add(user);
            db.PatientProfiles.Add(new PatientProfile
            {
                User = user, DateOfBirth = p.Dob, Phone = phone, MiddleInitial = p.Mi, Gender = p.Gender, MaritalStatus = p.Marital,
                Address = Streets[i % Streets.Length], City = Cities[i % Cities.Length], State = "TX", Zip = $"775{98 - i % 5:00}",
                HomePhone = i % 3 == 0 ? $"281-555-02{i:00}" : null,
                SmsReminders = p.Sms, SmsRemindersChangedAtUtc = user.CreatedAt, CreatedAt = user.CreatedAt,
            });
            var legacy = new Patient { User = user, FullName = $"{p.First} {p.Last}", Phone = phone, Email = user.Email, CreatedAt = user.CreatedAt };
            db.Patients.Add(legacy);

            if (p.Company != "Self-pay")
                db.InsurancePolicies.Add(new InsurancePolicy
                {
                    User = user, Rank = "Primary", Company = p.Company, Relationship = "Self", InsuranceType = p.Type,
                    SubscriberId = $"DEMO{100000 + i * 7919}", GroupNumber = p.Group,
                    GuarantorFirstName = p.First, GuarantorLastName = p.Last, GuarantorDateOfBirth = p.Dob,
                    GuarantorAddress = Streets[i % Streets.Length], GuarantorCity = Cities[i % Cities.Length], GuarantorState = "TX",
                    GuarantorZip = $"775{98 - i % 5:00}", GuarantorPhone = phone, CreatedAt = user.CreatedAt,
                });

            var signed = $"{p.First} {p.Mi} {p.Last}";
            var authorization = JsonSerializer.Serialize(new
            {
                contactMethods = new[] { new { method = "Home Email Address", value = user.Email }, new { method = "Cell Telephone", value = phone } },
                authorizedPeople = i % 2 == 0 ? "" : "Spouse",
                sensitiveInformation = new { examinationResults = true, healthOrFitnessReports = i % 2 == 0, other = "" },
                purposes = new { atRequestOfIndividual = true, additionalMedicalCare = true, other = "" },
            });
            db.ConsentRecords.Add(new ConsentRecord { User = user, FormName = "HIPAA consent", FormVersion = "2026-10-v2", SignedName = signed, SignedAtUtc = user.CreatedAt, AuthorizationJson = authorization });
            db.ConsentRecords.Add(new ConsentRecord { User = user, FormName = "Informed consent", FormVersion = "2026-10-v2", SignedName = signed, SignedAtUtc = user.CreatedAt });

            if (p.Health) db.QuestionnaireResponses.Add(new QuestionnaireResponse { User = user, Kind = "health", AnswersJson = HealthAnswers(i, joined), SubmittedAtUtc = user.CreatedAt.AddMinutes(20) });
            if (p.Fitness) db.QuestionnaireResponses.Add(new QuestionnaireResponse { User = user, Kind = "fitness", AnswersJson = FitnessAnswers(i), SubmittedAtUtc = user.CreatedAt.AddMinutes(30) });

            accounts.Add((p, user, legacy));
        }
        await db.SaveChangesAsync();

        // ---- Appointments ----
        void Visit(int who, DateOnly day, int hour, int minute, VisitType type, AppointmentStatus status, bool checkedIn = false, bool noShow = false)
        {
            var a = accounts[who];
            db.Appointments.Add(new Appointment
            {
                PatientId = a.Legacy.Id, UserId = a.U.Id, ServiceId = Service(who), Date = day, Time = new TimeOnly(hour, minute),
                VisitType = type, Status = status, CreatedAt = a.U.CreatedAt,
                CheckedInAtUtc = checkedIn ? ToUtc(day, hour, minute + 5) : null,
                NoShowAtUtc = noShow ? ToUtc(day, hour, minute + 30) : null,
            });
        }
        // Earlier visits (so some patients count as "returning")
        int[] returning = [0, 1, 3, 4, 5, 7, 9, 10];
        foreach (var who in returning)
        {
            var first = today.AddDays(-Math.Min(People[who].JoinedDaysAgo, 40) + 1);
            Visit(who, first, 10, 0, VisitType.NewPatient, AppointmentStatus.Completed);
            Visit(who, today.AddDays(-7 - who % 5), 14, 30, VisitType.FollowUp, AppointmentStatus.Completed);   // last week, after the first visit
        }
        // Earlier this week
        var monday = today.AddDays(-(((int)today.DayOfWeek + 6) % 7));
        for (var d = monday; d < today; d = d.AddDays(1))
        {
            Visit(7, d, 9, 30, VisitType.FollowUp, AppointmentStatus.Completed, checkedIn: true);
            Visit(9, d, 13, 0, VisitType.FollowUp, AppointmentStatus.Completed, checkedIn: true);
        }
        // Today: one checked in, one no-show, the rest still to come (one with forms missing)
        Visit(5, today, 9, 0, VisitType.FollowUp, AppointmentStatus.NoShow, noShow: true);
        Visit(0, today, 9, 30, VisitType.FollowUp, AppointmentStatus.CheckedIn, checkedIn: true);
        Visit(1, today, 11, 0, VisitType.FollowUp, AppointmentStatus.Confirmed);
        Visit(2, today, 13, 30, VisitType.NewPatient, AppointmentStatus.Confirmed);
        Visit(3, today, 15, 0, VisitType.FollowUp, AppointmentStatus.Confirmed);
        Visit(6, today, 16, 0, VisitType.NewPatient, AppointmentStatus.Requested);
        // Coming up
        Visit(4, today.AddDays(1), 10, 30, VisitType.FollowUp, AppointmentStatus.Confirmed);
        Visit(8, today.AddDays(2), 9, 30, VisitType.NewPatient, AppointmentStatus.Requested);
        Visit(10, today.AddDays(6), 11, 0, VisitType.FollowUp, AppointmentStatus.Confirmed);
        Visit(11, today.AddDays(7), 14, 0, VisitType.NewPatient, AppointmentStatus.Requested);
        await db.SaveChangesAsync();

        logger.LogInformation("Demo data added: {Patients} patients and {Visits} appointments. Sign in as any demo patient, e.g. {Email}.",
            accounts.Count, await db.Appointments.CountAsync(), accounts[0].U.Email);
    }

    // Health Inventory: { inventoryDate, complaints: { key: { leftPain, rightPain, desireTreatment } }, notes }
    private static readonly string[] Areas = ["headache", "tmj", "neckPain", "shoulderPain", "shoulderBladePain", "upperArm", "elbow", "lowerArm", "wrist", "hand", "fingers", "midBackPain", "lowBackPain", "buttockPain", "hipPain", "upperLeg", "kneePain", "lowerLeg", "ankle", "foot", "toes"];
    private static string HealthAnswers(int seed, DateOnly date)
    {
        var complaints = new Dictionary<string, object>();
        for (var k = 0; k < Areas.Length; k++)
        {
            var hurts = (k + seed) % 3 == 0;
            int left = hurts ? 3 + (k * 7 + seed) % 6 : 0, right = hurts ? 2 + (k * 5 + seed) % 7 : 0;
            complaints[Areas[k]] = new { leftPain = left, rightPain = right, desireTreatment = hurts && left + right > 8 ? 1 : 0 };
        }
        return JsonSerializer.Serialize(new { inventoryDate = date.ToString("yyyy-MM-dd"), complaints, notes = seed % 2 == 0 ? "Stiff in the mornings." : "" });
    }

    // Fitness: { rows: { key: { status, desireChange, text } }, otherComplaints }
    private static readonly string[] Habits = ["nutrition", "exercise", "weight", "flexibility", "stress", "diabetes", "sleep", "addictive", "cardio", "cancer", "lab"];
    private static string FitnessAnswers(int seed)
    {
        var rows = new Dictionary<string, object>();
        for (var k = 0; k < Habits.Length; k++)
        {
            var problem = (k + seed) % 4 == 0;
            rows[Habits[k]] = new { status = problem ? "Have Problem" : "No Problem", desireChange = problem && k % 2 == 0, text = "" };
        }
        return JsonSerializer.Serialize(new { rows, otherComplaints = "" });
    }
}
