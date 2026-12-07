using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using ChiroPortal_Backend.Data;
using ChiroPortal_Backend.Helpers;
using ChiroPortal_Backend.Models;
using ChiroPortal_Backend.Models.DTOs;

namespace ChiroPortal_Backend.Services;

/// <summary>
/// Creates a patient account from the sign-up:
/// User (login) + PatientProfile (personal details) + InsurancePolicy rows (primary / secondary)
/// + PatientDocument rows (card photos) + ConsentRecord (signature and HIPAA choices).
/// Everything is saved together, so a patient is never left half-registered.
/// </summary>
public class PatientSignupService : IPatientSignupService
{
    private const int PatientRoleId = 3;
    internal const long MaxPhotoBytes = 8 * 1024 * 1024;   // 8 MB per photo

    private readonly AppDbContext _db;
    private readonly IWebHostEnvironment _env;
    private readonly ILogger<PatientSignupService> _logger;

    public PatientSignupService(AppDbContext db, IWebHostEnvironment env, ILogger<PatientSignupService> logger)
    {
        _db = db;
        _env = env;
        _logger = logger;
    }

    /// <summary>Folder for card photos. It is OUTSIDE wwwroot, so the files are never served publicly.</summary>
    private string DocumentsFolder => Path.Combine(_env.ContentRootPath, "App_Data", "patient-documents");

    public async Task<bool> IsEmailAvailableAsync(string email)
    {
        var normalized = email.Trim().ToLowerInvariant();
        return !await _db.Users.AnyAsync(u => u.Email == normalized);
    }

    public async Task<(PatientSignupResult Result, PatientSignupResponse? Data, string? Error)> RegisterAsync(
        PatientSignupRequest request, string? ipAddress)
    {
        var email = request.Email.Trim().ToLowerInvariant();

        if (await _db.Users.AnyAsync(u => u.Email == email))
            return (PatientSignupResult.EmailTaken, null, "An account with this email already exists. Please sign in instead.");

        // ── Check the date of birth ──
        var dob = request.DateOfBirth!.Value;
        var today = DateOnly.FromDateTime(DateTimeHelper.GetCentralTime());
        if (dob > today || dob.Year < 1900)
            return (PatientSignupResult.Invalid, null, "Please check your date of birth.");

        // ── Check the photos BEFORE saving anything ──
        var uploads = new List<(string Type, IFormFile File, string Extension)>();
        foreach (var (type, file) in new[] { ("PhotoId", request.PhotoId), ("InsuranceCard", request.InsuranceCard), ("InsuranceCardBack", request.InsuranceCardBack),
                                             ("SecondaryInsuranceCard", request.SecondaryInsuranceCard), ("SecondaryInsuranceCardBack", request.SecondaryInsuranceCardBack) })
        {
            if (file == null || file.Length == 0) continue;

            if (file.Length > MaxPhotoBytes)
                return (PatientSignupResult.Invalid, null, "A photo is too large. Each photo must be under 8 MB.");

            var extension = await DetectImageExtensionAsync(file);
            if (extension == null)
                return (PatientSignupResult.Invalid, null, "Please upload photos only (JPG, PNG or WEBP).");

            uploads.Add((type, file, extension));
        }

        // ── Check the insurance plans (added) ──
        var policies = new List<InsurancePolicy>();
        foreach (var (rank, input) in new[] { ("Primary", request.Primary), ("Secondary", request.Secondary) })
        {
            var (policy, problem) = BuildPolicy(rank, input, today);
            if (problem != null) return (PatientSignupResult.Invalid, null, problem);
            if (policy != null) policies.Add(policy);
        }
        if (policies.Count > 0 && policies.All(p => p.Rank != "Primary"))
            return (PatientSignupResult.Invalid, null, "Please fill in your main insurance before the secondary insurance.");

        // ── Check the HIPAA choices are readable (added) ──
        if (!string.IsNullOrWhiteSpace(request.AuthorizationJson))
        {
            try { using var _ = JsonDocument.Parse(request.AuthorizationJson); }
            catch (JsonException) { return (PatientSignupResult.Invalid, null, "We could not read your consent choices. Please try again."); }
        }

        if (request.InformedConsentFormVersion == "2026-11-v4" &&
            (request.TelehealthConsentFormName != "Telehealth consent" || request.TelehealthConsentFormVersion != "2026-11-v1"))
            return (PatientSignupResult.Invalid, null, "Please reload the signup form and review all three consent forms before signing.");

        // ── Make sure the PATIENT role exists (older databases only have ADMIN and STAFF) ──
        if (!await _db.Roles.AnyAsync(r => r.Id == PatientRoleId))
            _db.Roles.Add(new Role { Id = PatientRoleId, RoleName = "PATIENT" });

        // ── Build the rows ──
        var user = new User
        {
            Email = email,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.Password),
            FirstName = request.FirstName.Trim(),
            LastName = request.LastName.Trim(),
            RoleId = PatientRoleId,
            IsAccessGranted = true,
            CreatedAt = DateTime.UtcNow
        };
        _db.Users.Add(user);
        _db.Patients.Add(new Patient
        {
            User = user,
            FullName = string.Join(" ", new[] { request.FirstName.Trim(), Clean(request.MiddleInitial), request.LastName.Trim() }.Where(x => !string.IsNullOrWhiteSpace(x))),
            Phone = request.Phone.Trim(),
            Email = email,
            CreatedAt = DateTime.UtcNow
        });

        _db.PatientProfiles.Add(new PatientProfile
        {
            User = user,
            DateOfBirth = dob,
            Phone = request.Phone.Trim(),
            MiddleInitial = Clean(request.MiddleInitial)?.ToUpperInvariant(),
            Gender = request.Gender.Trim(),
            MaritalStatus = Clean(request.MaritalStatus),
            Race = Clean(request.Race),
            Address = request.Address.Trim(),
            City = request.City.Trim(),
            State = request.State.Trim().ToUpperInvariant(),
            Zip = request.Zip.Trim(),
            HomePhone = Clean(request.HomePhone),
            WorkPhone = Clean(request.WorkPhone),
            SmsReminders = request.SmsReminders,
            SmsRemindersChangedAtUtc = DateTime.UtcNow,
            CreatedAt = DateTime.UtcNow
        });

        foreach (var policy in policies)
        {
            policy.User = user;
            _db.InsurancePolicies.Add(policy);
        }

        var signedAtUtc = DateTime.UtcNow;
        _db.ConsentRecords.Add(new ConsentRecord
        {
            User = user,
            FormName = request.ConsentFormName.Trim(),
            FormVersion = request.ConsentFormVersion.Trim(),
            SignedName = request.SignedName.Trim(),
            SignedAtUtc = signedAtUtc,
            IpAddress = ipAddress,
            AuthorizationJson = Clean(request.AuthorizationJson)
        });

        _db.ConsentRecords.Add(new ConsentRecord
        {
            User = user,
            FormName = request.InformedConsentFormName.Trim(),
            FormVersion = request.InformedConsentFormVersion.Trim(),
            SignedName = request.InformedConsentSignedName.Trim(),
            SignedAtUtc = signedAtUtc,
            IpAddress = ipAddress
        });

        // The telehealth consent (its own form since 2026-11; one signature covers all the forms)
        if (Clean(request.TelehealthConsentFormName) != null && Clean(request.TelehealthConsentFormVersion) != null)
        {
            _db.ConsentRecords.Add(new ConsentRecord
            {
                User = user,
                FormName = request.TelehealthConsentFormName!.Trim(),
                FormVersion = request.TelehealthConsentFormVersion!.Trim(),
                SignedName = request.InformedConsentSignedName.Trim(),
                SignedAtUtc = signedAtUtc,
                IpAddress = ipAddress
            });
        }

        // ── Save the photos to disk under random names, then save all rows in one go ──
        var savedPaths = new List<string>();
        try
        {
            Directory.CreateDirectory(DocumentsFolder);

            foreach (var (type, file, extension) in uploads)
            {
                var storedName = $"{Guid.NewGuid():N}{extension}";
                var fullPath = Path.Combine(DocumentsFolder, storedName);

                await using (var stream = new FileStream(fullPath, FileMode.CreateNew))
                {
                    await file.CopyToAsync(stream);
                }
                savedPaths.Add(fullPath);

                _db.PatientDocuments.Add(new PatientDocument
                {
                    User = user,
                    DocumentType = type,
                    StoredFileName = storedName,
                    ContentType = ContentTypeFor(extension),
                    SizeBytes = file.Length,
                    UploadedAt = DateTime.UtcNow
                });
            }

            await _db.SaveChangesAsync();   // one transaction: all rows are saved, or none
        }
        catch
        {
            // Something failed: remove any photos already written so nothing is left behind.
            foreach (var path in savedPaths)
            {
                try { File.Delete(path); } catch { /* best effort */ }
            }
            throw;
        }

        // Note: never log the password, date of birth, or photo contents.
        _logger.LogInformation("New patient signed up: user {UserId}, {DocumentCount} document(s)", user.Id, uploads.Count);

        return (PatientSignupResult.Created,
            new PatientSignupResponse { Id = user.Id, Message = "Sign up complete." },
            null);
    }

    /// <summary>Trims the text; empty text becomes null.</summary>
    internal static string? Clean(string? text) => string.IsNullOrWhiteSpace(text) ? null : text.Trim();

    /// <summary>
    /// Checks one insurance plan and turns it into a row.
    /// Returns (null, null) when there is no plan (nothing chosen, or company "None").
    /// </summary>
    internal static (InsurancePolicy? Policy, string? Error) BuildPolicy(string rank, InsuranceInput? input, DateOnly today)
    {
        var company = Clean(input?.Company);
        if (input == null || company == null || company.Equals("None", StringComparison.OrdinalIgnoreCase))
            return (null, null);

        var label = rank.ToLowerInvariant();   // "primary" or "secondary"

        if (Clean(input.Relationship) == null || Clean(input.InsuranceType) == null || Clean(input.SubscriberId) == null)
            return (null, $"Please fill in the {label} insurance details.");

        if (Clean(input.GuarantorFirstName) == null || Clean(input.GuarantorLastName) == null ||
            Clean(input.GuarantorAddress) == null || Clean(input.GuarantorCity) == null ||
            Clean(input.GuarantorState) == null || Clean(input.GuarantorZip) == null || input.GuarantorDateOfBirth == null)
            return (null, $"Please fill in the policy holder details for the {label} insurance.");

        var guarantorDob = input.GuarantorDateOfBirth.Value;
        if (guarantorDob > today || guarantorDob.Year < 1900)
            return (null, $"Please check the policy holder's date of birth for the {label} insurance.");

        return (new InsurancePolicy
        {
            Rank = rank,
            Company = company,
            Relationship = input.Relationship!.Trim(),
            InsuranceType = input.InsuranceType!.Trim(),
            SubscriberId = input.SubscriberId!.Trim(),
            GroupNumber = (input.Company?.Trim() ?? "").StartsWith("Medicare", StringComparison.OrdinalIgnoreCase) ? null : Clean(input.GroupNumber),   // original Medicare cards ("Medicare - Texas", ...) have no group number
            GuarantorFirstName = input.GuarantorFirstName!.Trim(),
            GuarantorLastName = input.GuarantorLastName!.Trim(),
            GuarantorDateOfBirth = guarantorDob,
            GuarantorAddress = input.GuarantorAddress!.Trim(),
            GuarantorCity = input.GuarantorCity!.Trim(),
            GuarantorState = input.GuarantorState!.Trim().ToUpperInvariant(),
            GuarantorZip = input.GuarantorZip!.Trim(),
            GuarantorPhone = Clean(input.GuarantorPhone),
            CreatedAt = DateTime.UtcNow
        }, null);
    }

    /// <summary>
    /// Looks at the first bytes of the file to confirm it really is a JPG, PNG or WEBP picture.
    /// (The file name and the type the browser reports can both be faked.)
    /// </summary>
    internal static async Task<string?> DetectImageExtensionAsync(IFormFile file)
    {
        var header = new byte[12];
        await using var stream = file.OpenReadStream();
        var read = await stream.ReadAsync(header.AsMemory(0, header.Length));
        if (read < 12) return null;

        if (header[0] == 0xFF && header[1] == 0xD8 && header[2] == 0xFF)
            return ".jpg";

        if (header[0] == 0x89 && header[1] == 0x50 && header[2] == 0x4E && header[3] == 0x47)
            return ".png";

        // WEBP: "RIFF" .... "WEBP"
        if (header[0] == 0x52 && header[1] == 0x49 && header[2] == 0x46 && header[3] == 0x46 &&
            header[8] == 0x57 && header[9] == 0x45 && header[10] == 0x42 && header[11] == 0x50)
            return ".webp";

        return null;
    }

    internal static string ContentTypeFor(string extension) => extension switch
    {
        ".jpg" => "image/jpeg",
        ".png" => "image/png",
        ".webp" => "image/webp",
        _ => "application/octet-stream"
    };
}
