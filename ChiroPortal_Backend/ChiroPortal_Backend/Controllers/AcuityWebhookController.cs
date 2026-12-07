using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.WebUtilities;
using ChiroPortal_Backend.Services;

namespace ChiroPortal_Backend.Controllers;

/// <summary>
/// Acuity Scheduling calls this when a booking is made, moved or canceled.
/// Set it up in Acuity: Integrations -> API -> Webhooks -> "https://YOUR-PUBLIC-ADDRESS/api/acuity/webhook".
/// Acuity cannot reach "localhost": for testing on your computer use a tunnel such as ngrok.
/// Every call must carry Acuity's signature, so nobody else can send fake bookings.
/// </summary>
[ApiController]
[Route("api/acuity")]
[AllowAnonymous]
[Tags("Acuity Scheduling")]
public class AcuityWebhookController : ControllerBase
{
    private readonly IAcuityService _acuity;
    private readonly IAcuitySyncService _sync;
    private readonly ILogger<AcuityWebhookController> _logger;

    public AcuityWebhookController(IAcuityService acuity, IAcuitySyncService sync, ILogger<AcuityWebhookController> logger)
    {
        _acuity = acuity;
        _sync = sync;
        _logger = logger;
    }

    /// <summary>POST api/acuity/webhook  (form data: action=scheduled&amp;id=12345&amp;calendarID=...)</summary>
    [HttpPost("webhook")]
    public async Task<IActionResult> Webhook()
    {
        if (!_acuity.IsConfigured) return NotFound();

        string body;
        using (var reader = new StreamReader(Request.Body))
            body = await reader.ReadToEndAsync();

        if (!_acuity.IsValidSignature(body, Request.Headers["x-acuity-signature"].ToString()))
        {
            _logger.LogWarning("Acuity webhook with a missing or wrong signature was refused");
            return Unauthorized();
        }

        var form = QueryHelpers.ParseQuery(body);
        var id = form.TryGetValue("id", out var idValue) ? idValue.ToString() : "";
        var action = form.TryGetValue("action", out var actionValue) ? actionValue.ToString() : "";
        if (!long.TryParse(id, out _)) return Ok();   // e.g. a gift certificate order: nothing to do

        // We never trust the webhook's own data: we ask Acuity for the booking itself.
        // Note: no names or emails are written to the log (health privacy).
        var saved = await _sync.SyncAppointmentAsync(id);
        _logger.LogInformation("Acuity webhook {Action} for booking {Id}: {Result}", action, id, saved ? "saved" : "Acuity not reachable");

        // 500 makes Acuity try again later (it retries for up to 24 hours)
        return saved ? Ok() : StatusCode(StatusCodes.Status500InternalServerError);
    }
}
