using System.Net;
using System.Net.Mail;

namespace ChiroPortal_Backend.Services;

/// <summary>Sends plain e-mails (for now only the password reset link).</summary>
public interface IEmailSender
{
    /// <summary>True when the SMTP settings are filled in (.env: SmtpHost, SmtpFrom, ...).</summary>
    bool IsConfigured { get; }

    Task SendAsync(string to, string subject, string body);
}

/// <summary>
/// E-mail through any SMTP account (Gmail/Outlook with an app password, SendGrid, the clinic's mail server...).
/// Settings come from .env, never from the code:
///   SmtpHost=smtp.gmail.com  SmtpPort=587  SmtpUser=...  SmtpPassword=...  SmtpFrom=office@example.com  SmtpEnableSsl=true
/// While SmtpHost is empty, nothing is sent (see PasswordResetService: the link is written to the backend window for testing).
/// </summary>
public class SmtpEmailSender : IEmailSender
{
    private static string? Setting(string name) =>
        string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable(name)) ? null : Environment.GetEnvironmentVariable(name)!.Trim();

    public bool IsConfigured => Setting("SmtpHost") != null && Setting("SmtpFrom") != null;

    public async Task SendAsync(string to, string subject, string body)
    {
        if (!IsConfigured) throw new InvalidOperationException("E-mail is not set up. Fill in SmtpHost and SmtpFrom in .env.");

        using var client = new SmtpClient(Setting("SmtpHost")!, int.TryParse(Setting("SmtpPort"), out var port) ? port : 587)
        {
            EnableSsl = !string.Equals(Setting("SmtpEnableSsl"), "false", StringComparison.OrdinalIgnoreCase),
            DeliveryMethod = SmtpDeliveryMethod.Network,
        };
        if (Setting("SmtpUser") != null)
            client.Credentials = new NetworkCredential(Setting("SmtpUser"), Setting("SmtpPassword") ?? "");

        using var message = new MailMessage(new MailAddress(Setting("SmtpFrom")!, "Demo Chiropractic Clinic"), new MailAddress(to))
        {
            Subject = subject,
            Body = body,
            IsBodyHtml = false,
        };
        await client.SendMailAsync(message);
    }
}
