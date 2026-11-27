using Dapper;
using Microsoft.AspNetCore.Mvc.Formatters;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using System.Data;
using WhatsappDocsAPI.Bkp;
using WhatsappDocsAPI.Data;
using WhatsappDocsAPI.Models;
using WhatsappDocsAPI.Services;

namespace WhatsappDocsAPI.Repository
{
    public class PessoaRepository
    {
        private readonly string? _connectionString;
        private readonly MaesterdbContext _ctx;
        private readonly ILogger<PessoaRepository> _logger;

        public PessoaRepository(IConfiguration config, MaesterdbContext ctx, ILogger<PessoaRepository> logger)
        {
            _connectionString = config.GetConnectionString("DefaultConnection");
            _ctx = ctx;
            _logger = logger;
        }

        private IDbConnection Connection => new NpgsqlConnection(_connectionString);

        public async Task<ResponseDtoWithData<PessoaDto>> GetAllAsync()
        {
            try
            {
                var pessoas = await _ctx.Pessoas.AsNoTracking()
                    .Include(p => p.PessoaCelulares)
                    .Select(p => new PessoaDto
                    {
                        Id = p.Id,
                        Nome = p.Nome,
                        Cpf = p.Cpf,
                        Matricula = p.Matricula,
                        Ativo = p.Ativo,
                        Datacreated = p.Datacreated,
                        Celulares = p.PessoaCelulares.Select(c => c.Celular).ToList()
                    })
                    .ToListAsync();

                return new ResponseDtoWithData<PessoaDto>
                {
                    IsOk = true,
                    Data = pessoas
                };
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Falha ao listar pessoas");
                return new ResponseDtoWithData<PessoaDto>
                {
                    IsOk = false,
                    Error = DatabaseErrorMessages.Translate(ex, "Não foi possível carregar as pessoas. Tente novamente.")
                };
            }
        }

        public async Task<ResponseDtoWithData<Pessoa>> GetByIdAsync(int id)
        {
            var response = new ResponseDtoWithData<Pessoa>();

            try
            {
                using var conn = Connection;

                var sql = @"SELECT * FROM Pessoa WHERE Id=@Id;
                    SELECT * FROM PessoaCelulares WHERE IdPessoa=@Id;";

                using var multi = await conn.QueryMultipleAsync(sql, new { Id = id });

                var pessoa = await multi.ReadFirstOrDefaultAsync<Pessoa>();

                if (pessoa == null)
                {
                    response.IsOk = false;
                    response.Error = "Pessoa não encontrada";
                    response.Data = null;
                    return response;
                }

                pessoa.PessoaCelulares = (await multi.ReadAsync<PessoaCelular>()).ToList();

                conn.Close();

                response.IsOk = true;
                response.Data = new List<Pessoa> { pessoa };
                return response;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Falha ao consultar pessoa {PessoaId}", id);
                response.IsOk = false;
                response.Error = DatabaseErrorMessages.Translate(ex, "Não foi possível consultar esta pessoa. Tente novamente.");
                response.Data = null;
                return response;
            }
        }

        public async Task<ResponseDto<int>> InsertAsync(Pessoa pessoa)
        {
            var validationError = CelularNormalizer.Normalize(pessoa);
            if (validationError != null) return new ResponseDto<int> { IsOk = false, Error = validationError };
            try
            {
                await _ctx.Pessoas.AddAsync(pessoa);
                await _ctx.SaveChangesAsync();

                return new ResponseDto<int>
                {
                    IsOk = true,
                    data = pessoa.Id 
                };
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Falha ao cadastrar pessoa");
                return new ResponseDto<int>
                {
                    IsOk = false,
                    Error = DatabaseErrorMessages.Translate(ex, "Não foi possível cadastrar a pessoa. Tente novamente.")
                };
            }
        }

        public async Task<ResponseDto> UpdateAsync(Pessoa pessoa)
        {
            var validationError = CelularNormalizer.Normalize(pessoa);
            if (validationError != null) return new ResponseDto { IsOk = false, Error = validationError };
            using var conn = Connection;
            conn.Open(); //sem isso, BeginTransaction trava dapper nao sabe abrir
            using var tran = conn.BeginTransaction();
            
            try
            {

                // Atualiza cadastro
                string sqlCadastro = @"
                UPDATE pessoa
                SET 
                    Nome = @Nome,
                    Cpf = @Cpf,
                    Matricula = @Matricula,
                    Ativo = @Ativo,
                    Dataupdated = @Dataupdated
                WHERE Id = @Id";

                await conn.ExecuteAsync(sqlCadastro, pessoa, tran);


                // Remove celulares antigos
                await conn.ExecuteAsync("DELETE FROM PessoaCelulares WHERE PessoaId=@Id",new { Id = pessoa.Id },tran);

                // Insere celulares novos
                string sqlDep = @"INSERT INTO PessoaCelulares 
                         (PessoaId, Celular)
                         VALUES 
                         (@PessoaId, @Celular)";

                foreach (var pes in pessoa.PessoaCelulares)
                {
                    pes.PessoaId = pessoa.Id;
                    await conn.ExecuteAsync(sqlDep, pes, tran);
                }

                tran.Commit();
                return new ResponseDto { IsOk = true };
            }
            catch (Exception ex)
            {
                tran.Rollback();
                _logger.LogError(ex, "Falha ao atualizar pessoa {PessoaId}", pessoa.Id);
                return new ResponseDto { IsOk = false, Error = DatabaseErrorMessages.Translate(ex, "Não foi possível atualizar a pessoa. Tente novamente.") };
            }
            finally
            {
                conn.Close();
            }

        }

        public async Task<ResponseDto> DeleteAsync(int id)
        {
            try
            {
                var pessoa = await _ctx.Pessoas
                    .Include(p => p.PessoaCelulares)
                    .Include(p => p.PessoaAtestados)
                    .SingleOrDefaultAsync(p => p.Id == id);
                if (pessoa == null)
                    return new ResponseDto { IsOk = false, Error = "Pessoa não encontrada." };

                _ctx.Pessoas.Remove(pessoa);
                await _ctx.SaveChangesAsync();

                return new ResponseDto { IsOk = true };
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Falha ao excluir pessoa {PessoaId}", id);
                return new ResponseDto
                {
                    IsOk = false,
                    Error = DatabaseErrorMessages.Translate(ex, "Não foi possível excluir a pessoa. Tente novamente.")
                };
            }
        }
    }
}
