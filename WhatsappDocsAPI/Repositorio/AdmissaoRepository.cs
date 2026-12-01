using Dapper;
using OnEstoque.Data;
using WhatsappDocsAPI.Models;
using WhatsappDocsAPI.Services;

namespace WhatsappDocsAPI.Repository;

public class AdmissaoRepository(DapperContext context)
{
    private const string Select = """
        SELECT sol.id, sol.processoid AS ProcessoId, pes.nome AS PessoaNome,
          sol.nome, sol.cpf, sol.rg, sol.cnh, sol.titulo_eleitor AS TituloEleitor,sol.reservista_numero AS ReservistaNumero,sol.reservista_serie AS ReservistaSerie, COALESCE(sol.celular,pro.celular) AS Celular,
          sol.data_nascimento::text AS DataNascimento,sol.sexo,sol.nacionalidade,sol.nome_mae AS NomeMae,
          sol.estado_civil AS EstadoCivil,sol.nome_pai AS NomePai,sol.grau_instrucao AS GrauInstrucao,
          sol.raca,sol.cidade_nascimento AS CidadeNascimento,sol.uf_nascimento AS UfNascimento,sol.possui_dependentes AS PossuiDependentes,
          sol.titular_comprovante AS TitularComprovante, sol.logradouro, sol.numero,
          sol.complemento, sol.bairro, sol.cidade, sol.uf, sol.cep, sol.status,
          pro.status AS ProcessoStatus, sol.integrado, sol.data_integrado AS DataIntegrado,
          sol.criado_em AS CriadoEm, sol.atualizado_em AS AtualizadoEm,
          sol.conferido_em AS ConferidoEm, sol.confirmado_usuario_em AS ConfirmadoUsuarioEm,
          sol.atualizado_em::text AS Versao
        FROM admissao_solicitacao sol JOIN uraprocesso pro ON pro.id=sol.processoid
        JOIN pessoa pes ON pes.id=pro.pessoaid
        """;

    public async Task<IEnumerable<Admissao>> Listar()
    {
        await using var conn=context.CreateConnection();
        return await conn.QueryAsync<Admissao>(Select+" ORDER BY sol.criado_em DESC,sol.id DESC");
    }

    public async Task<Admissao?> Consultar(long id)
    {
        await using var conn=context.CreateConnection();
        using var result=await conn.QueryMultipleAsync(Select+"""
             WHERE sol.id=@id;
            SELECT id,mimetype,tipos_completos AS Tipos,criado_em AS CriadoEm
            FROM admissao_arquivo WHERE solicitacaoid=@id ORDER BY id DESC;
            SELECT nome,cpf,data_nascimento::text AS DataNascimento
            FROM admissao_dependente WHERE solicitacaoid=@id ORDER BY id;
            """,new {id});
        var item=await result.ReadSingleOrDefaultAsync<Admissao>();
        var docs=await result.ReadAsync<AdmissaoDocumento>();
        var dependentes=(await result.ReadAsync<AdmissaoDependente>()).ToList();
        if(item!=null) { item.Documentos=docs; item.Dependentes=dependentes; }
        return item;
    }

    public async Task<AdmissaoImagem?> Imagem(long id,long documentoId)
    {
        await using var conn=context.CreateConnection();
        return await conn.QuerySingleOrDefaultAsync<AdmissaoImagem>(
            "SELECT imagem,mimetype FROM admissao_arquivo WHERE solicitacaoid=@id AND id=@documentoId",new {id,documentoId});
    }

    // Retornos: inexistente, conflito de versão/estado, sucesso ou documentos pendentes.
    public async Task<string> Salvar(long id,AdmissaoEdicao dados,bool confirmar,string? tokenHash=null)
    {
        await using var conn=context.CreateConnection();
        await conn.OpenAsync();
        await using var tx=await conn.BeginTransactionAsync();
        // Mesma ordem de bloqueio usada pelo n8n: processo primeiro.
        var processoId=await conn.QuerySingleOrDefaultAsync<long?>(
            "SELECT processoid FROM admissao_solicitacao WHERE id=@id",new {id},tx);
        if(processoId==null) return "inexistente";
        var processoStatus=await conn.QuerySingleAsync<string>(
            "SELECT status FROM uraprocesso WHERE id=@processoId FOR UPDATE",new {processoId},tx);
        var atual=await conn.QuerySingleAsync<Admissao>(Select+" WHERE sol.id=@id FOR UPDATE OF sol",new {id},tx);
        var peloUsuario=tokenHash!=null;
        if(peloUsuario)
        {
            var valido=await conn.QuerySingleAsync<bool>("""
                SELECT COALESCE(link_token_hash=@tokenHash AND link_expira_em>CURRENT_TIMESTAMP
                  AND confirmado_usuario_em IS NULL,false)
                FROM admissao_solicitacao WHERE id=@id
                """,new {id,tokenHash},tx);
            if(!valido || atual.Status!="aguardando_conferencia" || processoStatus!="aguardando_conferencia") return "link_invalido";
        }
        var encerradoPeloUsuario=atual.ConfirmadoUsuarioEm!=null && processoStatus=="concluido";
        if(atual.Versao!=dados.Versao || atual.Integrado || atual.Status=="conferido" ||
           (processoStatus is not ("aberto" or "aguardando_conferencia") && !encerradoPeloUsuario)) return "conflito";
        if(confirmar)
        {
            var tipos=(await conn.QueryAsync<string>(
                "SELECT DISTINCT unnest(tipos_completos) FROM admissao_arquivo WHERE solicitacaoid=@id",new {id},tx)).ToHashSet();
            // Preserva a conferência interna de coletas já confirmadas pelo
            // candidato na regra anterior. Novas confirmações exigem CTPS.
            var legadoConfirmado=encerradoPeloUsuario && !peloUsuario && !tipos.Contains("ctps_digital");
            if(!legadoConfirmado && !tipos.Contains("ctps_digital")) return "pendentes";
            // Coletas já confirmadas podem ser conferidas internamente conforme
            // a regra em vigor na confirmação. Novos envios exigem o complemento.
            if(!encerradoPeloUsuario && (!tipos.Contains("titulo_eleitor") || string.IsNullOrWhiteSpace(dados.TituloEleitor)
                || dados.Sexo is not ("MASCULINO" or "FEMININO")
                || (dados.Sexo=="MASCULINO" && (!tipos.Contains("reservista") || string.IsNullOrWhiteSpace(dados.ReservistaNumero) || string.IsNullOrWhiteSpace(dados.ReservistaSerie))))) return "novos_documentos";
            if(!encerradoPeloUsuario && !AdmissaoValidation.ComplementaresCompletos(dados)) return "dados_complementares";
            if(!tipos.Contains("comprovante_residencia") ||
               !(tipos.Contains("cnh") || (tipos.Contains("rg") && tipos.Contains("cpf")))) return "pendentes";
            if(tipos.Contains("cnh") && string.IsNullOrWhiteSpace(dados.Cnh) &&
               !(tipos.Contains("rg") && tipos.Contains("cpf"))) return "pendentes";
        }
        // A lista é persistida separadamente, na mesma transação do titular.
        var args=new DynamicParameters(dados.GetType().GetProperties()
            .Where(p=>p.Name!=nameof(AdmissaoDados.Dependentes))
            .ToDictionary(p=>p.Name,p=>p.GetValue(dados)));
        args.Add("id",id); args.Add("confirmar",confirmar);
        args.Add("peloUsuario",peloUsuario);
        await conn.ExecuteAsync("""
            UPDATE admissao_solicitacao SET nome=@Nome,cpf=@Cpf,rg=@Rg,cnh=@Cnh,
              titulo_eleitor=@TituloEleitor,reservista_numero=@ReservistaNumero,reservista_serie=@ReservistaSerie,
              data_nascimento=CAST(@DataNascimento AS date),sexo=@Sexo,nacionalidade=@Nacionalidade,nome_mae=@NomeMae,
              estado_civil=@EstadoCivil,nome_pai=@NomePai,grau_instrucao=@GrauInstrucao,raca=@Raca,
              cidade_nascimento=@CidadeNascimento,uf_nascimento=@UfNascimento,possui_dependentes=@PossuiDependentes,
              celular=@Celular,titular_comprovante=@TitularComprovante,logradouro=@Logradouro,
              numero=@Numero,complemento=@Complemento,bairro=@Bairro,cidade=@Cidade,uf=@Uf,cep=@Cep,
              status=CASE WHEN @confirmar AND NOT @peloUsuario THEN 'conferido' ELSE status END,
              conferido_em=CASE WHEN @confirmar AND NOT @peloUsuario THEN CURRENT_TIMESTAMP ELSE conferido_em END,
              confirmado_usuario_em=CASE WHEN @peloUsuario THEN CURRENT_TIMESTAMP ELSE confirmado_usuario_em END,
              link_token_hash=CASE WHEN @confirmar THEN NULL ELSE link_token_hash END,
              link_expira_em=CASE WHEN @confirmar THEN NULL ELSE link_expira_em END,
              atualizado_em=CURRENT_TIMESTAMP WHERE id=@id;
            """,args,tx);
        await conn.ExecuteAsync("DELETE FROM admissao_dependente WHERE solicitacaoid=@id",new {id},tx);
        foreach(var dep in dados.Dependentes) await conn.ExecuteAsync("""
            INSERT INTO admissao_dependente(solicitacaoid,nome,cpf,data_nascimento)
            VALUES(@id,@Nome,@Cpf,CAST(@DataNascimento AS date))
            """,new {id,dep.Nome,dep.Cpf,dep.DataNascimento},tx);
        if(confirmar) await conn.ExecuteAsync("""
            UPDATE uraprocesso SET status='concluido',etapa='concluido',atualizado_em=CURRENT_TIMESTAMP
            WHERE id=@processoId;
            """,new {processoId},tx);
        await tx.CommitAsync();
        return "sucesso";
    }

    public async Task<bool> CriarLink(long id,string hash,DateTime expiraEm)
    {
        await using var conn=context.CreateConnection();
        return await conn.ExecuteAsync("""
            UPDATE admissao_solicitacao sol SET link_token_hash=@hash,link_expira_em=@expiraEm
            FROM uraprocesso pro WHERE sol.id=@id AND pro.id=sol.processoid
              AND sol.status='aguardando_conferencia' AND pro.status='aguardando_conferencia'
              AND NOT sol.integrado AND sol.confirmado_usuario_em IS NULL
              AND cardinality(admissao_documentos_faltantes(ARRAY(SELECT DISTINCT unnest(arq.tipos_completos)
                FROM admissao_arquivo arq WHERE arq.solicitacaoid=sol.id),sol.sexo))=0
              AND sol.titulo_eleitor IS NOT NULL
              AND (sol.sexo<>'MASCULINO' OR (sol.reservista_numero IS NOT NULL AND sol.reservista_serie IS NOT NULL))
            """,new {id,hash,expiraEm})==1;
    }

    public async Task<AdmissaoLink?> BuscarLink(string hash)
    {
        await using var conn=context.CreateConnection();
        return await conn.QuerySingleOrDefaultAsync<AdmissaoLink>("""
            SELECT sol.id,sol.link_token_hash AS Hash,sol.link_expira_em AS ExpiraEm
            FROM admissao_solicitacao sol JOIN uraprocesso pro ON pro.id=sol.processoid
            WHERE sol.link_token_hash=@hash AND sol.link_expira_em>CURRENT_TIMESTAMP
              AND sol.confirmado_usuario_em IS NULL AND NOT sol.integrado
              AND sol.status='aguardando_conferencia' AND pro.status='aguardando_conferencia'
            """,new {hash});
    }

    public async Task<ConferenciaPublica?> ConsultarPublico(long id,string hash)
    {
        await using var conn=context.CreateConnection();
        // Projeção própria: não expõe pessoa/processo, estado de integração ou dados internos.
        using var result=await conn.QueryMultipleAsync("""
            SELECT sol.nome,sol.cpf,sol.rg,sol.cnh,sol.titulo_eleitor AS TituloEleitor,sol.reservista_numero AS ReservistaNumero,sol.reservista_serie AS ReservistaSerie,COALESCE(sol.celular,pro.celular) AS Celular,
              sol.data_nascimento::text AS DataNascimento,sol.sexo,sol.nacionalidade,sol.nome_mae AS NomeMae,
              sol.estado_civil AS EstadoCivil,sol.nome_pai AS NomePai,sol.grau_instrucao AS GrauInstrucao,
              sol.raca,sol.cidade_nascimento AS CidadeNascimento,sol.uf_nascimento AS UfNascimento,sol.possui_dependentes AS PossuiDependentes,
              sol.titular_comprovante AS TitularComprovante,sol.logradouro,sol.numero,sol.complemento,
              sol.bairro,sol.cidade,sol.uf,sol.cep,sol.atualizado_em::text AS Versao,
              sol.link_expira_em AS ExpiraEm
            FROM admissao_solicitacao sol JOIN uraprocesso pro ON pro.id=sol.processoid
            WHERE sol.id=@id AND sol.link_token_hash=@hash AND sol.link_expira_em>CURRENT_TIMESTAMP
              AND sol.confirmado_usuario_em IS NULL AND sol.status='aguardando_conferencia'
              AND NOT sol.integrado AND pro.status='aguardando_conferencia';
            SELECT arq.id,arq.mimetype,arq.tipos_completos AS Tipos,arq.criado_em AS CriadoEm
            FROM admissao_arquivo arq JOIN admissao_solicitacao sol ON sol.id=arq.solicitacaoid
            WHERE sol.id=@id AND sol.link_token_hash=@hash AND sol.link_expira_em>CURRENT_TIMESTAMP
              AND sol.confirmado_usuario_em IS NULL ORDER BY arq.id DESC;
            SELECT dep.nome,dep.cpf,dep.data_nascimento::text AS DataNascimento
            FROM admissao_dependente dep JOIN admissao_solicitacao sol ON sol.id=dep.solicitacaoid
            JOIN uraprocesso pro ON pro.id=sol.processoid
            WHERE sol.id=@id AND sol.link_token_hash=@hash AND sol.link_expira_em>CURRENT_TIMESTAMP
              AND sol.confirmado_usuario_em IS NULL AND sol.status='aguardando_conferencia'
              AND NOT sol.integrado AND pro.status='aguardando_conferencia' ORDER BY dep.id;
            """,new {id,hash});
        var item=await result.ReadSingleOrDefaultAsync<ConferenciaPublica>();
        var docs=await result.ReadAsync<AdmissaoDocumento>();
        var dependentes=(await result.ReadAsync<AdmissaoDependente>()).ToList();
        if(item!=null) { item.Documentos=docs; item.Dependentes=dependentes; }
        return item;
    }
    public async Task<AdmissaoImagem?> ImagemPublica(long documentoId,string hash)
    {
        await using var conn=context.CreateConnection();
        return await conn.QuerySingleOrDefaultAsync<AdmissaoImagem>("""
            SELECT arq.imagem,arq.mimetype FROM admissao_arquivo arq
            JOIN admissao_solicitacao sol ON sol.id=arq.solicitacaoid
            JOIN uraprocesso pro ON pro.id=sol.processoid
            WHERE arq.id=@documentoId AND sol.link_token_hash=@hash
              AND sol.link_expira_em>CURRENT_TIMESTAMP AND sol.confirmado_usuario_em IS NULL
              AND NOT sol.integrado AND sol.status='aguardando_conferencia'
              AND pro.status='aguardando_conferencia'
            """,new {documentoId,hash});
    }
}
