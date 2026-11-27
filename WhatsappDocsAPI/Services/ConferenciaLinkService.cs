using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using WhatsappDocsAPI.Repository;

namespace WhatsappDocsAPI.Services;

public class ConferenciaLinkService(AdmissaoRepository repository,IConfiguration configuration)
{
    public static string? Hash(string? token) => token!=null && Regex.IsMatch(token,"^[a-f0-9]{64}$")
        ? Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token))).ToLowerInvariant() : null;

    public async Task<object?> Criar(long id)
    {
        var baseUrl=configuration["Conferencia:BaseUrl"]??"http://127.0.0.1:8088";
        if(!Uri.TryCreate(baseUrl,UriKind.Absolute,out var uri) ||
           uri.Scheme is not ("http" or "https") || !string.IsNullOrEmpty(uri.UserInfo) ||
           !string.IsNullOrEmpty(uri.Query) || !string.IsNullOrEmpty(uri.Fragment) || uri.AbsolutePath!="/")
            throw new InvalidOperationException("Endereço do formulário não configurado corretamente.");
        var token=Convert.ToHexString(RandomNumberGenerator.GetBytes(32)).ToLowerInvariant();
        var expiraEm=DateTime.UtcNow.AddHours(48);
        if(!await repository.CriarLink(id,Hash(token)!,expiraEm)) return null;
        // Fragmento não é enviado aos logs do servidor ou como parâmetro da URL da API.
        return new {url=baseUrl.TrimEnd('/')+"/conferencia#"+token,expiraEm};
    }
}
