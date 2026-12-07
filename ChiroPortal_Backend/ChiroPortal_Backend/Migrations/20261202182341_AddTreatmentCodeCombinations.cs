using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ChiroPortal_Backend.Migrations
{
    /// <inheritdoc />
    public partial class AddTreatmentCodeCombinations : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "TreatmentCombinationMembers",
                columns: table => new
                {
                    CombinationCode = table.Column<string>(type: "nvarchar(60)", maxLength: 60, nullable: false),
                    ProcedureCode = table.Column<string>(type: "nvarchar(30)", maxLength: 30, nullable: false),
                    Position = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_TreatmentCombinationMembers", x => new { x.CombinationCode, x.ProcedureCode });
                    table.ForeignKey(
                        name: "FK_TreatmentCombinationMembers_TreatmentProcedures_ProcedureCode",
                        column: x => x.ProcedureCode,
                        principalTable: "TreatmentProcedures",
                        principalColumn: "Code",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_TreatmentCombinationMembers_CombinationCode_Position",
                table: "TreatmentCombinationMembers",
                columns: new[] { "CombinationCode", "Position" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_TreatmentCombinationMembers_ProcedureCode",
                table: "TreatmentCombinationMembers",
                column: "ProcedureCode");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "TreatmentCombinationMembers");
        }
    }
}
