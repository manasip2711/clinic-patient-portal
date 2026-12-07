using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ChiroPortal_Backend.Migrations
{
    /// <inheritdoc />
    public partial class AddFindingsDeliveries : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "FindingsDeliveries",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ReportId = table.Column<int>(type: "int", nullable: false),
                    RecordedById = table.Column<int>(type: "int", nullable: false),
                    RecordedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    RecipientType = table.Column<string>(type: "nvarchar(24)", maxLength: 24, nullable: false),
                    RecipientName = table.Column<string>(type: "nvarchar(160)", maxLength: 160, nullable: false),
                    Method = table.Column<string>(type: "nvarchar(12)", maxLength: 12, nullable: false),
                    Destination = table.Column<string>(type: "nvarchar(254)", maxLength: 254, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_FindingsDeliveries", x => x.Id);
                    table.ForeignKey(
                        name: "FK_FindingsDeliveries_Users_RecordedById",
                        column: x => x.RecordedById,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_FindingsDeliveries_PortalReports_ReportId",
                        column: x => x.ReportId,
                        principalTable: "PortalReports",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_FindingsDeliveries_RecordedById",
                table: "FindingsDeliveries",
                column: "RecordedById");

            migrationBuilder.CreateIndex(
                name: "IX_FindingsDeliveries_ReportId_RecordedAtUtc",
                table: "FindingsDeliveries",
                columns: new[] { "ReportId", "RecordedAtUtc" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "FindingsDeliveries");
        }
    }
}
