using System.Text;
using System.Text.Json.Serialization;
using DotNetEnv;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using ChiroPortal_Backend.Data;
using ChiroPortal_Backend.Middleware;
using ChiroPortal_Backend.Repositories;
using ChiroPortal_Backend.Services;

// Loads .env from this folder so its entries are visible as environment variables.
Env.Load();

var builder = WebApplication.CreateBuilder(args);
builder.Configuration.AddEnvironmentVariables();

// ── CORS ──────────────────────────────────────────────────────────────
builder.Services.AddCors(options =>
{
    options.AddPolicy("FrontendPolicy", policy =>
    {
        // Local development + any hosted website address(es) in FrontendUrls (comma-separated, no trailing slash)
        var hosted = (Environment.GetEnvironmentVariable("FrontendUrls") ?? "")
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(url => url.TrimEnd('/'));
        policy.WithOrigins(new[] { "http://localhost:3000", "http://127.0.0.1:3000" }.Concat(hosted).ToArray())
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials();
    });
});

// ── DATABASE ──────────────────────────────────────────────────────────
var connectionString =
    Environment.GetEnvironmentVariable("DefaultConnection")
    ?? throw new InvalidOperationException("DefaultConnection not found. Copy .env.example to .env and fill it in.");

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlServer(connectionString));
builder.Services.AddSingleton(sp => SuggestionExamFields.Load(sp.GetRequiredService<IWebHostEnvironment>()));
builder.Services.AddHttpClient<TreatmentSuggestionService>(client => client.Timeout = TimeSpan.FromSeconds(75))
    .ConfigurePrimaryHttpMessageHandler(() => new HttpClientHandler { AllowAutoRedirect = false });

// ── JWT AUTH ──────────────────────────────────────────────────────────
var jwtSecret =
    Environment.GetEnvironmentVariable("JwtSecretKey")
    ?? builder.Configuration["Jwt:SecretKey"]
    ?? throw new InvalidOperationException("JWT secret key is not configured. Set JwtSecretKey in .env.");

if (Encoding.UTF8.GetByteCount(jwtSecret) < 32)
    throw new InvalidOperationException("JwtSecretKey must be at least 32 characters long.");

var jwtIssuer =
    Environment.GetEnvironmentVariable("JwtIssuer")
    ?? builder.Configuration["Jwt:Issuer"]
    ?? "ChiroPortalAPI";

var jwtAudience =
    Environment.GetEnvironmentVariable("JwtAudience")
    ?? builder.Configuration["Jwt:Audience"]
    ?? "ChiroPortalClient";

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer           = true,
            ValidateAudience         = true,
            ValidateLifetime         = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer              = jwtIssuer,
            ValidAudience            = jwtAudience,
            IssuerSigningKey         = new SymmetricSecurityKey(
                                           Encoding.UTF8.GetBytes(jwtSecret))
        };
    });

// ── AUTHORIZATION POLICIES ────────────────────────────────────────────
builder.Services.AddAuthorization(options =>
{
    options.AddPolicy("ManageAppointments", p => p.RequireClaim("permission", "manage_appointments"));
    options.AddPolicy("ManageContent",      p => p.RequireClaim("permission", "manage_content"));
    options.AddPolicy("ManageUsers",        p => p.RequireClaim("permission", "manage_users"));
    options.AddPolicy("Patient", p => p.RequireRole("PATIENT"));
});

// ── CONTROLLERS + OPENAPI ─────────────────────────────────────────────
builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.ReferenceHandler = ReferenceHandler.IgnoreCycles;
        options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
    });

if (builder.Environment.IsDevelopment())
{
    builder.Services.AddOpenApi();
}

// ── DEPENDENCY INJECTION ──────────────────────────────────────────────
builder.Services.AddScoped<IUserRepository,     UserRepository>();
builder.Services.AddScoped<ITokenService,       TokenService>();
builder.Services.AddScoped<IAuthService,        AuthService>();
builder.Services.AddSingleton<IEmailSender,     SmtpEmailSender>();   // e-mail (password reset); settings in .env
builder.Services.AddScoped<PasswordResetService>();
builder.Services.AddScoped<IAppointmentService, AppointmentService>();
builder.Services.AddScoped<IPatientSignupService, PatientSignupService>();
builder.Services.AddScoped<IPatientPortalService, PatientPortalService>();
builder.Services.AddSingleton<PatientQuestionnaireCatalog>();
builder.Services.AddSingleton<PortalCatalog>();
builder.Services.AddScoped<PortalService>();
builder.Services.AddScoped<PortalReportBuilder>();
builder.Services.AddHttpClient<SquareCheckout>(client => client.Timeout = TimeSpan.FromSeconds(15));
// Pick lists for the doctor portal (diagnosis codes, imaging centers, referral doctors), read from Config/doctorReference
builder.Services.AddSingleton<DoctorReferenceData>();

// Acuity Scheduling (online booking, like the earlier fitness portal). Keys go in .env: AcuityUserId, AcuityApiKey.
// Without them the site still works; patients just do not see Acuity bookings.
builder.Services.AddHttpClient<IAcuityService, AcuityService>(client =>
{
    client.BaseAddress = new Uri("https://acuityscheduling.com/api/v1/");
    client.Timeout = TimeSpan.FromSeconds(10);
});
builder.Services.AddScoped<IAcuitySyncService, AcuitySyncService>();

// ─────────────────────────────────────────────────────────────────────
var app = builder.Build();

// ── DB SEEDER ─────────────────────────────────────────────────────────
if (string.Equals(Environment.GetEnvironmentVariable("EnableDbSeeder"), "true", StringComparison.OrdinalIgnoreCase))
{
    await DbSeeder.SeedAsync(app.Services);
}
// Made-up demo patients/appointments: only when SeedDemoData=true AND the database has no patients yet
if (string.Equals(Environment.GetEnvironmentVariable("SeedDemoData"), "true", StringComparison.OrdinalIgnoreCase))
{
    await DemoSeeder.SeedAsync(app.Services);
}

// ── MIDDLEWARE PIPELINE ───────────────────────────────────────────────
app.UseMiddleware<GlobalExceptionHandlingMiddleware>();

// OpenAPI JSON at /openapi/v1.json, Swagger UI at /swagger (Development only)
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.MapGet("/", () => Results.Redirect("/swagger")).ExcludeFromDescription();
}

// Anonymous connectivity check (no JWT). Use: GET /api/ping
app.MapGet("/api/ping", () => Results.Ok(new { status = "ok", utc = DateTime.UtcNow }))
    .WithName("HealthPing")
    .WithTags("Health");

// In Development stay on http://localhost:5223 so the React app (http://localhost:3000)
// avoids redirect / certificate mismatches.
if (!app.Environment.IsDevelopment())
{
    app.UseHttpsRedirection();
}

// CORS must run before endpoints that issue responses to browser clients.
app.UseCors("FrontendPolicy");

app.UseAuthentication();
app.UseAuthorization();

if (app.Environment.IsDevelopment())
{
    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint("/openapi/v1.json", "Demo Chiropractic Clinic API v1");
        options.RoutePrefix = "swagger";
    });
}

// ── CONTROLLERS ───────────────────────────────────────────────────────
app.MapControllers();

app.Run();
