using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;

namespace ChiroPortal_Backend.Models;

public class TreatmentProcedure
{
    [Key, MaxLength(30)] public string Code { get; set; } = "";
    [MaxLength(200)] public string Name { get; set; } = "";
    [Precision(12, 2)] public decimal UnitPrice { get; set; }
    [Precision(12, 2)] public decimal TreatmentPrice { get; set; }
    public bool Dme { get; set; }
}

[PrimaryKey(nameof(CombinationCode), nameof(ProcedureCode))]
[Index(nameof(CombinationCode), nameof(Position), IsUnique = true)]
public class TreatmentCombinationMember
{
    [MaxLength(60)] public string CombinationCode { get; set; } = "";
    [MaxLength(30)] public string ProcedureCode { get; set; } = "";
    public int Position { get; set; }
}

[Index(nameof(ChartSectionId), nameof(Position))]
public class TreatmentPlanService
{
    public int Id { get; set; }
    public int ChartSectionId { get; set; }
    public ChartSection ChartSection { get; set; } = null!;
    public int Position { get; set; }
    [MaxLength(30)] public string ProcedureCode { get; set; } = "";
    public TreatmentProcedure Procedure { get; set; } = null!;
    [Precision(12, 2)] public decimal Price { get; set; }
    public string DetailsJson { get; set; } = "{}";
    public List<TreatmentPlanLocation> Locations { get; set; } = [];
}

public class TreatmentPlanLocation
{
    public int Id { get; set; }
    public int TreatmentPlanServiceId { get; set; }
    public int Position { get; set; }
    [MaxLength(160)] public string Location { get; set; } = "";
    [MaxLength(12)] public string Direction { get; set; } = "";
}
