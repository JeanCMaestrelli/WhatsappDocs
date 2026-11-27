using System.Net;
using System.Text.Json;

namespace WhatsappDocsAPI.Services;

public record WhatsAppStatus(bool Configured, string State);
public record WhatsAppQrCode(string? QrCode, string State);

public class EvolutionWhatsAppService(HttpClient http, IConfiguration configuration)
{
    private string Setting(string name) => configuration[$"Evolution:{name}"]?.Trim() ?? "";
    public bool Configured => Uri.TryCreate(Setting("BaseUrl"), UriKind.Absolute, out var uri)
        && (uri.Scheme == "http" || uri.Scheme == "https")
        && !string.IsNullOrEmpty(Setting("ApiKey")) && !string.IsNullOrEmpty(Setting("InstanceName"));

    private async Task<JsonDocument> Request(string operation, CancellationToken cancellationToken, HttpMethod? method = null)
    {
        if (!Configured) throw new InvalidOperationException("Configure a integração do WhatsApp no servidor.");
        var url = Setting("BaseUrl").TrimEnd('/') + "/instance/" + operation + "/" + Uri.EscapeDataString(Setting("InstanceName"));
        using var request = new HttpRequestMessage(method ?? HttpMethod.Get, url);
        request.Headers.Add("apikey", Setting("ApiKey"));
        using var response = await http.SendAsync(request, cancellationToken);
        if (!response.IsSuccessStatusCode)
            throw new HttpRequestException("A Evolution API não concluiu a consulta.", null, response.StatusCode);
        var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync(cancellationToken));
        if (document.RootElement.TryGetProperty("error", out var error) && error.ValueKind == JsonValueKind.True)
        {
            document.Dispose();
            throw new InvalidOperationException("Não foi possível consultar a instância do WhatsApp.");
        }
        return document;
    }

    private static string State(JsonElement root)
    {
        if (root.TryGetProperty("instance", out var instance) && instance.ValueKind == JsonValueKind.Object) root = instance;
        var value = root.TryGetProperty("state", out var state) ? state : root.TryGetProperty("status", out var status) ? status : default;
        return value.ValueKind == JsonValueKind.String ? value.GetString()?.ToLowerInvariant() ?? "unknown" : "unknown";
    }

    public async Task<WhatsAppStatus> GetStatus(CancellationToken token)
    {
        if (!Configured) return new(false, "unconfigured");
        using var document = await Request("connectionState", token);
        return new(true, State(document.RootElement));
    }
    public async Task Disconnect(CancellationToken token)
    {
        using var document = await Request("logout", token, HttpMethod.Delete);
    }

    public async Task<WhatsAppQrCode> Connect(CancellationToken token)
    {
        using var document = await Request("connect", token);
        var root = document.RootElement;
        var state = State(root);
        if (state == "open") return new(null, state);
        if (root.TryGetProperty("qrcode", out var nested) && nested.ValueKind == JsonValueKind.Object) root = nested;
        var raw = root.TryGetProperty("base64", out var base64) && base64.ValueKind == JsonValueKind.String ? base64.GetString() : null;
        if (string.IsNullOrWhiteSpace(raw)) return new(null, state);
        const string prefix = "data:image/png;base64,";
        var data = raw.StartsWith(prefix, StringComparison.OrdinalIgnoreCase) ? raw[prefix.Length..] : raw;
        // Só expõe a imagem PNG; não retorna o payload completo ou as credenciais da Evolution.
        var bytes = Convert.FromBase64String(data);
        if (bytes.Length < 8 || !bytes.AsSpan(0, 8).SequenceEqual(new byte[] { 137, 80, 78, 71, 13, 10, 26, 10 }))
            throw new InvalidOperationException("QR Code inválido.");
        return new(prefix + Convert.ToBase64String(bytes), state);
    }
}
