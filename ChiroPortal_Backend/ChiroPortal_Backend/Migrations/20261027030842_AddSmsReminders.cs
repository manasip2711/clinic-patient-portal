using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ChiroPortal_Backend.Migrations
{
    /// <inheritdoc />
    public partial class AddSmsReminders : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "SmsReminders",
                table: "PatientProfiles",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<DateTime>(
                name: "SmsRemindersChangedAtUtc",
                table: "PatientProfiles",
                type: "datetime2",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "SmsReminders",
                table: "PatientProfiles");

            migrationBuilder.DropColumn(
                name: "SmsRemindersChangedAtUtc",
                table: "PatientProfiles");
        }
    }
}
