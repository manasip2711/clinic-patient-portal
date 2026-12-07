using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace ChiroPortal_Backend.Migrations
{
    /// <inheritdoc />
    public partial class ExamTabRestructure : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "AFTExam",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    AchillesTendonL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    AchillesTendonR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    TransverseArchL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    TransverseArchR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    LongitudinalArchL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    LongitudinalArchR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    DeltoidLigamentL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    DeltoidLigamentR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    GastrocsoleusL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    GastrocsoleusR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    PlantarAponeurosisL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    PlantarAponeurosisR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    CalcaneusL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    CalcaneusR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    DigitsL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    DigitsR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    SubtalarJointL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    SubtalarJointR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    PosteriorTibialPulse = table.Column<bool>(type: "bit", nullable: true),
                    DorsalisPedisPulse = table.Column<bool>(type: "bit", nullable: true),
                    AnkleDorsiflexionDeg = table.Column<int>(type: "int", nullable: true),
                    AnkleDorsiflexionPain = table.Column<bool>(type: "bit", nullable: true),
                    AnklePlantarFlexionDeg = table.Column<int>(type: "int", nullable: true),
                    AnklePlantarFlexionPain = table.Column<bool>(type: "bit", nullable: true),
                    AnkleInversionDeg = table.Column<int>(type: "int", nullable: true),
                    AnkleInversionPain = table.Column<bool>(type: "bit", nullable: true),
                    AnkleEversionDeg = table.Column<int>(type: "int", nullable: true),
                    AnkleEversionPain = table.Column<bool>(type: "bit", nullable: true),
                    ToeMtpPipFlexionDeg = table.Column<int>(type: "int", nullable: true),
                    ToeMtpPipFlexionPain = table.Column<bool>(type: "bit", nullable: true),
                    ToeDipFlexionDeg = table.Column<int>(type: "int", nullable: true),
                    ToeDipFlexionPain = table.Column<bool>(type: "bit", nullable: true),
                    ToeMtpExtensionDeg = table.Column<int>(type: "int", nullable: true),
                    ToeMtpExtensionPain = table.Column<bool>(type: "bit", nullable: true),
                    ToeDipExtensionDeg = table.Column<int>(type: "int", nullable: true),
                    ToeDipExtensionPain = table.Column<bool>(type: "bit", nullable: true),
                    GreatToeMtpFlexionDeg = table.Column<int>(type: "int", nullable: true),
                    GreatToeMtpFlexionPain = table.Column<bool>(type: "bit", nullable: true),
                    GreatToeIpFlexionDeg = table.Column<int>(type: "int", nullable: true),
                    GreatToeIpFlexionPain = table.Column<bool>(type: "bit", nullable: true),
                    GreatToeMtpExtensionDeg = table.Column<int>(type: "int", nullable: true),
                    GreatToeMtpExtensionPain = table.Column<bool>(type: "bit", nullable: true),
                    GreatToeIpExtensionDeg = table.Column<int>(type: "int", nullable: true),
                    GreatToeIpExtensionPain = table.Column<bool>(type: "bit", nullable: true),
                    Thompsons = table.Column<string>(type: "nvarchar(1)", maxLength: 1, nullable: true),
                    TalarTilt = table.Column<string>(type: "nvarchar(1)", maxLength: 1, nullable: true),
                    AnteriorDrawer = table.Column<string>(type: "nvarchar(1)", maxLength: 1, nullable: true),
                    Homans = table.Column<string>(type: "nvarchar(1)", maxLength: 1, nullable: true),
                    Esthesia = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: true),
                    PatellarReflexL = table.Column<int>(type: "int", nullable: true),
                    PatellarReflexR = table.Column<int>(type: "int", nullable: true),
                    AchillesReflexL = table.Column<int>(type: "int", nullable: true),
                    AchillesReflexR = table.Column<int>(type: "int", nullable: true),
                    AnkleDorsiflexionStrength = table.Column<int>(type: "int", nullable: true),
                    AnklePlantarFlexionStrength = table.Column<int>(type: "int", nullable: true),
                    AnkleInversionStrength = table.Column<int>(type: "int", nullable: true),
                    ToeFlexionStrength = table.Column<int>(type: "int", nullable: true),
                    ToeExtensionStrength = table.Column<int>(type: "int", nullable: true),
                    GreatToeFlexionStrength = table.Column<int>(type: "int", nullable: true),
                    GreatToeExtensionStrength = table.Column<int>(type: "int", nullable: true),
                    UserId = table.Column<int>(type: "int", nullable: false),
                    EncounterId = table.Column<int>(type: "int", nullable: false),
                    ExamSide = table.Column<string>(type: "nvarchar(10)", maxLength: 10, nullable: true),
                    Comments = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: true),
                    CreatedById = table.Column<int>(type: "int", nullable: false),
                    CreatedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedById = table.Column<int>(type: "int", nullable: false),
                    UpdatedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    RowVersion = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AFTExam", x => x.Id);
                    table.ForeignKey(
                        name: "FK_AFTExam_ClinicalEncounters_EncounterId",
                        column: x => x.EncounterId,
                        principalTable: "ClinicalEncounters",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_AFTExam_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "BodyFatCalculations",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Gender = table.Column<string>(type: "nvarchar(1)", maxLength: 1, nullable: false),
                    Percentile = table.Column<int>(type: "int", nullable: false),
                    AgeLow = table.Column<int>(type: "int", nullable: false),
                    AgeHigh = table.Column<int>(type: "int", nullable: false),
                    BF = table.Column<decimal>(type: "decimal(5,1)", precision: 5, scale: 1, nullable: false),
                    Category = table.Column<string>(type: "nvarchar(30)", maxLength: 30, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_BodyFatCalculations", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "ElbowExam",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    BicepsMuscleL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    BicepsMuscleR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    TricepsMuscleL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    TricepsMuscleR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    BrachioradialisMuscleL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    BrachioradialisMuscleR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    RadialHeadL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    RadialHeadR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    AnnularLigamentL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    AnnularLigamentR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    OlecranonBursaL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    OlecranonBursaR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    BrachialPulse = table.Column<bool>(type: "bit", nullable: true),
                    FlexionDeg = table.Column<int>(type: "int", nullable: true),
                    FlexionPain = table.Column<bool>(type: "bit", nullable: true),
                    ExtensionDeg = table.Column<int>(type: "int", nullable: true),
                    ExtensionPain = table.Column<bool>(type: "bit", nullable: true),
                    PronationDeg = table.Column<int>(type: "int", nullable: true),
                    PronationPain = table.Column<bool>(type: "bit", nullable: true),
                    SupinationDeg = table.Column<int>(type: "int", nullable: true),
                    SupinationPain = table.Column<bool>(type: "bit", nullable: true),
                    Cozens = table.Column<string>(type: "nvarchar(1)", maxLength: 1, nullable: true),
                    Mills = table.Column<string>(type: "nvarchar(1)", maxLength: 1, nullable: true),
                    ValgusStress = table.Column<string>(type: "nvarchar(1)", maxLength: 1, nullable: true),
                    VarusStress = table.Column<string>(type: "nvarchar(1)", maxLength: 1, nullable: true),
                    TinelsElbow = table.Column<string>(type: "nvarchar(1)", maxLength: 1, nullable: true),
                    Esthesia = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: true),
                    BicepsReflexL = table.Column<int>(type: "int", nullable: true),
                    BicepsReflexR = table.Column<int>(type: "int", nullable: true),
                    BrachioradialisReflexL = table.Column<int>(type: "int", nullable: true),
                    BrachioradialisReflexR = table.Column<int>(type: "int", nullable: true),
                    TricepsReflexL = table.Column<int>(type: "int", nullable: true),
                    TricepsReflexR = table.Column<int>(type: "int", nullable: true),
                    FlexionStrength = table.Column<int>(type: "int", nullable: true),
                    ExtensionStrength = table.Column<int>(type: "int", nullable: true),
                    PronationStrength = table.Column<int>(type: "int", nullable: true),
                    SupinationStrength = table.Column<int>(type: "int", nullable: true),
                    UserId = table.Column<int>(type: "int", nullable: false),
                    EncounterId = table.Column<int>(type: "int", nullable: false),
                    ExamSide = table.Column<string>(type: "nvarchar(10)", maxLength: 10, nullable: true),
                    Comments = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: true),
                    CreatedById = table.Column<int>(type: "int", nullable: false),
                    CreatedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedById = table.Column<int>(type: "int", nullable: false),
                    UpdatedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    RowVersion = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ElbowExam", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ElbowExam_ClinicalEncounters_EncounterId",
                        column: x => x.EncounterId,
                        principalTable: "ClinicalEncounters",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_ElbowExam_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "ExamProcedures",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Slug = table.Column<string>(type: "nvarchar(80)", maxLength: 80, nullable: false),
                    Region = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: false),
                    Category = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: false),
                    Name = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: false),
                    Purpose = table.Column<string>(type: "nvarchar(2000)", maxLength: 2000, nullable: false),
                    TestSteps = table.Column<string>(type: "nvarchar(4000)", maxLength: 4000, nullable: false),
                    VideoTitle = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                    VideoUrl = table.Column<string>(type: "nvarchar(400)", maxLength: 400, nullable: false),
                    ImagePath = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                    LinkStatus = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    LinkNote = table.Column<string>(type: "nvarchar(400)", maxLength: 400, nullable: false),
                    SortOrder = table.Column<int>(type: "int", nullable: false),
                    IsActive = table.Column<bool>(type: "bit", nullable: false),
                    UpdatedById = table.Column<int>(type: "int", nullable: true),
                    UpdatedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ExamProcedures", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "HandFingerExam",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    ThenarEminenceL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    ThenarEminenceR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    HypothenarEminenceL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    HypothenarEminenceR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    DigitsL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    DigitsR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    HandFlexionDeg = table.Column<int>(type: "int", nullable: true),
                    HandFlexionPain = table.Column<bool>(type: "bit", nullable: true),
                    HandExtensionDeg = table.Column<int>(type: "int", nullable: true),
                    HandExtensionPain = table.Column<bool>(type: "bit", nullable: true),
                    PalmarAbductionDeg = table.Column<int>(type: "int", nullable: true),
                    PalmarAbductionPain = table.Column<bool>(type: "bit", nullable: true),
                    PalmarAdductionDeg = table.Column<int>(type: "int", nullable: true),
                    PalmarAdductionPain = table.Column<bool>(type: "bit", nullable: true),
                    McpFlexionDeg = table.Column<int>(type: "int", nullable: true),
                    McpFlexionPain = table.Column<bool>(type: "bit", nullable: true),
                    McpExtensionDeg = table.Column<int>(type: "int", nullable: true),
                    McpExtensionPain = table.Column<bool>(type: "bit", nullable: true),
                    McpAbductionDeg = table.Column<int>(type: "int", nullable: true),
                    McpAbductionPain = table.Column<bool>(type: "bit", nullable: true),
                    McpAdductionDeg = table.Column<int>(type: "int", nullable: true),
                    McpAdductionPain = table.Column<bool>(type: "bit", nullable: true),
                    PipDipFlexionDeg = table.Column<int>(type: "int", nullable: true),
                    PipDipFlexionPain = table.Column<bool>(type: "bit", nullable: true),
                    PipDipExtensionDeg = table.Column<int>(type: "int", nullable: true),
                    PipDipExtensionPain = table.Column<bool>(type: "bit", nullable: true),
                    ThumbMcpFlexionDeg = table.Column<int>(type: "int", nullable: true),
                    ThumbMcpFlexionPain = table.Column<bool>(type: "bit", nullable: true),
                    ThumbIpFlexionDeg = table.Column<int>(type: "int", nullable: true),
                    ThumbIpFlexionPain = table.Column<bool>(type: "bit", nullable: true),
                    ThumbMcpExtensionDeg = table.Column<int>(type: "int", nullable: true),
                    ThumbMcpExtensionPain = table.Column<bool>(type: "bit", nullable: true),
                    ThumbIpExtensionDeg = table.Column<int>(type: "int", nullable: true),
                    ThumbIpExtensionPain = table.Column<bool>(type: "bit", nullable: true),
                    ThumbOpposition = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: true),
                    Allens = table.Column<string>(type: "nvarchar(1)", maxLength: 1, nullable: true),
                    BunnelLittler = table.Column<string>(type: "nvarchar(1)", maxLength: 1, nullable: true),
                    Hoffmanns = table.Column<string>(type: "nvarchar(1)", maxLength: 1, nullable: true),
                    Esthesia = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: true),
                    BicepsReflexL = table.Column<int>(type: "int", nullable: true),
                    BicepsReflexR = table.Column<int>(type: "int", nullable: true),
                    BrachioradialisReflexL = table.Column<int>(type: "int", nullable: true),
                    BrachioradialisReflexR = table.Column<int>(type: "int", nullable: true),
                    TricepsReflexL = table.Column<int>(type: "int", nullable: true),
                    TricepsReflexR = table.Column<int>(type: "int", nullable: true),
                    DigitFlexionStrength = table.Column<int>(type: "int", nullable: true),
                    DigitExtensionStrength = table.Column<int>(type: "int", nullable: true),
                    DigitAbductionStrength = table.Column<int>(type: "int", nullable: true),
                    DigitAdductionStrength = table.Column<int>(type: "int", nullable: true),
                    ThumbFlexionStrength = table.Column<int>(type: "int", nullable: true),
                    ThumbExtensionStrength = table.Column<int>(type: "int", nullable: true),
                    ThumbAbductionStrength = table.Column<int>(type: "int", nullable: true),
                    ThumbAdductionStrength = table.Column<int>(type: "int", nullable: true),
                    UserId = table.Column<int>(type: "int", nullable: false),
                    EncounterId = table.Column<int>(type: "int", nullable: false),
                    ExamSide = table.Column<string>(type: "nvarchar(10)", maxLength: 10, nullable: true),
                    Comments = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: true),
                    CreatedById = table.Column<int>(type: "int", nullable: false),
                    CreatedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedById = table.Column<int>(type: "int", nullable: false),
                    UpdatedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    RowVersion = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_HandFingerExam", x => x.Id);
                    table.ForeignKey(
                        name: "FK_HandFingerExam_ClinicalEncounters_EncounterId",
                        column: x => x.EncounterId,
                        principalTable: "ClinicalEncounters",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_HandFingerExam_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "HipExam",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    IliopsoasL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    IliopsoasR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    PectineusL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    PectineusR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    AdductorMagnusL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    AdductorMagnusR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    GracilisL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    GracilisR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    SemitendinosusL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    SemitendinosusR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    SemimembranosusL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    SemimembranosusR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    SartoriusL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    SartoriusR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    VastusLateralisL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    VastusLateralisR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    BicepsFemorisL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    BicepsFemorisR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    GluteusMaximusL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    GluteusMaximusR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    GluteusMediusL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    GluteusMediusR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    PiriformisL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    PiriformisR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    TensorFasciaLataL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    TensorFasciaLataR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    GreaterTrochanterL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    GreaterTrochanterR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    FlexionDeg = table.Column<int>(type: "int", nullable: true),
                    FlexionPain = table.Column<bool>(type: "bit", nullable: true),
                    ExtensionDeg = table.Column<int>(type: "int", nullable: true),
                    ExtensionPain = table.Column<bool>(type: "bit", nullable: true),
                    AbductionDeg = table.Column<int>(type: "int", nullable: true),
                    AbductionPain = table.Column<bool>(type: "bit", nullable: true),
                    AdductionDeg = table.Column<int>(type: "int", nullable: true),
                    AdductionPain = table.Column<bool>(type: "bit", nullable: true),
                    InternalRotationDeg = table.Column<int>(type: "int", nullable: true),
                    InternalRotationPain = table.Column<bool>(type: "bit", nullable: true),
                    ExternalRotationDeg = table.Column<int>(type: "int", nullable: true),
                    ExternalRotationPain = table.Column<bool>(type: "bit", nullable: true),
                    TrueLegLength = table.Column<string>(type: "nvarchar(1)", maxLength: 1, nullable: true),
                    Obers = table.Column<string>(type: "nvarchar(1)", maxLength: 1, nullable: true),
                    Hibbs = table.Column<string>(type: "nvarchar(1)", maxLength: 1, nullable: true),
                    PatricksFaber = table.Column<string>(type: "nvarchar(1)", maxLength: 1, nullable: true),
                    Trendelenburg = table.Column<string>(type: "nvarchar(1)", maxLength: 1, nullable: true),
                    Esthesia = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: true),
                    PatellarReflexL = table.Column<int>(type: "int", nullable: true),
                    PatellarReflexR = table.Column<int>(type: "int", nullable: true),
                    AchillesReflexL = table.Column<int>(type: "int", nullable: true),
                    AchillesReflexR = table.Column<int>(type: "int", nullable: true),
                    FlexionStrength = table.Column<int>(type: "int", nullable: true),
                    ExtensionStrength = table.Column<int>(type: "int", nullable: true),
                    AbductionStrength = table.Column<int>(type: "int", nullable: true),
                    AdductionStrength = table.Column<int>(type: "int", nullable: true),
                    ExternalRotationStrength = table.Column<int>(type: "int", nullable: true),
                    InternalRotationStrength = table.Column<int>(type: "int", nullable: true),
                    UserId = table.Column<int>(type: "int", nullable: false),
                    EncounterId = table.Column<int>(type: "int", nullable: false),
                    ExamSide = table.Column<string>(type: "nvarchar(10)", maxLength: 10, nullable: true),
                    Comments = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: true),
                    CreatedById = table.Column<int>(type: "int", nullable: false),
                    CreatedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedById = table.Column<int>(type: "int", nullable: false),
                    UpdatedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    RowVersion = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_HipExam", x => x.Id);
                    table.ForeignKey(
                        name: "FK_HipExam_ClinicalEncounters_EncounterId",
                        column: x => x.EncounterId,
                        principalTable: "ClinicalEncounters",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_HipExam_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "KneeExam",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    TibialTuberosityL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    TibialTuberosityR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    MedialCollateralL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    MedialCollateralR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    LateralCollateralL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    LateralCollateralR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    PoplitealFossaL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    PoplitealFossaR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    PesAnserineL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    PesAnserineR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    FlexionDeg = table.Column<int>(type: "int", nullable: true),
                    FlexionPain = table.Column<bool>(type: "bit", nullable: true),
                    ExtensionDeg = table.Column<int>(type: "int", nullable: true),
                    ExtensionPain = table.Column<bool>(type: "bit", nullable: true),
                    InternalRotationDeg = table.Column<int>(type: "int", nullable: true),
                    InternalRotationPain = table.Column<bool>(type: "bit", nullable: true),
                    ExternalRotationDeg = table.Column<int>(type: "int", nullable: true),
                    ExternalRotationPain = table.Column<bool>(type: "bit", nullable: true),
                    ApleysCompression = table.Column<string>(type: "nvarchar(1)", maxLength: 1, nullable: true),
                    ApleysDistraction = table.Column<string>(type: "nvarchar(1)", maxLength: 1, nullable: true),
                    AnteriorDrawer = table.Column<string>(type: "nvarchar(1)", maxLength: 1, nullable: true),
                    PosteriorDrawer = table.Column<string>(type: "nvarchar(1)", maxLength: 1, nullable: true),
                    McMurrays = table.Column<string>(type: "nvarchar(1)", maxLength: 1, nullable: true),
                    ValgusStress = table.Column<string>(type: "nvarchar(1)", maxLength: 1, nullable: true),
                    VarusStress = table.Column<string>(type: "nvarchar(1)", maxLength: 1, nullable: true),
                    Esthesia = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: true),
                    PatellarReflexL = table.Column<int>(type: "int", nullable: true),
                    PatellarReflexR = table.Column<int>(type: "int", nullable: true),
                    AchillesReflexL = table.Column<int>(type: "int", nullable: true),
                    AchillesReflexR = table.Column<int>(type: "int", nullable: true),
                    FlexionStrength = table.Column<int>(type: "int", nullable: true),
                    ExtensionStrength = table.Column<int>(type: "int", nullable: true),
                    AbductionStrength = table.Column<int>(type: "int", nullable: true),
                    AdductionStrength = table.Column<int>(type: "int", nullable: true),
                    ExternalRotationStrength = table.Column<int>(type: "int", nullable: true),
                    InternalRotationStrength = table.Column<int>(type: "int", nullable: true),
                    UserId = table.Column<int>(type: "int", nullable: false),
                    EncounterId = table.Column<int>(type: "int", nullable: false),
                    ExamSide = table.Column<string>(type: "nvarchar(10)", maxLength: 10, nullable: true),
                    Comments = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: true),
                    CreatedById = table.Column<int>(type: "int", nullable: false),
                    CreatedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedById = table.Column<int>(type: "int", nullable: false),
                    UpdatedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    RowVersion = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_KneeExam", x => x.Id);
                    table.ForeignKey(
                        name: "FK_KneeExam_ClinicalEncounters_EncounterId",
                        column: x => x.EncounterId,
                        principalTable: "ClinicalEncounters",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_KneeExam_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "ShoulderExam",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    AcromioclavicularJointL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    AcromioclavicularJointR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    SternoclavicularJointL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    SternoclavicularJointR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    ClavicleL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    ClavicleR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    AnteriorDeltoidL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    AnteriorDeltoidR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    MiddleDeltoidL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    MiddleDeltoidR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    PosteriorDeltoidL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    PosteriorDeltoidR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    SupraspinatusL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    SupraspinatusR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    InfraspinatusL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    InfraspinatusR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    TeresMajorL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    TeresMajorR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    TeresMinorL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    TeresMinorR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    SubscapularisL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    SubscapularisR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    UpperTrapeziusL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    UpperTrapeziusR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    MiddleTrapeziusL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    MiddleTrapeziusR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    LowerTrapeziusL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    LowerTrapeziusR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    SupraspinatusTendonL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    SupraspinatusTendonR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    BicepsTendonL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    BicepsTendonR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    FlexionDeg = table.Column<int>(type: "int", nullable: true),
                    FlexionPain = table.Column<bool>(type: "bit", nullable: true),
                    ExtensionDeg = table.Column<int>(type: "int", nullable: true),
                    ExtensionPain = table.Column<bool>(type: "bit", nullable: true),
                    AbductionDeg = table.Column<int>(type: "int", nullable: true),
                    AbductionPain = table.Column<bool>(type: "bit", nullable: true),
                    AdductionDeg = table.Column<int>(type: "int", nullable: true),
                    AdductionPain = table.Column<bool>(type: "bit", nullable: true),
                    InternalRotationDeg = table.Column<int>(type: "int", nullable: true),
                    InternalRotationPain = table.Column<bool>(type: "bit", nullable: true),
                    ExternalRotationDeg = table.Column<int>(type: "int", nullable: true),
                    ExternalRotationPain = table.Column<bool>(type: "bit", nullable: true),
                    Scapulothoracic = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: true),
                    Mazions = table.Column<string>(type: "nvarchar(1)", maxLength: 1, nullable: true),
                    CodmansDropArm = table.Column<string>(type: "nvarchar(1)", maxLength: 1, nullable: true),
                    Yergasons = table.Column<string>(type: "nvarchar(1)", maxLength: 1, nullable: true),
                    ApleysScratch = table.Column<string>(type: "nvarchar(1)", maxLength: 1, nullable: true),
                    Esthesia = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: true),
                    BicepsReflexL = table.Column<int>(type: "int", nullable: true),
                    BicepsReflexR = table.Column<int>(type: "int", nullable: true),
                    BrachioradialisReflexL = table.Column<int>(type: "int", nullable: true),
                    BrachioradialisReflexR = table.Column<int>(type: "int", nullable: true),
                    TricepsReflexL = table.Column<int>(type: "int", nullable: true),
                    TricepsReflexR = table.Column<int>(type: "int", nullable: true),
                    FlexionStrength = table.Column<int>(type: "int", nullable: true),
                    ExtensionStrength = table.Column<int>(type: "int", nullable: true),
                    AbductionStrength = table.Column<int>(type: "int", nullable: true),
                    AdductionStrength = table.Column<int>(type: "int", nullable: true),
                    ExternalRotationStrength = table.Column<int>(type: "int", nullable: true),
                    InternalRotationStrength = table.Column<int>(type: "int", nullable: true),
                    UserId = table.Column<int>(type: "int", nullable: false),
                    EncounterId = table.Column<int>(type: "int", nullable: false),
                    ExamSide = table.Column<string>(type: "nvarchar(10)", maxLength: 10, nullable: true),
                    Comments = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: true),
                    CreatedById = table.Column<int>(type: "int", nullable: false),
                    CreatedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedById = table.Column<int>(type: "int", nullable: false),
                    UpdatedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    RowVersion = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ShoulderExam", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ShoulderExam_ClinicalEncounters_EncounterId",
                        column: x => x.EncounterId,
                        principalTable: "ClinicalEncounters",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_ShoulderExam_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "WristExam",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    RadiocarpalJointL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    RadiocarpalJointR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    UlnocarpalJointL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    UlnocarpalJointR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    CarpalTunnelL = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    CarpalTunnelR = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: true),
                    RadialPulse = table.Column<bool>(type: "bit", nullable: true),
                    UlnarPulse = table.Column<bool>(type: "bit", nullable: true),
                    FlexionDeg = table.Column<int>(type: "int", nullable: true),
                    FlexionPain = table.Column<bool>(type: "bit", nullable: true),
                    ExtensionDeg = table.Column<int>(type: "int", nullable: true),
                    ExtensionPain = table.Column<bool>(type: "bit", nullable: true),
                    RadialDeviationDeg = table.Column<int>(type: "int", nullable: true),
                    RadialDeviationPain = table.Column<bool>(type: "bit", nullable: true),
                    UlnarDeviationDeg = table.Column<int>(type: "int", nullable: true),
                    UlnarDeviationPain = table.Column<bool>(type: "bit", nullable: true),
                    Finkelsteins = table.Column<string>(type: "nvarchar(1)", maxLength: 1, nullable: true),
                    Phalens = table.Column<string>(type: "nvarchar(1)", maxLength: 1, nullable: true),
                    Tinels = table.Column<string>(type: "nvarchar(1)", maxLength: 1, nullable: true),
                    Esthesia = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: true),
                    BicepsReflexL = table.Column<int>(type: "int", nullable: true),
                    BicepsReflexR = table.Column<int>(type: "int", nullable: true),
                    BrachioradialisReflexL = table.Column<int>(type: "int", nullable: true),
                    BrachioradialisReflexR = table.Column<int>(type: "int", nullable: true),
                    TricepsReflexL = table.Column<int>(type: "int", nullable: true),
                    TricepsReflexR = table.Column<int>(type: "int", nullable: true),
                    FlexionStrength = table.Column<int>(type: "int", nullable: true),
                    ExtensionStrength = table.Column<int>(type: "int", nullable: true),
                    RadialDeviationStrength = table.Column<int>(type: "int", nullable: true),
                    UlnarDeviationStrength = table.Column<int>(type: "int", nullable: true),
                    UserId = table.Column<int>(type: "int", nullable: false),
                    EncounterId = table.Column<int>(type: "int", nullable: false),
                    ExamSide = table.Column<string>(type: "nvarchar(10)", maxLength: 10, nullable: true),
                    Comments = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: true),
                    CreatedById = table.Column<int>(type: "int", nullable: false),
                    CreatedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedById = table.Column<int>(type: "int", nullable: false),
                    UpdatedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    RowVersion = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_WristExam", x => x.Id);
                    table.ForeignKey(
                        name: "FK_WristExam_ClinicalEncounters_EncounterId",
                        column: x => x.EncounterId,
                        principalTable: "ClinicalEncounters",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_WristExam_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.InsertData(
                table: "BodyFatCalculations",
                columns: new[] { "Id", "AgeHigh", "AgeLow", "BF", "Category", "Gender", "Percentile" },
                values: new object[,]
                {
                    { 1, 19, 1, 22.1m, "Poor", "F", 50 },
                    { 2, 29, 20, 22.1m, "Poor", "F", 50 },
                    { 3, 39, 30, 23.1m, "Poor", "F", 50 },
                    { 4, 49, 40, 26.4m, "Very Poor", "F", 50 },
                    { 5, 59, 50, 30.1m, "Very Poor", "F", 50 },
                    { 6, 100, 60, 30.9m, "Very Poor", "F", 50 }
                });

            migrationBuilder.InsertData(
                table: "ExamProcedures",
                columns: new[] { "Id", "Category", "ImagePath", "IsActive", "LinkNote", "LinkStatus", "Name", "Purpose", "Region", "Slug", "SortOrder", "TestSteps", "UpdatedAtUtc", "UpdatedById", "VideoTitle", "VideoUrl" },
                values: new object[,]
                {
                    { 1, "Range of motion", "/exam-procedures/cervical-rom.jpg", true, "", "ok", "Cervical range of motion", "Cervical range of motion: flexion, extension, left rotation, right rotation, left lateral flexion, right lateral flexion.", "Cervical", "cervical-rom", 10, "", new DateTime(2026, 11, 16, 0, 0, 0, 0, DateTimeKind.Utc), null, "Neck Range Of Motion", "https://www.youtube.com/watch?v=wrX-Tniui7A" },
                    { 2, "Orthopedic", "/exam-procedures/cervical-distraction.jpg", true, "", "ok", "Cervical distraction", "Useful in assessing facet joint integrity as well as nerve root compression (radiculopathy) in the cervical spine.", "Cervical", "cervical-distraction", 20, "Patient seated.\nExaminer gently elevates the patient's head axially.", new DateTime(2026, 11, 16, 0, 0, 0, 0, DateTimeKind.Utc), null, "Cervical Distraction Test: Seated", "https://www.youtube.com/watch?v=seXgW5ehBcY" },
                    { 3, "Orthopedic", "/exam-procedures/foraminal-compression.jpg", true, "", "ok", "Foraminal compression (L/R)", "Assesses for radiculopathy, IVF encroachment and sprain or strain along the neck. Also called Spurling's test.", "Cervical", "foraminal-compression", 30, "Patient seated; examiner applies downward pressure with the head in neutral position.\nPatient seated; examiner applies downward pressure with the head in mild extension.\nPatient seated; examiner applies downward pressure with the head in extension and lateral flexion toward the afflicted side.", new DateTime(2026, 11, 16, 0, 0, 0, 0, DateTimeKind.Utc), null, "Maximal Foraminal Compression Test", "https://www.youtube.com/watch?v=l3wyv6Uw8Sk" },
                    { 4, "Orthopedic", "/exam-procedures/shoulder-depression.jpg", true, "", "ok", "Shoulder depression (L/R)", "Tests for radiculopathy, sprain or strain. Also used to evaluate the brachial plexus for lesions and plexopathies.", "Cervical", "shoulder-depression", 40, "Patient may be supine or sitting.\nPatient laterally flexes the head away from the side being tested; the examiner helps the patient into position.\nExaminer presses down on the patient's shoulder on the side being tested.\nExaminer notes any localized, shoulder or arm pain.", new DateTime(2026, 11, 16, 0, 0, 0, 0, DateTimeKind.Utc), null, "Shoulder Depression Test", "https://www.youtube.com/watch?v=ETx4WB_5DzA" },
                    { 5, "Orthopedic", "/exam-procedures/maximal-cervical-compression.jpg", true, "", "ok", "Maximal cervical compression (L/R)", "Detects nerve root compression that leads to cervical radiculopathy. Also called Spurling's test.", "Cervical", "maximal-cervical-compression", 50, "Patient seated.\nPatient's head is rotated, laterally flexed and extended slightly; the examiner helps the patient into position.\nExaminer applies gentle downward pressure on the top of the head.\nExaminer watches for localized and peripheral pain.", new DateTime(2026, 11, 16, 0, 0, 0, 0, DateTimeKind.Utc), null, "Cervical Compression Test", "https://www.youtube.com/watch?v=omcqVSsR6S8" },
                    { 6, "Orthopedic", "/exam-procedures/spurlings.jpg", true, "", "ok", "Spurling's test", "Also known as the Maximal Cervical Compression and Foraminal Compression test; used when looking for cervical nerve root compression causing cervical radiculopathy.", "Cervical", "spurlings", 60, "Patient extends the neck and rotates and laterally bends the head toward the symptomatic side.\nExaminer applies an axial compression force through the top of the patient's head.\nPositive when the maneuver elicits the typical radicular arm pain.", new DateTime(2026, 11, 16, 0, 0, 0, 0, DateTimeKind.Utc), null, "Spurling's Test | Cervical Radicular Syndrome", "https://www.youtube.com/watch?v=3ZSNdv0o0yk" },
                    { 7, "Range of motion", "", true, "No description, picture or video in EXAM PROCEDURES 2.0.", "missing", "Low back range of motion", "The document has the heading \"Low Back Examination: Range of Motion\" with no description, picture or video.", "Lumbar", "lumbar-rom", 70, "", new DateTime(2026, 11, 16, 0, 0, 0, 0, DateTimeKind.Utc), null, "", "" },
                    { 8, "Orthopedic", "/exam-procedures/elys.jpg", true, "", "ok", "Ely's", "Ely's test (Duncan-Ely test) assesses rectus femoris spasticity or tightness.", "Lumbar", "elys", 80, "Patient lies prone and relaxed.\nExaminer stands next to the patient on the side of the leg being tested.\nOne hand on the lower back, the other holding the leg at the heel.\nPassively flex the knee in a rapid fashion.\nThe heel should touch the buttocks. Test both sides. Positive when the heel cannot touch the buttocks, the hip on the tested side rises from the table, or the patient feels pain or tingling in the back or legs.", new DateTime(2026, 11, 16, 0, 0, 0, 0, DateTimeKind.Utc), null, "Ely's Test | Rectus Femoris Contracture", "https://www.youtube.com/watch?v=0FgacndWb4Q" },
                    { 9, "Orthopedic", "/exam-procedures/bechterew.jpg", true, "", "ok", "Bechterew's (seated / lying)", "Mainly used to assess radiculopathy in the lower limb. Can also reproduce local lumbar pain or hamstring pain.", "Lumbar", "bechterew", 90, "Leg pain: radiculopathy, intervertebral foramen encroachment, space-occupying lesion, nerve root tension.\nLocal pain: lumbar ligament sprain / muscle strain.", new DateTime(2026, 11, 16, 0, 0, 0, 0, DateTimeKind.Utc), null, "Bechterew's Test", "https://www.youtube.com/watch?v=XG7ZBjxwu4s" },
                    { 10, "Orthopedic", "/exam-procedures/straight-leg-raise.jpg", true, "", "ok", "Straight leg raise (L/R)", "Pain reproduced in the leg and low back between 30 and 70 degrees of hip flexion suggests lumbar disc herniation at L4-S1. Below 30 degrees may indicate acute spondylolisthesis, gluteal abscess, disc protrusion or extrusion, buttock tumor, acute dural inflammation or malingering. Above 70 degrees may indicate tight hamstrings, gluteus maximus or hip capsule, or hip / sacroiliac pathology.", "Lumbar", "straight-leg-raise", 100, "Passive test; each leg tested separately, normal leg first.\nPatient supine without a pillow, hip medially rotated and adducted, knee extended.\nLift the leg by the posterior ankle, keeping the knee fully extended.\nKeep flexing at the hip until the patient reports pain or tightness in the back or back of the leg.", new DateTime(2026, 11, 16, 0, 0, 0, 0, DateTimeKind.Utc), null, "Straight Leg Raise or Lasègue's Test", "https://www.youtube.com/watch?v=LdAD9GNv8FI" },
                    { 11, "Orthopedic", "/exam-procedures/yeomans.jpg", true, "", "ok", "Yeoman's (L/R)", "Tests sacroiliac joint movement. Sacroiliac pain may relate to sacroiliac ligament pathology; thigh pain to hip muscle tightness or femoral nerve tension; lumbar pain to lumbar movement.", "Lumbar", "yeomans", 110, "Patient lies prone.\nExaminer flexes the patient's knee to 90 degrees and extends the hip while pressing down on the low back.", new DateTime(2026, 11, 16, 0, 0, 0, 0, DateTimeKind.Utc), null, "Yeoman's Test", "https://www.youtube.com/watch?v=10PYwdKhdT4" },
                    { 12, "Orthopedic", "/exam-procedures/kemps.jpg", true, "", "ok", "Kemp's (L/R)", "Differentiates lumbar nerve root compression from local lumbar sprain / strain.", "Lumbar", "kemps", 120, "Patient seated; examiner stabilizes the lumbar spine with one hand and supports the patient's opposite shoulder with the other.\nPatient leans away from the examiner, is twisted into forward flexion, then brought back into lateral flexion and extension.", new DateTime(2026, 11, 16, 0, 0, 0, 0, DateTimeKind.Utc), null, "Kemp Test | Lumbar Spinal Stenosis", "https://www.youtube.com/watch?v=4GBjhAcwh90" },
                    { 13, "Orthopedic", "/exam-procedures/gaenslens.jpg", true, "", "ok", "Gaenslen's (L/R)", "Assesses for pain originating from the sacroiliac joint.", "Lumbar", "gaenslens", 130, "Non-tested leg kept in extension, tested leg in maximal flexion.\nOne hand on the anterior thigh of the non-tested leg, the other on the knee of the tested leg to apply flexion overpressure (posterior thigh if the knee is painful).\nThe extended leg may be placed off the table for more force. Positive if it produces low back pain.", new DateTime(2026, 11, 16, 0, 0, 0, 0, DateTimeKind.Utc), null, "Gaenslen's Test | Sacroiliac Joint Provocation", "https://www.youtube.com/watch?v=ED_bYoQk9d4" },
                    { 14, "Range of motion", "/exam-procedures/hip-rom.jpg", true, "", "ok", "Hip range of motion", "Flexion /120, extension /15, abduction /45, adduction /30, internal rotation /40, external rotation /45.", "Hip", "hip-rom", 140, "", new DateTime(2026, 11, 16, 0, 0, 0, 0, DateTimeKind.Utc), null, "Active Range of Motion (Hip Joint)", "https://www.youtube.com/watch?v=3OiJqAtPQUc" },
                    { 15, "Orthopedic", "/exam-procedures/obers.jpg", true, "", "ok", "Ober's hip test", "Iliotibial band tightness.", "Hip", "obers", 150, "Knee may be flexed or extended to 90 degrees.\nHip kept in slight extension (no flexion).\nTest leg is abducted and lowered back to the table.", new DateTime(2026, 11, 16, 0, 0, 0, 0, DateTimeKind.Utc), null, "Ober's Test | Iliotibial Band Tightness", "https://www.youtube.com/watch?v=Amjv6FzDeLE" },
                    { 16, "Orthopedic", "/exam-procedures/trendelenburg.jpg", true, "", "ok", "Trendelenburg", "Hip abductor strength during single-leg stance.", "Hip", "trendelenburg", 160, "Patient stands on one leg for 30 seconds without leaning; may hold onto something for balance.\nExaminer watches whether the pelvis stays level.", new DateTime(2026, 11, 16, 0, 0, 0, 0, DateTimeKind.Utc), null, "Trendelenburg Sign | Hip Abductors", "https://www.youtube.com/watch?v=0rcczDEWDqU" },
                    { 17, "Orthopedic", "/exam-procedures/hibbs.jpg", true, "", "ok", "Hibb's test", "Hip and sacroiliac joint provocation.", "Hip", "hibbs", 170, "Patient prone with the knee flexed 90 degrees.\nExaminer stabilizes the pelvis and slowly pushes the ankle laterally (internal rotation of the femur).\nExaminer applies gentle downward pressure over the flexed knee.", new DateTime(2026, 11, 16, 0, 0, 0, 0, DateTimeKind.Utc), null, "Hibb's Test", "https://www.youtube.com/watch?v=f2EdS7Hr8zs" },
                    { 18, "Orthopedic", "/exam-procedures/patricks-faber.jpg", true, "No test description and no video link in EXAM PROCEDURES 2.0.", "missing", "Patrick's (FABER)", "Flexion, abduction and external rotation of the hip (from the picture). The document has no test text.", "Hip", "patricks-faber", 180, "", new DateTime(2026, 11, 16, 0, 0, 0, 0, DateTimeKind.Utc), null, "", "" },
                    { 19, "Range of motion", "/exam-procedures/shoulder-rom.jpg", true, "", "ok", "Shoulder range of motion", "Flexion /180, extension /50, abduction /180, adduction /50, internal rotation /90, external rotation /90, scapulothoracic decreased or normal.", "Shoulder", "shoulder-rom", 190, "", new DateTime(2026, 11, 16, 0, 0, 0, 0, DateTimeKind.Utc), null, "Shoulder Passive Range of Motion (PROM)", "https://www.youtube.com/watch?v=n9HQIw1LHDY" },
                    { 20, "Orthopedic", "/exam-procedures/mazions.jpg", true, "The document names \"Mazion Shoulder maneuver\" but has no video link.", "missing", "Mazion's shoulder maneuver", "Indicates early-stage adhesive capsulitis or non-inflammatory capsular adhesions.", "Shoulder", "mazions", 200, "Patient places the hand of the affected shoulder on the unaffected shoulder and brings the elbow toward the chest (like a Dugas position).\nPositive: unable to actively raise the elbow to the forehead because of pain and / or stiffness.", new DateTime(2026, 11, 16, 0, 0, 0, 0, DateTimeKind.Utc), null, "", "" },
                    { 21, "Orthopedic", "/exam-procedures/codmans-drop-arm.jpg", true, "", "ok", "Codman's drop arm", "Used when a rotator cuff tear is suspected. Also called the drop-arm test or sign.", "Shoulder", "codmans-drop-arm", 210, "Examiner passively raises the patient's arm to 90 degrees of abduction.\nPatient lowers the arm back to neutral, palm down.\nPositive if the arm drops suddenly or the patient has pain.", new DateTime(2026, 11, 16, 0, 0, 0, 0, DateTimeKind.Utc), null, "Drop Arm Test / Sign | Supraspinatus Tear", "https://www.youtube.com/watch?v=JXgRBeqToik" },
                    { 22, "Orthopedic", "/exam-procedures/yergasons.jpg", true, "", "ok", "Yergason's", "Tests for biceps tendon pathology, such as bicipital tendonitis.", "Shoulder", "yergasons", 220, "Patient seated or standing, humerus neutral, elbow flexed 90 degrees.\nPatient externally rotates and supinates against the examiner's resistance.\nPositive if pain is reproduced in the bicipital groove.", new DateTime(2026, 11, 16, 0, 0, 0, 0, DateTimeKind.Utc), null, "The Yergason's Test | SLAP Lesion | Biceps Pathology", "https://www.youtube.com/watch?v=_Cjahul5yuI" },
                    { 23, "Orthopedic", "/exam-procedures/apleys-scratch.jpg", true, "The document's Purpose text describes the Anterior Apprehension test, not Apley's scratch. Please confirm the wording.", "check", "Apley's scratch", "Shoulder range of motion screen (reaching behind the back and overhead).", "Shoulder", "apleys-scratch", 230, "Patient seated or standing; patient places the hand behind the back and touches the middle back from below, then repeats from above.", new DateTime(2026, 11, 16, 0, 0, 0, 0, DateTimeKind.Utc), null, "Apley Scratch Test or Dawbarn's Test | Shoulder ROM", "https://www.youtube.com/watch?v=oORkZ2gLlbA" },
                    { 24, "Range of motion", "/exam-procedures/elbow-rom.jpg", true, "The YouTube id \"qMISSAfZ4t\" has 10 characters; YouTube ids have 11, so this link cannot open. Please send the full link.", "broken", "Elbow range of motion", "Flexion /160, extension /5, pronation /90, supination /90.", "Elbow", "elbow-rom", 240, "", new DateTime(2026, 11, 16, 0, 0, 0, 0, DateTimeKind.Utc), null, "Elbow range of motion", "https://www.youtube.com/watch?v=qMISSAfZ4t" },
                    { 25, "Orthopedic", "/exam-procedures/cozens.jpg", true, "The document links a Physiopedia web page here, not a video.", "page", "Cozen's", "Identifies lateral epicondylitis (\"tennis elbow\"). Also called the resisted wrist extension test.", "Elbow", "cozens", 250, "Patient seated.\nPatient fully flexes the elbow with the forearm pronated and the wrist extended (\"waiter position\").\nExaminer pushes toward elbow extension and wrist flexion while stabilizing the patient's elbow.\nWatch for pain, discomfort or weakness.", new DateTime(2026, 11, 16, 0, 0, 0, 0, DateTimeKind.Utc), null, "Cozen's Test (Physiopedia page)", "https://www.physio-pedia.com/Cozen%E2%80%99s_Test" },
                    { 26, "Orthopedic", "/exam-procedures/mills.jpg", true, "", "ok", "Mill's", "Tests for lateral epicondylitis.", "Elbow", "mills", 260, "Patient seated; examiner extends and pronates the patient's elbow while flexing the wrist (stretches the common extensor tendon).", new DateTime(2026, 11, 16, 0, 0, 0, 0, DateTimeKind.Utc), null, "Mill's Test | Lateral Epicondylitis or Tennis Elbow", "https://www.youtube.com/watch?v=r_A84ox9JRM" },
                    { 27, "Orthopedic", "/exam-procedures/valgus-stress-elbow.jpg", true, "", "ok", "Valgus stress (elbow)", "Assesses the integrity of the medial (ulnar) collateral ligament.", "Elbow", "valgus-stress-elbow", 270, "Elbow in 20 degrees of flexion, humerus in full lateral rotation, forearm neutral, palpating the medial joint line.\nExaminer applies a valgus force to the elbow.\nPositive if pain or excessive gapping compared with the other side.", new DateTime(2026, 11, 16, 0, 0, 0, 0, DateTimeKind.Utc), null, "Elbow Valgus Instability Stress Test | Medial Collateral Ligament", "https://www.youtube.com/watch?v=3xF9_5fbJ8A" },
                    { 28, "Orthopedic", "/exam-procedures/varus-stress-elbow.jpg", true, "In the document the Varus purpose, steps and video are copied from the Valgus test. Please send the Varus video link.", "check", "Varus stress (elbow)", "Assesses the integrity of the lateral (radial) collateral ligament.", "Elbow", "varus-stress-elbow", 280, "Patient supine, sitting or standing; elbow in about 20 degrees of flexion.\nStabilize the distal humerus with one hand and apply a varus stress with the other.\nPositive if pain or excessive laxity compared with the other side.", new DateTime(2026, 11, 16, 0, 0, 0, 0, DateTimeKind.Utc), null, "Elbow Valgus Instability Stress Test (same video as Valgus)", "https://www.youtube.com/watch?v=3xF9_5fbJ8A" },
                    { 29, "Neurological", "/exam-procedures/tinels-elbow.jpg", true, "The document places the cubital tunnel next to the lateral epicondyle; it lies beside the medial epicondyle, so this card says medial. Please confirm.", "check", "Tinel's (elbow)", "Tests for ulnar compressive neuropathy by tapping over the nerve.", "Elbow", "tinels-elbow", 290, "Patient seated.\nExaminer locates the cubital tunnel (groove between the olecranon process and the medial epicondyle).\nTap the area with the fingertips or a reflex hammer.\nNote any shooting, electrical pain.", new DateTime(2026, 11, 16, 0, 0, 0, 0, DateTimeKind.Utc), null, "Tinel's sign at the elbow", "https://youtu.be/sAhEhWYmkEQ" },
                    { 30, "Range of motion", "/exam-procedures/wrist-rom.jpg", true, "", "ok", "Wrist range of motion", "Flexion /80, extension /90, radial deviation /20, ulnar deviation /30.", "Wrist", "wrist-rom", 300, "", new DateTime(2026, 11, 16, 0, 0, 0, 0, DateTimeKind.Utc), null, "Active Range of Motion: Wrist & Hand", "https://www.youtube.com/watch?v=kFnDRhcsFdM" },
                    { 31, "Orthopedic", "/exam-procedures/finkelsteins.jpg", true, "", "ok", "Finkelstein's", "Assesses for De Quervain's tenosynovitis.", "Wrist", "finkelsteins", 310, "Bend the thumb across the palm.\nCover the thumb with the fingers.\nBend the wrist toward the little finger.", new DateTime(2026, 11, 16, 0, 0, 0, 0, DateTimeKind.Utc), null, "Finkelstein Test | De Quervain's Tenosynovitis", "https://www.youtube.com/watch?v=8WBVXBx34W0" },
                    { 32, "Orthopedic", "/exam-procedures/phalens.jpg", true, "", "ok", "Phalen's", "The most provocative test for carpal tunnel syndrome.", "Wrist", "phalens", 320, "Patient seated or standing.\nBacks of the hands together in front of the body, both wrists fully flexed, for at least one minute.\nWatch for pain along the wrists and hands.", new DateTime(2026, 11, 16, 0, 0, 0, 0, DateTimeKind.Utc), null, "Phalen's Test | Carpal Tunnel Syndrome", "https://www.youtube.com/watch?v=rQJNrkq7tIs" },
                    { 33, "Range of motion", "/exam-procedures/hand-finger-rom.jpg", true, "", "ok", "Hand / finger range of motion", "Hand: flexion /90, extension /30, palmar abduction /30, palmar adduction /30. Digits: MCP flexion /90, extension /30, abduction /30, adduction /0; PIP/DIP flexion /90, extension /20. Thumb: MCP flexion /50, IP flexion /90, MCP extension /0, IP extension (no value given); opposition decreased / normal.", "Hand / Fingers", "hand-finger-rom", 330, "", new DateTime(2026, 11, 16, 0, 0, 0, 0, DateTimeKind.Utc), null, "Measuring the ROM of the Finger Joints", "https://www.youtube.com/watch?v=Bh94mEFTkks" },
                    { 34, "Neurological", "/exam-procedures/hoffmans.jpg", true, "", "ok", "Hoffmann's", "Checks whether the fingers or thumb flex involuntarily in response to a flick of the middle fingernail (upper motor neuron sign).", "Hand / Fingers", "hoffmans", 340, "Patient holds out the hand relaxed, fingers loose.\nExaminer holds the middle finger straight by the top joint.\nExaminer places a finger on the patient's middle fingernail and flicks it downward.", new DateTime(2026, 11, 16, 0, 0, 0, 0, DateTimeKind.Utc), null, "Hoffmann's Sign or Reflex | Upper Motor Neuron Lesion", "https://www.youtube.com/watch?v=uVI55amnVuk" }
                });

            migrationBuilder.CreateIndex(
                name: "IX_AFTExam_EncounterId",
                table: "AFTExam",
                column: "EncounterId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_AFTExam_UserId",
                table: "AFTExam",
                column: "UserId");

            migrationBuilder.CreateIndex(
                name: "IX_BodyFatCalculations_Gender_Percentile_AgeLow",
                table: "BodyFatCalculations",
                columns: new[] { "Gender", "Percentile", "AgeLow" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_ElbowExam_EncounterId",
                table: "ElbowExam",
                column: "EncounterId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_ElbowExam_UserId",
                table: "ElbowExam",
                column: "UserId");

            migrationBuilder.CreateIndex(
                name: "IX_ExamProcedures_Slug",
                table: "ExamProcedures",
                column: "Slug",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_HandFingerExam_EncounterId",
                table: "HandFingerExam",
                column: "EncounterId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_HandFingerExam_UserId",
                table: "HandFingerExam",
                column: "UserId");

            migrationBuilder.CreateIndex(
                name: "IX_HipExam_EncounterId",
                table: "HipExam",
                column: "EncounterId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_HipExam_UserId",
                table: "HipExam",
                column: "UserId");

            migrationBuilder.CreateIndex(
                name: "IX_KneeExam_EncounterId",
                table: "KneeExam",
                column: "EncounterId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_KneeExam_UserId",
                table: "KneeExam",
                column: "UserId");

            migrationBuilder.CreateIndex(
                name: "IX_ShoulderExam_EncounterId",
                table: "ShoulderExam",
                column: "EncounterId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_ShoulderExam_UserId",
                table: "ShoulderExam",
                column: "UserId");

            migrationBuilder.CreateIndex(
                name: "IX_WristExam_EncounterId",
                table: "WristExam",
                column: "EncounterId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_WristExam_UserId",
                table: "WristExam",
                column: "UserId");

            // Move the saved Examination sections to the new menu (see ExamTabSections at the end of this file).
            migrationBuilder.Sql(ExamTabSections.Up);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {

            // Put the Examination sections back on the old 3A-3I codes before the new tables are dropped.
            migrationBuilder.Sql(ExamTabSections.Down);

            migrationBuilder.DropTable(
                name: "AFTExam");

            migrationBuilder.DropTable(
                name: "BodyFatCalculations");

            migrationBuilder.DropTable(
                name: "ElbowExam");

            migrationBuilder.DropTable(
                name: "ExamProcedures");

            migrationBuilder.DropTable(
                name: "HandFingerExam");

            migrationBuilder.DropTable(
                name: "HipExam");

            migrationBuilder.DropTable(
                name: "KneeExam");

            migrationBuilder.DropTable(
                name: "ShoulderExam");

            migrationBuilder.DropTable(
                name: "WristExam");
        }
    }
    /// <summary>
    /// The saved Examination sections, moved from the old menu (3A Inspection, 3B Vital signs, 3C Palpation, 3D Range of motion,
    /// 3E Orthopedic, 3F Neurological, 3G Image testing, 3H Laboratory testing, 3I Fitness exam) to the new one:
    /// 3A Vital signs, 3B Patient examination (Inspection + Palpation), 3C Range of motion, 3D Orthopedic and neurological testing,
    /// 3E Fitness exam, 6B Image testing and 6C Laboratory testing. Needs SQL Server 2016 or later (JSON_MODIFY, compatibility level 130+).
    /// </summary>
    internal static class ExamTabSections
    {
        public const string Up = """
            UPDATE ChartSections SET SectionCode = N'old:' + SectionCode
            WHERE SectionCode IN (N'3A', N'3B', N'3C', N'3D', N'3E', N'3F', N'3G', N'3H', N'3I');

            UPDATE ChartSections SET SectionCode = N'3A' WHERE SectionCode = N'old:3B';
            UPDATE ChartSections SET SectionCode = N'3C' WHERE SectionCode = N'old:3D';
            UPDATE ChartSections SET SectionCode = N'3E' WHERE SectionCode = N'old:3I';
            UPDATE ChartSections SET SectionCode = N'6B' WHERE SectionCode = N'old:3G';
            UPDATE ChartSections SET SectionCode = N'6C' WHERE SectionCode = N'old:3H';

            INSERT INTO ChartSections (UserId, EncounterId, SectionCode, DataJson, UpdatedById, UpdatedAtUtc)
            SELECT COALESCE(i.UserId, p.UserId), COALESCE(i.EncounterId, p.EncounterId), N'3B',
                   CASE WHEN p.Id IS NULL OR ISJSON(p.DataJson) = 0 THEN COALESCE(i.DataJson, N'{}')
                        ELSE JSON_MODIFY(CASE WHEN ISJSON(i.DataJson) = 1 THEN i.DataJson ELSE N'{}' END, N'$.palpation', JSON_QUERY(p.DataJson)) END,
                   CASE WHEN i.Id IS NULL OR p.UpdatedAtUtc > i.UpdatedAtUtc THEN p.UpdatedById ELSE i.UpdatedById END,
                   CASE WHEN i.Id IS NULL OR p.UpdatedAtUtc > i.UpdatedAtUtc THEN p.UpdatedAtUtc ELSE i.UpdatedAtUtc END
            FROM (SELECT * FROM ChartSections WHERE SectionCode = N'old:3A') AS i
            FULL OUTER JOIN (SELECT * FROM ChartSections WHERE SectionCode = N'old:3C') AS p ON p.EncounterId = i.EncounterId;

            INSERT INTO ChartSections (UserId, EncounterId, SectionCode, DataJson, UpdatedById, UpdatedAtUtc)
            SELECT COALESCE(o.UserId, n.UserId), COALESCE(o.EncounterId, n.EncounterId), N'3D',
                   JSON_MODIFY(JSON_MODIFY(N'{}',
                       N'$.orthopedic', JSON_QUERY(CASE WHEN ISJSON(o.DataJson) = 1 THEN o.DataJson ELSE N'{}' END)),
                       N'$.neurological', JSON_QUERY(CASE WHEN ISJSON(n.DataJson) = 1 THEN n.DataJson ELSE N'{}' END)),
                   CASE WHEN o.Id IS NULL OR n.UpdatedAtUtc > o.UpdatedAtUtc THEN n.UpdatedById ELSE o.UpdatedById END,
                   CASE WHEN o.Id IS NULL OR n.UpdatedAtUtc > o.UpdatedAtUtc THEN n.UpdatedAtUtc ELSE o.UpdatedAtUtc END
            FROM (SELECT * FROM ChartSections WHERE SectionCode = N'old:3E') AS o
            FULL OUTER JOIN (SELECT * FROM ChartSections WHERE SectionCode = N'old:3F') AS n ON n.EncounterId = o.EncounterId;

            DELETE FROM ChartSections WHERE SectionCode LIKE N'old:%';
            """;

        public const string Down = """
            UPDATE ChartSections SET SectionCode = N'new:' + SectionCode
            WHERE SectionCode IN (N'3A', N'3B', N'3C', N'3D', N'3E', N'6B', N'6C');

            UPDATE ChartSections SET SectionCode = N'3B' WHERE SectionCode = N'new:3A';
            UPDATE ChartSections SET SectionCode = N'3D' WHERE SectionCode = N'new:3C';
            UPDATE ChartSections SET SectionCode = N'3I' WHERE SectionCode = N'new:3E';
            UPDATE ChartSections SET SectionCode = N'3G' WHERE SectionCode = N'new:6B';
            UPDATE ChartSections SET SectionCode = N'3H' WHERE SectionCode = N'new:6C';

            INSERT INTO ChartSections (UserId, EncounterId, SectionCode, DataJson, UpdatedById, UpdatedAtUtc)
            SELECT UserId, EncounterId, N'3A', JSON_MODIFY(DataJson, N'$.palpation', NULL), UpdatedById, UpdatedAtUtc
            FROM ChartSections WHERE SectionCode = N'new:3B' AND ISJSON(DataJson) = 1 AND JSON_MODIFY(DataJson, N'$.palpation', NULL) <> N'{}';
            INSERT INTO ChartSections (UserId, EncounterId, SectionCode, DataJson, UpdatedById, UpdatedAtUtc)
            SELECT UserId, EncounterId, N'3C', JSON_QUERY(DataJson, N'$.palpation'), UpdatedById, UpdatedAtUtc
            FROM ChartSections WHERE SectionCode = N'new:3B' AND ISJSON(DataJson) = 1 AND JSON_QUERY(DataJson, N'$.palpation') IS NOT NULL;
            INSERT INTO ChartSections (UserId, EncounterId, SectionCode, DataJson, UpdatedById, UpdatedAtUtc)
            SELECT UserId, EncounterId, N'3E', COALESCE(JSON_QUERY(DataJson, N'$.orthopedic'), N'{}'), UpdatedById, UpdatedAtUtc
            FROM ChartSections WHERE SectionCode = N'new:3D' AND ISJSON(DataJson) = 1 AND COALESCE(JSON_QUERY(DataJson, N'$.orthopedic'), N'{}') <> N'{}';
            INSERT INTO ChartSections (UserId, EncounterId, SectionCode, DataJson, UpdatedById, UpdatedAtUtc)
            SELECT UserId, EncounterId, N'3F', COALESCE(JSON_QUERY(DataJson, N'$.neurological'), N'{}'), UpdatedById, UpdatedAtUtc
            FROM ChartSections WHERE SectionCode = N'new:3D' AND ISJSON(DataJson) = 1 AND COALESCE(JSON_QUERY(DataJson, N'$.neurological'), N'{}') <> N'{}';

            DELETE FROM ChartSections WHERE SectionCode LIKE N'new:%';
            """;
    }
}
