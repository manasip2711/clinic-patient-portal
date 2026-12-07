using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ChiroPortal_Backend.Migrations
{
    /// <inheritdoc />
    public partial class AddFullSignupDetails : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Address",
                table: "PatientProfiles",
                type: "nvarchar(200)",
                maxLength: 200,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "City",
                table: "PatientProfiles",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "Gender",
                table: "PatientProfiles",
                type: "nvarchar(30)",
                maxLength: 30,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "HomePhone",
                table: "PatientProfiles",
                type: "nvarchar(30)",
                maxLength: 30,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "MaritalStatus",
                table: "PatientProfiles",
                type: "nvarchar(30)",
                maxLength: 30,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "MiddleInitial",
                table: "PatientProfiles",
                type: "nvarchar(1)",
                maxLength: 1,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Race",
                table: "PatientProfiles",
                type: "nvarchar(60)",
                maxLength: 60,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "State",
                table: "PatientProfiles",
                type: "nvarchar(2)",
                maxLength: 2,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "WorkPhone",
                table: "PatientProfiles",
                type: "nvarchar(30)",
                maxLength: 30,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Zip",
                table: "PatientProfiles",
                type: "nvarchar(10)",
                maxLength: 10,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "AuthorizationJson",
                table: "ConsentRecords",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "InsurancePolicies",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    UserId = table.Column<int>(type: "int", nullable: false),
                    Rank = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    Company = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    Relationship = table.Column<string>(type: "nvarchar(30)", maxLength: 30, nullable: false),
                    InsuranceType = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    SubscriberId = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    GroupNumber = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: true),
                    GuarantorFirstName = table.Column<string>(type: "nvarchar(80)", maxLength: 80, nullable: false),
                    GuarantorLastName = table.Column<string>(type: "nvarchar(80)", maxLength: 80, nullable: false),
                    GuarantorDateOfBirth = table.Column<DateOnly>(type: "date", nullable: false),
                    GuarantorAddress = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                    GuarantorCity = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    GuarantorState = table.Column<string>(type: "nvarchar(2)", maxLength: 2, nullable: false),
                    GuarantorZip = table.Column<string>(type: "nvarchar(10)", maxLength: 10, nullable: false),
                    GuarantorPhone = table.Column<string>(type: "nvarchar(30)", maxLength: 30, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_InsurancePolicies", x => x.Id);
                    table.ForeignKey(
                        name: "FK_InsurancePolicies_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_InsurancePolicies_UserId",
                table: "InsurancePolicies",
                column: "UserId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "InsurancePolicies");

            migrationBuilder.DropColumn(
                name: "Address",
                table: "PatientProfiles");

            migrationBuilder.DropColumn(
                name: "City",
                table: "PatientProfiles");

            migrationBuilder.DropColumn(
                name: "Gender",
                table: "PatientProfiles");

            migrationBuilder.DropColumn(
                name: "HomePhone",
                table: "PatientProfiles");

            migrationBuilder.DropColumn(
                name: "MaritalStatus",
                table: "PatientProfiles");

            migrationBuilder.DropColumn(
                name: "MiddleInitial",
                table: "PatientProfiles");

            migrationBuilder.DropColumn(
                name: "Race",
                table: "PatientProfiles");

            migrationBuilder.DropColumn(
                name: "State",
                table: "PatientProfiles");

            migrationBuilder.DropColumn(
                name: "WorkPhone",
                table: "PatientProfiles");

            migrationBuilder.DropColumn(
                name: "Zip",
                table: "PatientProfiles");

            migrationBuilder.DropColumn(
                name: "AuthorizationJson",
                table: "ConsentRecords");
        }
    }
}
