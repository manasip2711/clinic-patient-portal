using ChiroPortal_Backend.Models.DTOs;

namespace ChiroPortal_Backend.Services;

/// <summary>Everything a signed-in patient can see and change on their dashboard.
/// Every method takes the patient's own user id, so a patient only ever reaches their own records.</summary>
public interface IPatientPortalService
{
    Task<PatientSummary?> GetSummaryAsync(int userId);

    Task<PatientDetails?> GetDetailsAsync(int userId);
    Task<string?> UpdateDetailsAsync(int userId, PatientDetails details);   // returns an error message, or null when saved

    Task<List<PatientDocumentDto>> GetDocumentsAsync(int userId);
    Task<(string Path, string ContentType)?> GetDocumentFileAsync(int userId, int documentId);
    Task<(PatientDocumentDto? Document, string? Error)> AddDocumentAsync(int userId, string documentType, IFormFile file);
    Task<bool> DeleteDocumentAsync(int userId, int documentId);

    Task<List<ConsentRecordDto>> GetConsentsAsync(int userId);

    Task<List<PatientAppointmentDto>> GetAppointmentsAsync(int userId);

    Task<List<QuestionnaireDto>> GetQuestionnairesAsync(int userId, string kind);
    Task<(QuestionnaireDto? Saved, string? Error)> SaveQuestionnaireAsync(int userId, string kind, string answersJson);
}