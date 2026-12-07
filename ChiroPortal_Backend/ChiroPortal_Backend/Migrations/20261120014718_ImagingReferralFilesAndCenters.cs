using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ChiroPortal_Backend.Migrations
{
    /// <inheritdoc />
    public partial class ImagingReferralFilesAndCenters : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "ImagingCenters",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Name = table.Column<string>(type: "nvarchar(160)", maxLength: 160, nullable: false),
                    Address = table.Column<string>(type: "nvarchar(300)", maxLength: 300, nullable: false),
                    Phone = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    RecordsFax = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    SchedulingPhone = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    SchedulingFax = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    Email = table.Column<string>(type: "nvarchar(254)", maxLength: 254, nullable: false),
                    RowVersion = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ImagingCenters", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "ImagingResultFiles",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ChartSectionId = table.Column<int>(type: "int", nullable: false),
                    ReferralKey = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: false),
                    FileName = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                    Content = table.Column<byte[]>(type: "varbinary(max)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ImagingResultFiles", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ImagingResultFiles_ChartSections_ChartSectionId",
                        column: x => x.ChartSectionId,
                        principalTable: "ChartSections",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            // Sample imaging centers (fictional, portfolio version).
            migrationBuilder.Sql("""
                INSERT INTO ImagingCenters (Name, Address, Phone, RecordsFax, SchedulingPhone, SchedulingFax, Email) VALUES
                (N'Springfield Imaging Center', N'200 Example Blvd, Springfield, TX 75000', N'555-010-0201', N'555-010-0202', N'555-010-0201', N'555-010-0202', N''),
                (N'Riverside MRI', N'45 River Road, Springfield, TX 75001', N'555-010-0211', N'555-010-0212', N'555-010-0211', N'555-010-0212', N''),
                (N'Lakeview Diagnostic Radiology', N'9 Lakeview Drive, Shelbyville, TX 75002', N'555-010-0221', N'555-010-0222', N'', N'555-010-0222', N''),
                (N'Hillcrest Open MRI', N'310 Hillcrest Ave, Shelbyville, TX 75003', N'555-010-0231', N'555-010-0232', N'555-010-0231', N'', N''),
                (N'Example Regional Hospital Imaging', N'1 Hospital Way, Springfield, TX 75004', N'555-010-0241', N'555-010-0242', N'555-010-0243', N'555-010-0244', N'');
                """);

            migrationBuilder.CreateIndex(
                name: "IX_ImagingCenters_Name",
                table: "ImagingCenters",
                column: "Name",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_ImagingResultFiles_ChartSectionId_ReferralKey",
                table: "ImagingResultFiles",
                columns: new[] { "ChartSectionId", "ReferralKey" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "ImagingCenters");

            migrationBuilder.DropTable(
                name: "ImagingResultFiles");
        }
    }
}
