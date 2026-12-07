using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ChiroPortal_Backend.Migrations
{
    /// <inheritdoc />
    public partial class AddDoctorChart : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "ExtrasJson",
                table: "ClinicalNotes",
                type: "nvarchar(max)",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<bool>(
                name: "IsReopened",
                table: "ClinicalNotes",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<DateTime>(
                name: "ResignedAtUtc",
                table: "ClinicalNotes",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "ResignedById",
                table: "ClinicalNotes",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "IntakeCompletedAtUtc",
                table: "ClinicalEncounters",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "VisitType",
                table: "ClinicalEncounters",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.CreateTable(
                name: "AddedReferralDoctors",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Name = table.Column<string>(type: "nvarchar(160)", maxLength: 160, nullable: false),
                    Organization = table.Column<string>(type: "nvarchar(160)", maxLength: 160, nullable: false),
                    Specialty = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: false),
                    SpecialtyGroup = table.Column<string>(type: "nvarchar(60)", maxLength: 60, nullable: false),
                    Phone = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: false),
                    Fax = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: false),
                    Address = table.Column<string>(type: "nvarchar(300)", maxLength: 300, nullable: false),
                    AddedById = table.Column<int>(type: "int", nullable: false),
                    AddedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AddedReferralDoctors", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "ChartSections",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    UserId = table.Column<int>(type: "int", nullable: false),
                    EncounterId = table.Column<int>(type: "int", nullable: false),
                    SectionCode = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    DataJson = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    UpdatedById = table.Column<int>(type: "int", nullable: false),
                    UpdatedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    RowVersion = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ChartSections", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ChartSections_ClinicalEncounters_EncounterId",
                        column: x => x.EncounterId,
                        principalTable: "ClinicalEncounters",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_ChartSections_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "ClinicalRecordings",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    UserId = table.Column<int>(type: "int", nullable: false),
                    EncounterId = table.Column<int>(type: "int", nullable: false),
                    StoredFileName = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    ContentType = table.Column<string>(type: "nvarchar(80)", maxLength: 80, nullable: false),
                    DurationSeconds = table.Column<double>(type: "float", nullable: false),
                    ConsentConfirmed = table.Column<bool>(type: "bit", nullable: false),
                    RecordedById = table.Column<int>(type: "int", nullable: false),
                    RecordedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ClinicalRecordings", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ClinicalRecordings_ClinicalEncounters_EncounterId",
                        column: x => x.EncounterId,
                        principalTable: "ClinicalEncounters",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_ClinicalRecordings_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_ChartSections_EncounterId_SectionCode",
                table: "ChartSections",
                columns: new[] { "EncounterId", "SectionCode" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_ChartSections_UserId_SectionCode",
                table: "ChartSections",
                columns: new[] { "UserId", "SectionCode" });

            migrationBuilder.CreateIndex(
                name: "IX_ClinicalRecordings_EncounterId",
                table: "ClinicalRecordings",
                column: "EncounterId");

            migrationBuilder.CreateIndex(
                name: "IX_ClinicalRecordings_StoredFileName",
                table: "ClinicalRecordings",
                column: "StoredFileName",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_ClinicalRecordings_UserId_RecordedAtUtc",
                table: "ClinicalRecordings",
                columns: new[] { "UserId", "RecordedAtUtc" });

            // Recordings saved before this update (one per note) are listed with the new recordings. The audio files stay where they are.
            // EXEC keeps this statement valid when the whole migration runs as one SQL script batch.
            migrationBuilder.Sql(@"EXEC(N'INSERT INTO ClinicalRecordings (UserId, EncounterId, StoredFileName, ContentType, DurationSeconds, ConsentConfirmed, RecordedById, RecordedAtUtc)
SELECT n.UserId, n.EncounterId, n.AudioFileName, ISNULL(n.AudioContentType, ''audio/webm''), n.AudioSeconds, n.RecordingConsentConfirmed, n.UpdatedById, n.UpdatedAtUtc
FROM ClinicalNotes n
WHERE n.AudioFileName IS NOT NULL')");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "AddedReferralDoctors");

            migrationBuilder.DropTable(
                name: "ChartSections");

            migrationBuilder.DropTable(
                name: "ClinicalRecordings");

            migrationBuilder.DropColumn(
                name: "ExtrasJson",
                table: "ClinicalNotes");

            migrationBuilder.DropColumn(
                name: "IsReopened",
                table: "ClinicalNotes");

            migrationBuilder.DropColumn(
                name: "ResignedAtUtc",
                table: "ClinicalNotes");

            migrationBuilder.DropColumn(
                name: "ResignedById",
                table: "ClinicalNotes");

            migrationBuilder.DropColumn(
                name: "IntakeCompletedAtUtc",
                table: "ClinicalEncounters");

            migrationBuilder.DropColumn(
                name: "VisitType",
                table: "ClinicalEncounters");
        }
    }
}
