using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ChiroPortal_Backend.Migrations
{
    /// <inheritdoc />
    public partial class VisitTreatmentPlan : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "TreatmentProcedures",
                columns: table => new
                {
                    Code = table.Column<string>(type: "nvarchar(30)", maxLength: 30, nullable: false),
                    Name = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                    UnitPrice = table.Column<decimal>(type: "decimal(12,2)", precision: 12, scale: 2, nullable: false),
                    TreatmentPrice = table.Column<decimal>(type: "decimal(12,2)", precision: 12, scale: 2, nullable: false),
                    Dme = table.Column<bool>(type: "bit", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_TreatmentProcedures", x => x.Code);
                });

            migrationBuilder.CreateTable(
                name: "TreatmentPlanServices",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    ChartSectionId = table.Column<int>(type: "int", nullable: false),
                    Position = table.Column<int>(type: "int", nullable: false),
                    ProcedureCode = table.Column<string>(type: "nvarchar(30)", maxLength: 30, nullable: false),
                    Price = table.Column<decimal>(type: "decimal(12,2)", precision: 12, scale: 2, nullable: false),
                    DetailsJson = table.Column<string>(type: "nvarchar(max)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_TreatmentPlanServices", x => x.Id);
                    table.ForeignKey(
                        name: "FK_TreatmentPlanServices_ChartSections_ChartSectionId",
                        column: x => x.ChartSectionId,
                        principalTable: "ChartSections",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_TreatmentPlanServices_TreatmentProcedures_ProcedureCode",
                        column: x => x.ProcedureCode,
                        principalTable: "TreatmentProcedures",
                        principalColumn: "Code",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "TreatmentPlanLocations",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    TreatmentPlanServiceId = table.Column<int>(type: "int", nullable: false),
                    Position = table.Column<int>(type: "int", nullable: false),
                    Location = table.Column<string>(type: "nvarchar(160)", maxLength: 160, nullable: false),
                    Direction = table.Column<string>(type: "nvarchar(12)", maxLength: 12, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_TreatmentPlanLocations", x => x.Id);
                    table.ForeignKey(
                        name: "FK_TreatmentPlanLocations_TreatmentPlanServices_TreatmentPlanServiceId",
                        column: x => x.TreatmentPlanServiceId,
                        principalTable: "TreatmentPlanServices",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            // Clinic catalog from SimplifiedProcedureList1, including both supplied prices.
            migrationBuilder.Sql("""
                INSERT INTO TreatmentProcedures (Code, Name, UnitPrice, TreatmentPrice, Dme) VALUES
                (N'Iso D3', N'Iso D3 90ct', 21, 21, 0),
                (N'73110', N'Wrist', 35, 35, 0),
                (N'97010', N'Cold / Heat Pack', 8, 8, 0),
                (N'97012', N'Traction, intersegmental', 18, 15, 0),
                (N'97014', N'Electric Muscle Stimulation', 16, 15, 0),
                (N'97018', N'Paraffin Bath', 15, 15, 0),
                (N'97035', N'UltraSound', 17, 15, 0),
                (N'97110', N'Therapeutic Procedure', 35, 25, 0),
                (N'97112', N'Neuromuscular Re-education', 41, 25, 0),
                (N'97116', N'Gait Training - Treadmill, Stepper, Elliptical', 35, 25, 0),
                (N'97122', N'Manual Traction Therapy', 20, 20, 0),
                (N'97124', N'Massage', 34, 22, 0),
                (N'97139', N'Jeanie Rub', 15, 15, 0),
                (N'97140', N'Manual Therapy Techniques', 32, 20, 0),
                (N'97150', N'Therapeutic Procedure Group', 25, 25, 0),
                (N'97530', N'Therapeutic Activities', 46, 30, 0),
                (N'97535', N'Self Care, Activities of Daily Living', 39, 30, 0),
                (N'97703', N'Orthotics Checkout', 75, 75, 0),
                (N'97750', N'Physical Performance Testing', 40, 30, 0),
                (N'97760', N'Orthotic Assessment & Training', 30, 30, 0),
                (N'97780', N'Acupuncture Without Electrical Stim', 60, 60, 0),
                (N'97781', N'Acupuncture With Electrical Stim', 75, 70, 0),
                (N'98940', N'C M T (Spinal, 1-2 Regions)', 35, 35, 0),
                (N'98941', N'CMT (Spinal, 3-4 Regions)', 45, 45, 0),
                (N'98942', N'CMT (Spinal, 5 Regions)', 55, 55, 0),
                (N'98943', N'C M T (Extraspinal, 1 or more Regions)', 25, 25, 0),
                (N'99002', N'Fitting of orthotics', 40, 40, 0),
                (N'99050', N'After Hours Care', 70, 70, 0),
                (N'99070', N'Supplies, Materials - Level II', 79, 79, 0),
                (N'99078', N'Group Education Classes', 20, 20, 0),
                (N'99080', N'Narrative Report (2 pages)', 150, 150, 0),
                (N'99090', N'Analysis Clinical Data Stored', 80, 80, 0),
                (N'99201', N'Initial Exam - Focused', 40, 30, 0),
                (N'99202', N'Initial Exam - Expanded', 70, 70, 0),
                (N'99203', N'Initial Exam -Detailed', 100, 100, 0),
                (N'99204', N'Initial Exam - Comprehensive', 140, 140, 0),
                (N'99205', N'Initial Exam- Extended', 180, 160, 0),
                (N'99211', N'Office visit', 30, 30, 0),
                (N'99212', N'Office Visit-Limited', 50, 50, 0),
                (N'99213', N'Office Visit - Expanded', 70, 70, 0),
                (N'99214', N'E/M same day CMT', 100, 100, 0),
                (N'99215', N'Comprehensive Exam/high complx', 125, 125, 0),
                (N'99354', N'Prolonged provider service-face to face', 100, 100, 0),
                (N'99384', N'Preventive visit, new age 12-17', 150, 150, 0),
                (N'99385', N'Preventive visit, new age 18-39', 150, 150, 0),
                (N'99386', N'Preventive visit, new age 40-64', 150, 150, 0),
                (N'99387', N'Preventive visit, new age 65+', 150, 150, 0),
                (N'99394', N'ESTB/Preventive Maint; 12-17', 100, 100, 0),
                (N'99395', N'ESTB/Preventive Maint;18-39', 100, 100, 0),
                (N'99396', N'ESTB/Preventive Maint;40-64', 100, 100, 0),
                (N'99442', N'Dr/Patient counseling', 32, 32, 0),
                (N'G0283', N'Electrical Muscle Stimulation - Medicare', 17, 15, 0),
                (N'S9090', N'IDD Table', 100, 100, 0);
                """);

            migrationBuilder.CreateIndex(
                name: "IX_TreatmentPlanLocations_TreatmentPlanServiceId",
                table: "TreatmentPlanLocations",
                column: "TreatmentPlanServiceId");

            migrationBuilder.CreateIndex(
                name: "IX_TreatmentPlanServices_ChartSectionId_Position",
                table: "TreatmentPlanServices",
                columns: new[] { "ChartSectionId", "Position" });

            migrationBuilder.CreateIndex(
                name: "IX_TreatmentPlanServices_ProcedureCode",
                table: "TreatmentPlanServices",
                column: "ProcedureCode");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "TreatmentPlanLocations");

            migrationBuilder.DropTable(
                name: "TreatmentPlanServices");

            migrationBuilder.DropTable(
                name: "TreatmentProcedures");
        }
    }
}
