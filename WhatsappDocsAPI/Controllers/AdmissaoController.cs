using System.Globalization;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Mvc;
using WhatsappDocsAPI.Models;
using WhatsappDocsAPI.Repository;
using WhatsappDocsAPI.Services;

namespace WhatsappDocsAPI.Controllers;

[ApiController,Route("api/Admissao")]
public class AdmissaoController(AdmissaoRepository repository,ILogger<AdmissaoController> logger,ConferenciaLinkService links) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Listar()
    {
        try { return Ok(await repository.Listar()); }
        catch(Exception ex) { return Falha(ex,"Não foi possível carregar as admissões. Tente novamente."); }
    }
    [HttpGet("{id:long}")]
    public async Task<IActionResult> Consultar(long id)
    {
        try { var item=await repository.Consultar(id); return item==null?NotFound(new {error="Solicitação não encontrada."}):Ok(item); }
        catch(Exception ex) { return Falha(ex,"Não foi possível carregar esta solicitação. Tente novamente."); }
    }
    [HttpGet("{id:long}/documentos/{documentoId:long}")]
    public async Task<IActionResult> Imagem(long id,long documentoId)
    {
        try
        {
            var item=await repository.Imagem(id,documentoId);
            if(item==null) return NotFound(new {error="Documento não encontrado."});
            Response.Headers.CacheControl="no-store";
            Response.Headers["X-Content-Type-Options"]="nosniff";
            return File(item.Imagem,item.Mimetype);
        }
        catch(Exception ex) { return Falha(ex,"Não foi possível abrir o documento. Tente novamente."); }
    }
    [HttpPut("{id:long}")]
    public Task<IActionResult> Salvar(long id,AdmissaoEdicao dados) => Gravar(id,dados,false);
    [HttpPost("{id:long}/conferir")]
    public Task<IActionResult> Conferir(long id,AdmissaoEdicao dados) => Gravar(id,dados,true);

    [HttpPost("{id:long}/link")]
    public async Task<IActionResult> GerarLink(long id)
    {
        Response.Headers.CacheControl="no-store";
        try {
            var link=await links.Criar(id);
            return link==null?Conflict(new {error="O link só pode ser gerado com os documentos completos e antes da confirmação do candidato ou da conferência interna."}):Ok(link);
        } catch(Exception ex) { return Falha(ex,"Não foi possível gerar o link de conferência. Tente novamente."); }
    }

    private async Task<IActionResult> Gravar(long id,AdmissaoEdicao dados,bool confirmar)
    {
        var error=AdmissaoValidation.Validar(dados,confirmar);
        if(error!=null) return BadRequest(new {error});
        try
        {
            return (await repository.Salvar(id,dados,confirmar)) switch {
                "inexistente" => NotFound(new {error="Solicitação não encontrada."}),
                "conflito" => Conflict(new {error="Esta solicitação foi alterada ou já foi encerrada. Feche e abra novamente para consultar os dados atuais."}),
                "pendentes" => BadRequest(new {error="Receba a CNH ou RG e CPF, o comprovante de residência e a Carteira de Trabalho Digital em PDF antes de confirmar a conferência."}),
                "novos_documentos" => BadRequest(new {error="Receba o título de eleitor e, para sexo masculino, o certificado de reservista ou de dispensa com número e série. Se o sexo ainda não estiver identificado, informe-o no atendimento antes de confirmar."}),
                "dados_complementares" => BadRequest(new {error=AdmissaoValidation.OrientacaoComplementares}),
                _ => Ok(new {isOk=true})
            };
        }
        catch(Exception ex) { return Falha(ex,"Não foi possível salvar a conferência. Tente novamente."); }
    }
    private IActionResult Falha(Exception ex,string mensagem)
    {
        logger.LogError(ex,"Falha na operação de admissão");
        return StatusCode(500,new {error=DatabaseErrorMessages.Translate(ex,mensagem)});
    }
}
