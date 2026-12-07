using System.Net.Http.Headers;
using System.Text.Json;

namespace ChiroPortal_Backend.Services;

public sealed class SpeechBridgeClient(IHttpClientFactory factory)
{
    private HttpClient Client()
    {
        var url = Environment.GetEnvironmentVariable("SpeechServiceUrl");
        var key = Environment.GetEnvironmentVariable("SpeechServiceKey");
        if (string.IsNullOrWhiteSpace(url) || string.IsNullOrWhiteSpace(key)) throw new InvalidOperationException("Open-source transcription is not configured. Start the local speech service and configure SpeechServiceUrl and SpeechServiceKey.");
        var client = factory.CreateClient("SpeechBridge"); client.BaseAddress = new Uri(url.TrimEnd('/') + "/"); client.Timeout = TimeSpan.FromMinutes(10); client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", key);
        return client;
    }
    public async Task<JsonElement> Health(CancellationToken cancel)
    {
        using var client = Client(); using var response = await client.GetAsync("health", cancel);
        response.EnsureSuccessStatusCode(); return (await response.Content.ReadFromJsonAsync<JsonElement>(cancel));
    }
    public async Task<JsonElement> Transcribe(Stream input, CancellationToken cancel)
    {
        using var client = Client(); using var content = new StreamContent(input); content.Headers.ContentType = new MediaTypeHeaderValue("application/octet-stream");
        using var response = await client.PostAsync("transcribe", content, cancel);
        if (!response.IsSuccessStatusCode) throw new InvalidOperationException("The local speech service could not transcribe this audio. Check its terminal and model installation.");
        return await response.Content.ReadFromJsonAsync<JsonElement>(cancel);
    }
}
