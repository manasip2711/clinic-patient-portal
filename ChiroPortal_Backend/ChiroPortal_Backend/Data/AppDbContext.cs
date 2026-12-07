using Microsoft.EntityFrameworkCore;
using ChiroPortal_Backend.Models;

namespace ChiroPortal_Backend.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<Role> Roles => Set<Role>();
    public DbSet<User> Users => Set<User>();
    public DbSet<Service> Services => Set<Service>();
    public DbSet<InsurancePlan> InsurancePlans => Set<InsurancePlan>();
    public DbSet<ClinicHour> ClinicHours => Set<ClinicHour>();
    public DbSet<Patient> Patients => Set<Patient>();
    public DbSet<Appointment> Appointments => Set<Appointment>();
    public DbSet<PatientProfile> PatientProfiles => Set<PatientProfile>();
    public DbSet<PatientDocument> PatientDocuments => Set<PatientDocument>();
    public DbSet<ConsentRecord> ConsentRecords => Set<ConsentRecord>();
    public DbSet<InsurancePolicy> InsurancePolicies => Set<InsurancePolicy>();
    public DbSet<PortalForm> PortalForms => Set<PortalForm>();
    public DbSet<ClinicalEncounter> ClinicalEncounters => Set<ClinicalEncounter>();
    public DbSet<PortalReport> PortalReports => Set<PortalReport>();
    public DbSet<ClinicalNote> ClinicalNotes => Set<ClinicalNote>();
    public DbSet<PortalAuditEvent> PortalAuditEvents => Set<PortalAuditEvent>();
    public DbSet<QuestionnaireResponse> QuestionnaireResponses => Set<QuestionnaireResponse>();
    public DbSet<AcuityAppointment> AcuityAppointments => Set<AcuityAppointment>();
    // Doctor portal chart (menu items 1 to 9)
    public DbSet<ChartSection> ChartSections => Set<ChartSection>();
    public DbSet<FindingsDelivery> FindingsDeliveries => Set<FindingsDelivery>();
    public DbSet<VisitBill> VisitBills => Set<VisitBill>();
    public DbSet<ClinicalRecording> ClinicalRecordings => Set<ClinicalRecording>();
    public DbSet<AddedReferralDoctor> AddedReferralDoctors => Set<AddedReferralDoctor>();
    public DbSet<ImagingCenter> ImagingCenters => Set<ImagingCenter>();
    public DbSet<ImagingResultFile> ImagingResultFiles => Set<ImagingResultFile>();
    public DbSet<TreatmentProcedure> TreatmentProcedures => Set<TreatmentProcedure>();
    public DbSet<TreatmentCombinationMember> TreatmentCombinationMembers => Set<TreatmentCombinationMember>();
    public DbSet<TreatmentPlanService> TreatmentPlanServices => Set<TreatmentPlanService>();
    public DbSet<TreatmentPlanLocation> TreatmentPlanLocations => Set<TreatmentPlanLocation>();
    // 3 · Examination: extremity exam tables (Exam Tables Design), the New exam procedure library and body fat norms
    public DbSet<AftExam> AftExams => Set<AftExam>();
    public DbSet<KneeExam> KneeExams => Set<KneeExam>();
    public DbSet<HipExam> HipExams => Set<HipExam>();
    public DbSet<ShoulderExam> ShoulderExams => Set<ShoulderExam>();
    public DbSet<ElbowExam> ElbowExams => Set<ElbowExam>();
    public DbSet<WristExam> WristExams => Set<WristExam>();
    public DbSet<HandFingerExam> HandFingerExams => Set<HandFingerExam>();
    public DbSet<ExamProcedure> ExamProcedures => Set<ExamProcedure>();
    public DbSet<BodyFatCalculation> BodyFatCalculations => Set<BodyFatCalculation>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<TreatmentCombinationMember>().HasOne<TreatmentProcedure>().WithMany()
            .HasForeignKey(m => m.ProcedureCode).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<VisitBill>(bill =>
        {
            bill.HasOne(b => b.Encounter).WithMany().HasForeignKey(b => b.EncounterId).OnDelete(DeleteBehavior.Restrict);
            bill.HasOne<User>().WithMany().HasForeignKey(b => b.PublishedById).OnDelete(DeleteBehavior.Restrict);
            bill.HasOne<User>().WithMany().HasForeignKey(b => b.SignedById).OnDelete(DeleteBehavior.Restrict);
            bill.ToTable(t => t.HasCheckConstraint("CK_VisitBills_Amount", "[AmountCents] BETWEEN 0 AND 99999999"));
        });
        modelBuilder.Entity<FindingsDelivery>().HasOne<User>().WithMany()
            .HasForeignKey(d => d.RecordedById).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<TreatmentPlanService>().HasOne(s => s.Procedure).WithMany()
            .HasForeignKey(s => s.ProcedureCode).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<Role>(e =>
        {
            e.Property(x => x.Id).ValueGeneratedNever();   // fixed ids: 1 = ADMIN, 2 = STAFF
            e.Property(x => x.RoleName).HasMaxLength(30).IsRequired();
            e.HasIndex(x => x.RoleName).IsUnique();
        });

        modelBuilder.Entity<User>(e =>
        {
            e.Property(x => x.Email).HasMaxLength(200).IsRequired();
            e.Property(x => x.FirstName).HasMaxLength(80);
            e.Property(x => x.LastName).HasMaxLength(80);
            e.HasIndex(x => x.Email).IsUnique();
            e.HasOne(x => x.Role).WithMany(r => r.Users).HasForeignKey(x => x.RoleId).OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<Service>(e =>
        {
            e.Property(x => x.Title).HasMaxLength(100).IsRequired();
            e.Property(x => x.Category).HasMaxLength(20).IsRequired();
            e.Property(x => x.Summary).HasMaxLength(300);
        });

        modelBuilder.Entity<InsurancePlan>(e =>
        {
            e.Property(x => x.Name).HasMaxLength(100).IsRequired();
        });

        modelBuilder.Entity<ClinicHour>(e =>
        {
            e.HasIndex(x => x.Day).IsUnique();   // one row per weekday
        });

        modelBuilder.Entity<Patient>(e =>
        {
            e.HasIndex(x => x.UserId).IsUnique().HasFilter("[UserId] IS NOT NULL");
            e.HasOne(x => x.User).WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Restrict);
            e.Property(x => x.FullName).HasMaxLength(120).IsRequired();
            e.Property(x => x.Phone).HasMaxLength(30).IsRequired();
            e.Property(x => x.Email).HasMaxLength(200);
            e.HasIndex(x => x.Phone);
        });

        modelBuilder.Entity<ClinicalEncounter>(e =>
        {
            e.HasOne(x => x.User).WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.Appointment).WithMany().HasForeignKey(x => x.AppointmentId).OnDelete(DeleteBehavior.Restrict);
            e.HasIndex(x => x.AppointmentId).IsUnique().HasFilter("[AppointmentId] IS NOT NULL");
        });
        modelBuilder.Entity<PortalForm>(e =>
        {
            e.HasIndex(x => new { x.UserId, x.Kind, x.EncounterId }).IsUnique().HasFilter("[IsSubmitted] = 0");
            e.HasOne(x => x.User).WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.Encounter).WithMany().HasForeignKey(x => x.EncounterId).OnDelete(DeleteBehavior.Restrict);
        });
        modelBuilder.Entity<PortalReport>(e =>
        {
            e.HasOne(x => x.User).WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.Encounter).WithMany().HasForeignKey(x => x.EncounterId).OnDelete(DeleteBehavior.Restrict);
        });
        modelBuilder.Entity<ClinicalNote>(e =>
        {
            e.HasOne(x => x.User).WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.Encounter).WithMany().HasForeignKey(x => x.EncounterId).OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<ChartSection>(e =>
        {
            e.HasOne(x => x.User).WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.Encounter).WithMany().HasForeignKey(x => x.EncounterId).OnDelete(DeleteBehavior.Restrict);
        });

        // Extremity exams: one row per visit, kept when the patient's other records are kept.
        foreach (var type in RegionExamTypes.ByKey.Values)
        {
            modelBuilder.Entity(type, e =>
            {
                e.HasOne(typeof(User), nameof(RegionExamBase.User)).WithMany().HasForeignKey(nameof(RegionExamBase.UserId)).OnDelete(DeleteBehavior.Restrict);
                e.HasOne(typeof(ClinicalEncounter), nameof(RegionExamBase.Encounter)).WithMany().HasForeignKey(nameof(RegionExamBase.EncounterId)).OnDelete(DeleteBehavior.Restrict);
            });
        }
        modelBuilder.Entity<ExamProcedure>().HasData(ExamProcedureSeed.Rows());
        // Fitness Exam Calculations: the supplied female 50th-percentile rows. Male rows were not supplied.
        modelBuilder.Entity<BodyFatCalculation>().HasData(
            new BodyFatCalculation { Id = 1, Gender = "F", Percentile = 50, AgeLow = 1, AgeHigh = 19, BF = 22.1m, Category = "Poor" },
            new BodyFatCalculation { Id = 2, Gender = "F", Percentile = 50, AgeLow = 20, AgeHigh = 29, BF = 22.1m, Category = "Poor" },
            new BodyFatCalculation { Id = 3, Gender = "F", Percentile = 50, AgeLow = 30, AgeHigh = 39, BF = 23.1m, Category = "Poor" },
            new BodyFatCalculation { Id = 4, Gender = "F", Percentile = 50, AgeLow = 40, AgeHigh = 49, BF = 26.4m, Category = "Very Poor" },
            new BodyFatCalculation { Id = 5, Gender = "F", Percentile = 50, AgeLow = 50, AgeHigh = 59, BF = 30.1m, Category = "Very Poor" },
            new BodyFatCalculation { Id = 6, Gender = "F", Percentile = 50, AgeLow = 60, AgeHigh = 100, BF = 30.9m, Category = "Very Poor" });

        modelBuilder.Entity<ClinicalRecording>(e =>
        {
            e.HasOne(x => x.User).WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.Encounter).WithMany().HasForeignKey(x => x.EncounterId).OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<Appointment>(e =>
        {
            e.Property(x => x.VisitType).HasConversion<string>().HasMaxLength(20);
            e.Property(x => x.Status).HasConversion<string>().HasMaxLength(20);
            e.Property(x => x.Notes).HasMaxLength(500);
            e.HasIndex(x => new { x.Date, x.Time });
            e.HasOne(x => x.Patient).WithMany(p => p.Appointments).HasForeignKey(x => x.PatientId);
            e.HasOne(x => x.Service).WithMany().HasForeignKey(x => x.ServiceId).OnDelete(DeleteBehavior.SetNull);
            e.HasOne(x => x.User).WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.NoAction);
        });

        // Visits booked online in Acuity Scheduling (removed together with the patient's account)
        modelBuilder.Entity<AcuityAppointment>(e =>
        {
            e.HasOne(x => x.User).WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
            e.HasIndex(x => new { x.UserId, x.Date });
        });
    }
}
