namespace ChiroPortal_Backend.Models.Responses;

/// <summary>Consistent JSON envelopes for simple success / failure replies.</summary>
public static class StandardApiResponse
{
    public static object Ok(string message, int id) =>
        new { success = true, message, id };

    public static object Ok(string message) =>
        new { success = true, message };

    public static object Fail(string message) =>
        new { success = false, message };

    public static object Error(string message) =>
        new { success = false, message };
}
