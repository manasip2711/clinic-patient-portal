using System.Collections.Concurrent;
using System.Globalization;
using System.Reflection;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using ChiroPortal_Backend.Data;
using ChiroPortal_Backend.Models;

namespace ChiroPortal_Backend.Services;

/// <summary>
/// Reads and writes the seven extremity exam tables (AFTExam ... HandFingerExam) for the doctor chart.
/// The React chart sends one flat object per region whose keys are the column names, for example { "FlexionDeg": 120, "FlexionPain": true }.
/// A save replaces the whole row: a key that is missing or null clears that column.
/// </summary>
public static class RegionExamStore
{
    private static readonly ConcurrentDictionary<Type, PropertyInfo[]> FieldCache = new();
    private static readonly string[] SharedFields = [nameof(RegionExamBase.ExamSide), nameof(RegionExamBase.Comments)];

    /// <summary>The editable columns of one region table: ExamSide, Comments, then the region's own columns.</summary>
    public static PropertyInfo[] Fields(Type type) => FieldCache.GetOrAdd(type, t =>
        SharedFields.Select(name => typeof(RegionExamBase).GetProperty(name)!)
            .Concat(t.GetProperties(BindingFlags.Public | BindingFlags.Instance | BindingFlags.DeclaredOnly))
            .ToArray());

    public static bool IsKnown(string key) => RegionExamTypes.ByKey.ContainsKey(key);

    // ───────────── read ─────────────

    /// <summary>For each region: the row saved in this visit, if present.</summary>
    public static async Task<Dictionary<string, object>> LoadAsync(AppDbContext db, int userId, int encounterId)
    {
        var result = new Dictionary<string, object>();
        foreach (var (key, type) in RegionExamTypes.ByKey)
        {
            var rows = await (Task<List<RegionExamBase>>)LoadRowsMethod.MakeGenericMethod(type).Invoke(null, [db, userId, encounterId])!;
            var row = rows.FirstOrDefault(r => r.EncounterId == encounterId);
            if (row != null) result[key] = Dto(row);
        }
        return result;
    }

    private static readonly MethodInfo LoadRowsMethod = typeof(RegionExamStore).GetMethod(nameof(LoadRows), BindingFlags.NonPublic | BindingFlags.Static)!;
    private static async Task<List<RegionExamBase>> LoadRows<T>(AppDbContext db, int userId, int encounterId) where T : RegionExamBase =>
        (await db.Set<T>().AsNoTracking().Where(e => e.UserId == userId && e.EncounterId == encounterId).ToListAsync()).Cast<RegionExamBase>().ToList();

    public static object Dto(RegionExamBase row) => new
    {
        encounterId = row.EncounterId,
        savedAtUtc = row.UpdatedAtUtc,
        version = System.Convert.ToBase64String(row.RowVersion),
        data = Fields(row.GetType()).Where(p => p.GetValue(row) != null).ToDictionary(p => p.Name, p => p.GetValue(row)),
    };

    // ───────────── write ─────────────

    public sealed class VersionConflictException() : Exception("This exam changed in another window. Reload it before saving.");

    /// <summary>Saves one region for one visit. Throws ArgumentException for a value the column does not accept.</summary>
    public static Task<RegionExamBase> SaveAsync(AppDbContext db, string key, ClinicalEncounter encounter, JsonElement data, string? version, int actor) =>
        (Task<RegionExamBase>)SaveMethod.MakeGenericMethod(RegionExamTypes.ByKey[key]).Invoke(null, [db, encounter, data, version, actor])!;

    private static readonly MethodInfo SaveMethod = typeof(RegionExamStore).GetMethod(nameof(Save), BindingFlags.NonPublic | BindingFlags.Static)!;
    private static async Task<RegionExamBase> Save<T>(AppDbContext db, ClinicalEncounter encounter, JsonElement data, string? version, int actor) where T : RegionExamBase, new()
    {
        if (data.ValueKind != JsonValueKind.Object) throw new ArgumentException("Send the exam as a JSON object.");
        var known = Fields(typeof(T)).Select(p => p.Name).ToHashSet(StringComparer.Ordinal);
        var unknown = data.EnumerateObject().Select(p => p.Name).FirstOrDefault(name => !known.Contains(name));
        if (unknown != null) throw new ArgumentException("Unknown exam field: " + unknown + ".");

        var row = await db.Set<T>().FirstOrDefaultAsync(e => e.EncounterId == encounter.Id);
        if (row != null && version != null && version != System.Convert.ToBase64String(row.RowVersion)) throw new VersionConflictException();
        var now = DateTime.UtcNow;
        if (row == null)
        {
            row = new T { UserId = encounter.UserId, EncounterId = encounter.Id, CreatedById = actor, CreatedAtUtc = now };
            db.Set<T>().Add(row);
        }
        foreach (var property in Fields(typeof(T)))
            property.SetValue(row, data.TryGetProperty(property.Name, out var value) ? ConvertValue(property, value) : null);
        row.UpdatedById = actor;
        row.UpdatedAtUtc = now;
        return row;
    }

    private static object? ConvertValue(PropertyInfo property, JsonElement value)
    {
        if (value.ValueKind == JsonValueKind.Null || value.ValueKind == JsonValueKind.Undefined) return null;
        var type = Nullable.GetUnderlyingType(property.PropertyType) ?? property.PropertyType;
        var label = property.Name;
        if (type == typeof(bool))
        {
            if (value.ValueKind == JsonValueKind.True) return true;
            if (value.ValueKind == JsonValueKind.False) return false;
            if (value.ValueKind == JsonValueKind.String && bool.TryParse(value.GetString(), out var parsed)) return parsed;
            if (value.ValueKind == JsonValueKind.String && value.GetString()!.Trim().Length == 0) return null;
            throw new ArgumentException(label + " must be true or false.");
        }
        if (type == typeof(int))
        {
            int number;
            if (value.ValueKind == JsonValueKind.Number && value.TryGetInt32(out number)) { }
            else if (value.ValueKind == JsonValueKind.Number && value.TryGetDouble(out var real) && Math.Abs(real) < 100000) number = (int)Math.Round(real);
            else if (value.ValueKind == JsonValueKind.String)
            {
                var text = value.GetString()!.Trim();
                if (text.Length == 0) return null;
                if (!double.TryParse(text, NumberStyles.Float, CultureInfo.InvariantCulture, out var parsed) || Math.Abs(parsed) > 100000)
                    throw new ArgumentException(label + " must be a number.");
                number = (int)Math.Round(parsed);
            }
            else throw new ArgumentException(label + " must be a number.");
            var range = property.GetCustomAttribute<System.ComponentModel.DataAnnotations.RangeAttribute>();
            if (range != null && (number < System.Convert.ToInt32(range.Minimum) || number > System.Convert.ToInt32(range.Maximum)))
                throw new ArgumentException(label + " must be between " + range.Minimum + " and " + range.Maximum + ".");
            return number;
        }
        // text
        var textValue = value.ValueKind == JsonValueKind.String ? value.GetString()!.Trim() : value.GetRawText();
        if (textValue.Length == 0) return null;
        var letters = property.GetCustomAttribute<ExamLettersAttribute>();
        if (letters != null)
        {
            var upper = textValue.ToUpperInvariant().Replace(",", "").Replace(" ", "");
            if (upper.Any(c => !letters.Letters.Contains(c)))
                throw new ArgumentException(label + " accepts only " + string.Join(", ", letters.Letters.ToCharArray()) + ".");
            // Keep each letter once, in the form's order (T S N P I).
            return new string(letters.Letters.Where(upper.Contains).ToArray());
        }
        var options = property.GetCustomAttribute<ExamOptionsAttribute>();
        if (options != null)
        {
            var match = options.Options.FirstOrDefault(o => o.Equals(textValue, StringComparison.OrdinalIgnoreCase));
            return match ?? throw new ArgumentException(label + " must be one of: " + string.Join(", ", options.Options) + ".");
        }
        var max = property.GetCustomAttribute<System.ComponentModel.DataAnnotations.MaxLengthAttribute>()?.Length ?? 1000;
        return textValue.Length <= max ? textValue : textValue[..max];
    }
}
