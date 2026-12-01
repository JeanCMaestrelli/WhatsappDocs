using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using WhatsappDocsAPI.Models;
using WhatsappDocsAPI.Repository;
using WhatsappDocsAPI.Services;

namespace WhatsappDocsAPI.Controllers;

[ApiController,Route("api/Conferencia"),EnableRateLimiting("conferencia")]
public class ConferenciaController(AdmissaoRepository repository,ILogger<ConferenciaController> logger) : ControllerBase
{
    private string? Hash()
    {
        Response.Headers.CacheControl="no-store";
        Response.Headers["Referrer-Policy"]="no-referrer";
        var auth=Request.Headers.Authorization.ToString();
        return auth.StartsWith("Bearer ",StringComparison.OrdinalIgnoreCase)?ConferenciaLinkService.Hash(auth[7..]):null;
    }
    private IActionResult Invalido() => StatusCode(410,new {error="Este link não está disponível. Ele pode ter expirado, sido substituído ou já ter sido utilizado. Peça um novo link ao atendimento."});
    [HttpGet]
    public async Task<IActionResult> Consultar()
    {
        var hash=Hash(); if(hash==null) return Invalido();
        try {
            var link=await repository.BuscarLink(hash); if(link==null) return Invalido();
            var item=await repository.ConsultarPublico(link.Id,hash);
            return item==null?Invalido():Ok(item);
        } catch(Exception ex) { return Falha(ex); }
    }
    [HttpGet("documentos/{documentoId:long}")]
    public async Task<IActionResult> Imagem(long documentoId)
    {
        var hash=Hash(); if(hash==null) return Invalido();
        try {
            var item=await repository.ImagemPublica(documentoId,hash); if(item==null) return Invalido();
            Response.Headers["X-Content-Type-Options"]="nosniff";
            return File(item.Imagem,item.Mimetype);
        } catch(Exception ex) { return Falha(ex); }
    }
    [HttpPost("confirmar")]
    public async Task<IActionResult> Confirmar(AdmissaoEdicao dados)
    {
        var hash=Hash(); if(hash==null) return Invalido();
        var erro=AdmissaoValidation.Validar(dados,true);
        if(erro!=null) return BadRequest(new {error=erro});
        try {
            var link=await repository.BuscarLink(hash); if(link==null) return Invalido();
            return (await repository.Salvar(link.Id,dados,true,hash)) switch {
                "sucesso" => Ok(new {isOk=true}),
                "conflito" => Conflict(new {error="Os dados mudaram enquanto você conferia. Reabra o link para carregar os dados atuais antes de enviar."}),
                "pendentes" => BadRequest(new {error="Ainda faltam documentos ou dados. Entre em contato com o atendimento."}),
                "novos_documentos" => BadRequest(new {error="Receba o título de eleitor e, para sexo masculino, o certificado de reservista ou de dispensa com número e série. Se o sexo ainda não estiver identificado, informe-o no atendimento antes de confirmar."}),
                "dados_complementares" => BadRequest(new {error=AdmissaoValidation.OrientacaoComplementares}),
                _ => Invalido()
            };
        } catch(Exception ex) { return Falha(ex); }
    }
    private IActionResult Falha(Exception ex)
    {
        logger.LogError(ex,"Falha na conferência pelo candidato");
        return StatusCode(500,new {error=DatabaseErrorMessages.Translate(ex,"Não foi possível concluir a conferência. Tente novamente em instantes.")});
    }
}
