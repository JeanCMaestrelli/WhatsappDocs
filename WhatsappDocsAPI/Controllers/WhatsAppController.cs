using Microsoft.AspNetCore.Mvc;
using WhatsappDocsAPI.Services;

namespace WhatsappDocsAPI.Controllers;

[ApiController]
[Route("api/WhatsApp")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public class WhatsAppController(EvolutionWhatsAppService service, ILogger<WhatsAppController> logger) : ControllerBase
{
    [HttpGet("status")]
    public async Task<IActionResult> Status(CancellationToken token)
    {
        try { return Ok(await service.GetStatus(token)); }
        catch (OperationCanceledException) when (token.IsCancellationRequested) { return StatusCode(499); }
        catch (Exception ex) { return Failure(ex); }
    }

    [HttpPost("conectar")]
    public async Task<IActionResult> Connect(CancellationToken token)
    {
        if (!service.Configured) return StatusCode(503, new { error = "A integração do WhatsApp precisa ser configurada no servidor." });
        try { return Ok(await service.Connect(token)); }
        catch (OperationCanceledException) when (token.IsCancellationRequested) { return StatusCode(499); }
        catch (Exception ex) { return Failure(ex); }
    }

    [HttpPost("desconectar")]
    public async Task<IActionResult> Disconnect(CancellationToken token)
    {
        if (!service.Configured) return StatusCode(503, new { error = "A integração do WhatsApp precisa ser configurada no servidor." });
        try { await service.Disconnect(token); return Ok(new { success = true }); }
        catch (OperationCanceledException) when (token.IsCancellationRequested) { return StatusCode(499); }
        catch (Exception ex) { return Failure(ex); }
    }

    private IActionResult Failure(Exception exception)
    {
        logger.LogError(exception, "Falha ao consultar conexão do WhatsApp na Evolution API");
        var message = exception is HttpRequestException { StatusCode: System.Net.HttpStatusCode.Unauthorized or System.Net.HttpStatusCode.Forbidden }
            ? "A Evolution API recusou o acesso. Verifique a chave configurada no servidor."
            : exception is HttpRequestException { StatusCode: System.Net.HttpStatusCode.NotFound }
                ? "A instância do WhatsApp não foi encontrada. Verifique a configuração no servidor."
                : "Não foi possível concluir a operação no WhatsApp. Verifique se a Evolution API está disponível e tente novamente.";
        return StatusCode(502, new { error = message });
    }
}
