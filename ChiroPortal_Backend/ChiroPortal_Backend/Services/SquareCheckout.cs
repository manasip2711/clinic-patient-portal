using System.Net.Http.Headers;
using System.Text.Json;
using System.Text.Json.Nodes;
using ChiroPortal_Backend.Models;

namespace ChiroPortal_Backend.Services;

public sealed class SquareCheckoutException(string message) : Exception(message);
public sealed record SquareLink(string OrderId, string Url);
public sealed record SquareReceipt(string PaymentId, DateTime PaidAtUtc);

public sealed class SquareCheckout(HttpClient client, IConfiguration configuration, ILogger<SquareCheckout> logger)
{
    public string Mode => (configuration["SquareEnvironment"] ?? "sandbox").Trim().ToLowerInvariant();
    private string? Token => configuration["SquareAccessToken"]?.Trim();

    private void CheckSettings()
    {
        if (Mode is not ("sandbox" or "production") || string.IsNullOrWhiteSpace(Token))
            throw new SquareCheckoutException("Square checkout is not configured. Please contact the clinic.");
    }

    private async Task<JsonNode> Send(HttpMethod method, string path, object? body, CancellationToken ct)
    {
        CheckSettings();
        var host = Mode == "production" ? "https://connect.squareup.com" : "https://connect.squareupsandbox.com";
        using var request = new HttpRequestMessage(method, host + "/v2/" + path);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", Token);
        request.Headers.Add("Square-Version", "2026-11-18");
        if (body != null) request.Content = JsonContent.Create(body);
        try
        {
            using var response = await client.SendAsync(request, ct);
            if (!response.IsSuccessStatusCode)
            {
                logger.LogWarning("Square returned HTTP {Status} for visit billing.", (int)response.StatusCode);
                throw new SquareCheckoutException("Square could not complete the request. Please try again or contact the clinic.");
            }
            return await response.Content.ReadFromJsonAsync<JsonNode>(ct) ?? throw InvalidResponse();
        }
        catch (Exception ex) when (ex is HttpRequestException or JsonException || ex is OperationCanceledException && !ct.IsCancellationRequested)
        {
            throw new SquareCheckoutException("Square is unavailable. Please try again.");
        }
    }

    public async Task<string> Location(CancellationToken ct)
    {
        CheckSettings();
        var configured = configuration["SquareLocationId"]?.Trim();
        if (!string.IsNullOrEmpty(configured)) return configured;
        var result = await Send(HttpMethod.Get, "locations", null, ct);
        var active = (result["locations"] as JsonArray ?? []).Where(x =>
            (string?)x?["status"] == "ACTIVE" && (string?)x?["currency"] == "USD").ToList();
        if (active.Count != 1 || string.IsNullOrWhiteSpace((string?)active[0]?["id"]))
            throw new SquareCheckoutException("The clinic needs to select its Square location before checkout.");
        return (string)active[0]!["id"]!;
    }

    public async Task<SquareLink> Create(VisitBill bill, CancellationToken ct)
    {
        var result = await Send(HttpMethod.Post, "online-checkout/payment-links", new
        {
            idempotency_key = bill.Id.ToString("N"),
            quick_pay = new { name = "Visit bill", location_id = bill.SquareLocationId, price_money = new { amount = bill.AmountCents, currency = "USD" } },
            checkout_options = new { allow_tipping = false, enable_coupon = false, enable_loyalty = false },
            payment_note = "Bill " + bill.Id.ToString("N")
        }, ct);
        var link = result["payment_link"];
        var order = (string?)link?["order_id"];
        if (string.IsNullOrEmpty(order) || !Uri.TryCreate((string?)link?["url"], UriKind.Absolute, out var url)
            || url.Scheme != "https" || !url.IsDefaultPort || url.Host is not ("square.link" or "sandbox.square.link" or "checkout.square.site"))
            throw InvalidResponse();
        return new(order, url.AbsoluteUri);
    }

    public async Task<SquareReceipt?> Receipt(VisitBill bill, CancellationToken ct)
    {
        var order = (await Send(HttpMethod.Get, "orders/" + Uri.EscapeDataString(bill.SquareOrderId!), null, ct))["order"];
        if ((string?)order?["id"] != bill.SquareOrderId || (string?)order?["location_id"] != bill.SquareLocationId)
            throw InvalidResponse();
        foreach (var tender in order?["tenders"] as JsonArray ?? [])
        {
            var id = (string?)tender?["payment_id"] ?? (string?)tender?["id"];
            if (string.IsNullOrEmpty(id)) continue;
            var pay = (await Send(HttpMethod.Get, "payments/" + Uri.EscapeDataString(id), null, ct))["payment"];
            if ((string?)pay?["status"] != "COMPLETED") continue;
            if ((string?)pay?["id"] != id || (string?)pay?["order_id"] != bill.SquareOrderId ||
                (string?)pay?["location_id"] != bill.SquareLocationId || (string?)pay?["amount_money"]?["currency"] != "USD" ||
                (long?)pay?["amount_money"]?["amount"] != bill.AmountCents)
                throw new SquareCheckoutException("The payment needs review by the clinic. Please contact the office.");
            var stamp = (string?)pay?["updated_at"] ?? (string?)pay?["created_at"];
            if (!DateTimeOffset.TryParse(stamp, out var date)) throw InvalidResponse();
            return new(id, date.UtcDateTime);
        }
        return null;
    }

    private static SquareCheckoutException InvalidResponse() => new("Square could not verify this bill. Please contact the clinic.");
}
