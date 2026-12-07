using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using ChiroPortal_Backend.Models.DTOs;
using ChiroPortal_Backend.Services;

namespace ChiroPortal_Backend.Controllers;

/// <summary>The patient dashboard. Only a signed-in PATIENT can use it, and only for their own records:
/// the user id always comes from the sign-in token, never from the address or the form.</summary>
[ApiController]
[Route("api/patient")]
[Authorize(Policy = "Patient")]
[Tags("Patient dashboard")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public class PatientPortalController : ControllerBase
{
    private readonly IPatientPortalService _portal;
    private readonly IAcuitySyncService _acuitySync;

    public PatientPortalController(IPatientPortalService portal, IAcuitySyncService acuitySync)
    {
        _portal = portal;
        _acuitySync = acuitySync;
    }

    private int? CurrentUserId()
    {
        var idValue = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        return int.TryParse(idValue, out var id) ? id : null;
    }

    /// <summary>GET api/patient/summary. Numbers for the dashboard tiles.</summary>
    [HttpGet("summary")]
    public async Task<IActionResult> Summary()
    {
        if (CurrentUserId() is not int id) return Unauthorized();
        var summary = await _portal.GetSummaryAsync(id);
        return summary == null ? NotFound() : Ok(summary);
    }

    /// <summary>GET api/patient/details. Personal details and insurance.</summary>
    [HttpGet("details")]
    public async Task<IActionResult> GetDetails()
    {
        if (CurrentUserId() is not int id) return Unauthorized();
        var details = await _portal.GetDetailsAsync(id);
        return details == null ? NotFound(new { message = "We could not find your details." }) : Ok(details);
    }

    /// <summary>PUT api/patient/details. Saves changed personal details and insurance.</summary>
    [HttpPut("details")]
    public async Task<IActionResult> UpdateDetails([FromBody] PatientDetails details)
    {
        if (CurrentUserId() is not int id) return Unauthorized();
        var error = await _portal.UpdateDetailsAsync(id, details);
        return error == null ? NoContent() : BadRequest(new { message = error });
    }

    /// <summary>GET api/patient/documents. The list of card photos.</summary>
    [HttpGet("documents")]
    public async Task<IActionResult> GetDocuments()
    {
        if (CurrentUserId() is not int id) return Unauthorized();
        return Ok(await _portal.GetDocumentsAsync(id));
    }

    /// <summary>GET api/patient/documents/5/file. The picture itself.</summary>
    [HttpGet("documents/{documentId:int}/file")]
    public async Task<IActionResult> GetDocumentFile(int documentId)
    {
        if (CurrentUserId() is not int id) return Unauthorized();
        var file = await _portal.GetDocumentFileAsync(id, documentId);
        if (file == null) return NotFound();

        Response.Headers.CacheControl = "no-store";   // health information: do not keep copies in the browser cache
        return PhysicalFile(file.Value.Path, file.Value.ContentType);
    }

    /// <summary>POST api/patient/documents (multipart: documentType + file). Adds or replaces a card photo.</summary>
    [HttpPost("documents")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(10 * 1024 * 1024)]
    [RequestFormLimits(MultipartBodyLengthLimit = 10 * 1024 * 1024)]
    public async Task<IActionResult> AddDocument([FromForm] DocumentUploadRequest request)
    {
        if (CurrentUserId() is not int id) return Unauthorized();
        var (doc, error) = await _portal.AddDocumentAsync(id, request.DocumentType, request.File!);
        return error == null ? Ok(doc) : BadRequest(new { message = error });
    }

    /// <summary>DELETE api/patient/documents/5. Removes a card photo.</summary>
    [HttpDelete("documents/{documentId:int}")]
    public async Task<IActionResult> DeleteDocument(int documentId)
    {
        if (CurrentUserId() is not int id) return Unauthorized();
        return await _portal.DeleteDocumentAsync(id, documentId) ? NoContent() : NotFound();
    }

    /// <summary>GET api/patient/consents. The signed consent forms.</summary>
    [HttpGet("consents")]
    public async Task<IActionResult> GetConsents()
    {
        if (CurrentUserId() is not int id) return Unauthorized();
        return Ok(await _portal.GetConsentsAsync(id));
    }

    /// <summary>GET api/patient/questionnaires/health (or fitness). Every saved copy, newest first.</summary>
    [HttpGet("questionnaires/{kind}")]
    public async Task<IActionResult> GetQuestionnaires(string kind)
    {
        if (CurrentUserId() is not int id) return Unauthorized();
        return Ok(await _portal.GetQuestionnairesAsync(id, kind));
    }

    /// <summary>GET api/patient/appointments. The patient's visits, oldest first, each marked upcoming or not.</summary>
    [HttpGet("appointments")]
    public async Task<IActionResult> GetAppointments()
    {
        if (CurrentUserId() is not int id) return Unauthorized();
        // Pick up visits booked in Acuity since last time (if Acuity is set up). A failure here never blocks the page.
        try { await _acuitySync.SyncForPatientAsync(id); } catch (Exception) { /* Acuity unreachable: show what we have */ }
        return Ok(await _portal.GetAppointmentsAsync(id));
    }
    
    /// <summary>POST api/patient/questionnaires/health (or fitness). Saves a new copy of the answers.</summary>
    [HttpPost("questionnaires/{kind}")]
    public async Task<IActionResult> SaveQuestionnaire(string kind, [FromBody] QuestionnaireSaveRequest request)
    {
        if (CurrentUserId() is not int id) return Unauthorized();
        var (saved, error) = await _portal.SaveQuestionnaireAsync(id, kind, request.AnswersJson);
        return error == null ? Ok(saved) : BadRequest(new { message = error });
    }
}
