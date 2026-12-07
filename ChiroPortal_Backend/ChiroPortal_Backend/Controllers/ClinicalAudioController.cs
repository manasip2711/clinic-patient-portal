using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ChiroPortal_Backend.Data;
using ChiroPortal_Backend.Models;
using ChiroPortal_Backend.Services;

namespace ChiroPortal_Backend.Controllers;

[ApiController, Authorize(Roles = "ADMIN"), Route("api/doctor"), ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public class ClinicalAudioController(AppDbContext db, IWebHostEnvironment env) : ControllerBase
{
    private Task<ClinicalNote?> Find(int userId, int encounterId) => db.ClinicalNotes.FirstOrDefaultAsync(n => n.UserId == userId && n.EncounterId == encounterId);
    private string AudioPath(string name) => Path.Combine(env.ContentRootPath, "App_Data", "recordings", Path.GetFileName(name));
    [HttpPost("patients/{userId:int}/notes/{encounterId:int}/audio"), Consumes("multipart/form-data"), RequestSizeLimit(160 * 1024 * 1024), RequestFormLimits(MultipartBodyLengthLimit = 160 * 1024 * 1024)]
    public async Task<IActionResult> Save(int userId, int encounterId, IFormFile audio, [FromForm] double seconds, [FromForm] string? recordingId, CancellationToken cancel)
    {
        var n = await Find(userId, encounterId);
        if (n == null || !n.RecordingConsentConfirmed || n.SignedAtUtc != null) return Conflict(new { message = "Save recording consent on an open note first." });
        Guid retryId = default;
        if (recordingId != null && !Guid.TryParse(recordingId, out retryId)) return BadRequest(new { message = "Invalid recording identifier." });
        // A dropped upload response can be retried without duplicating the audio.
        if (n.AudioFileName != null)
            return retryId != Guid.Empty && Path.GetFileNameWithoutExtension(n.AudioFileName) == retryId.ToString("N")
                ? Ok(DoctorPortalController.NoteDto(n))
                : Conflict(new { message = "This encounter already has a saved recording. Create a new encounter for another recording." });
        if (audio.Length is <= 12 or > 150 * 1024 * 1024 || !double.IsFinite(seconds) || seconds is <= 0 or > 10800) return BadRequest(new { message = "Check the audio length and file size (up to 150 MB, 3 hours)." });
        var header = new byte[12]; await using (var s = audio.OpenReadStream()) await s.ReadExactlyAsync(header, cancel);
        (string Extension, string Type)? format = header[0] == 0x1a && header[1] == 0x45 && header[2] == 0xdf && header[3] == 0xa3 ? (".webm", "audio/webm") : System.Text.Encoding.ASCII.GetString(header, 0, 4) == "OggS" ? (".ogg", "audio/ogg") : System.Text.Encoding.ASCII.GetString(header, 0, 4) == "RIFF" && System.Text.Encoding.ASCII.GetString(header, 8, 4) == "WAVE" ? (".wav", "audio/wav") : System.Text.Encoding.ASCII.GetString(header, 4, 4) == "ftyp" ? (".mp4", "audio/mp4") : null;
        if (format == null) return BadRequest(new { message = "Unsupported audio container." });
        Directory.CreateDirectory(Path.Combine(env.ContentRootPath, "App_Data", "recordings"));
        var fileName = (retryId == Guid.Empty ? Guid.NewGuid() : retryId).ToString("N") + format.Value.Extension; var path = AudioPath(fileName);
        bool ownsFile = false;
        try
        {
            await using (var target = new FileStream(path, FileMode.CreateNew)) { ownsFile = true; await audio.CopyToAsync(target, cancel); }
            n.AudioFileName = fileName; n.AudioContentType = format.Value.Type; n.AudioSeconds = seconds; n.UpdatedAtUtc = DateTime.UtcNow; n.UpdatedById = PortalService.ActorId(User);
            db.PortalAuditEvents.Add(new PortalAuditEvent { ActorUserId = PortalService.ActorId(User), PatientUserId = userId, Action = "audio-saved", RecordId = n.Id });
            await db.SaveChangesAsync(cancel);
        }
        catch (DbUpdateConcurrencyException)
        {
            if (ownsFile) try { System.IO.File.Delete(path); } catch { }
            return Conflict(new { message = "The note changed during upload. Download your local recording before reloading the encounter." });
        }
        catch (IOException) when (!ownsFile) { return Conflict(new { message = "This recording upload is already in progress. Retry save shortly." }); }
        catch { if (ownsFile) try { System.IO.File.Delete(path); } catch { } throw; }
        return Ok(DoctorPortalController.NoteDto(n));
    }
    [HttpGet("patients/{userId:int}/notes/{encounterId:int}/audio")]
    public async Task<IActionResult> Audio(int userId, int encounterId)
    {
        var n = await Find(userId, encounterId);
        if (n?.AudioFileName == null || !System.IO.File.Exists(AudioPath(n.AudioFileName))) return NotFound();
        Response.Headers["X-Content-Type-Options"] = "nosniff";
        return PhysicalFile(AudioPath(n.AudioFileName), n.AudioContentType ?? "application/octet-stream", enableRangeProcessing: true);
    }
}
