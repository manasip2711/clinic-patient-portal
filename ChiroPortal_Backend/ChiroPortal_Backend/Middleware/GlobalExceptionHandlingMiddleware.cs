using System.Net;
using System.Text.Json;
using ChiroPortal_Backend.Models.Responses;

namespace ChiroPortal_Backend.Middleware;

/// <summary>
/// Last-resort handler for unhandled exceptions. Logs the full error and returns a stable JSON body.
/// </summary>
public sealed class GlobalExceptionHandlingMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<GlobalExceptionHandlingMiddleware> _logger;

    public GlobalExceptionHandlingMiddleware(
        RequestDelegate next,
        ILogger<GlobalExceptionHandlingMiddleware> logger)
    {
        _next = next;
        _logger = logger;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await _next(context);
        }
        catch (Exception ex)
        {
            if (context.Response.HasStarted)
                throw;

            _logger.LogError(ex, "Unhandled exception: {Path}", context.Request.Path);

            context.Response.StatusCode = (int)HttpStatusCode.InternalServerError;
            context.Response.ContentType = "application/json; charset=utf-8";

            // Never leak exception details to clients; the full error is in the logs.
            var body = StandardApiResponse.Error("An unexpected error occurred.");
            await context.Response.WriteAsync(JsonSerializer.Serialize(body));
        }
    }
}
