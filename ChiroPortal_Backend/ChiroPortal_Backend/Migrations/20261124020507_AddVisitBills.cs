using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ChiroPortal_Backend.Migrations
{
    /// <inheritdoc />
    public partial class AddVisitBills : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "VisitBills",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    EncounterId = table.Column<int>(type: "int", nullable: false),
                    PublishedById = table.Column<int>(type: "int", nullable: false),
                    PublishedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    BillDate = table.Column<DateOnly>(type: "date", nullable: false),
                    AmountCents = table.Column<long>(type: "bigint", nullable: false),
                    Description = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: false),
                    FinancialTerms = table.Column<string>(type: "nvarchar(4000)", maxLength: 4000, nullable: false),
                    AcknowledgmentText = table.Column<string>(type: "nvarchar(1500)", maxLength: 1500, nullable: false),
                    SignedName = table.Column<string>(type: "nvarchar(160)", maxLength: 160, nullable: true),
                    SignedById = table.Column<int>(type: "int", nullable: true),
                    SignedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: true),
                    SquareEnvironment = table.Column<string>(type: "nvarchar(12)", maxLength: 12, nullable: true),
                    SquareLocationId = table.Column<string>(type: "nvarchar(192)", maxLength: 192, nullable: true),
                    SquareOrderId = table.Column<string>(type: "nvarchar(192)", maxLength: 192, nullable: true),
                    SquareCheckoutUrl = table.Column<string>(type: "nvarchar(512)", maxLength: 512, nullable: true),
                    SquarePaymentId = table.Column<string>(type: "nvarchar(192)", maxLength: 192, nullable: true),
                    PaidAtUtc = table.Column<DateTime>(type: "datetime2", nullable: true),
                    RowVersion = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_VisitBills", x => x.Id);
                    table.CheckConstraint("CK_VisitBills_Amount", "[AmountCents] BETWEEN 0 AND 99999999");
                    table.ForeignKey(
                        name: "FK_VisitBills_ClinicalEncounters_EncounterId",
                        column: x => x.EncounterId,
                        principalTable: "ClinicalEncounters",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_VisitBills_Users_PublishedById",
                        column: x => x.PublishedById,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_VisitBills_Users_SignedById",
                        column: x => x.SignedById,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_VisitBills_EncounterId",
                table: "VisitBills",
                column: "EncounterId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_VisitBills_PublishedById",
                table: "VisitBills",
                column: "PublishedById");

            migrationBuilder.CreateIndex(
                name: "IX_VisitBills_SignedById",
                table: "VisitBills",
                column: "SignedById");

            migrationBuilder.CreateIndex(
                name: "IX_VisitBills_SquareOrderId",
                table: "VisitBills",
                column: "SquareOrderId",
                unique: true,
                filter: "[SquareOrderId] IS NOT NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "VisitBills");
        }
    }
}
