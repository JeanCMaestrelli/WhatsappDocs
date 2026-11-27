using Dapper;
using Microsoft.EntityFrameworkCore;
using OnEstoque.Data;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using WhatsappDocsAPI.Bkp;
using WhatsappDocsAPI.Data;
using WhatsappDocsAPI.Models;
using static Microsoft.EntityFrameworkCore.DbLoggerCategory.Database;

namespace WhatsappDocsAPI.Repositories
{
    public class AtestadosRepository
    {
        private readonly MaesterdbContext _ctx;
        private readonly DapperContext _context;
        public AtestadosRepository(MaesterdbContext ctx, DapperContext context)
        {
            _ctx = ctx;
            _context = context; 
        }

        public async Task AddAsync(AtestadosMedicos atestados)
        {
            atestados.Criado_em = DateTime.Now;
            await _ctx.AtestadosMedicos.AddAsync(atestados);
            await _ctx.SaveChangesAsync();
        }

        public async Task<IEnumerable<AtestadosMedicos>> GetAll()
        {
            return await _ctx.AtestadosMedicos.AsNoTracking().ToListAsync();
        }

        public async Task<ResponseDtoWithData<AtestadosImg>> GetImagensByAtestadoIdAsync(int atestadoId)
        {
            try
            {
                using var conn = _context.CreateConnection();

                const string sql = @"
                SELECT Id, atestadosmedicosid, Tipo, Arquivo, DataUpload
                FROM atestadosimagens
                WHERE atestadosmedicosid = @atestadosmedicosid
                ORDER BY Tipo;";

                var imagens = await conn.QueryAsync<AtestadosImg>(sql, new { atestadosmedicosid = atestadoId });

                return new ResponseDtoWithData<AtestadosImg>
                {
                    IsOk = true,
                    Data = imagens.ToList()
                };
            }
            catch (Exception ex)
            {
                return new ResponseDtoWithData<AtestadosImg>
                {
                    IsOk = false,
                    Error = ex.Message
                };
            }
        }

        public async Task<ResponseDto> CriarRelacionamento(int atestadoId)
        {
            try
            {
                var atestado = await _ctx.AtestadosMedicos.FindAsync(atestadoId);
                if (atestado == null)
                {
                    return new ResponseDto
                    {
                        IsOk = false,
                        Error = "Atestado não encontrado"
                    };
                }

                var pessoawhats = await _ctx.PessoaCelulares.AsNoTracking().FirstOrDefaultAsync(pa => pa.Celular == atestado.Celular);
                if (pessoawhats == null)
                {
                    atestado.Status = 4;
                    return new ResponseDto
                    {
                        IsOk = false,
                        Error = "Pessoa não encontrada"
                    };
                }



                var relacionamento = new PessoaAtestado
                {
                    AtestadoId = atestadoId,
                    PessoaId = pessoawhats.PessoaId
                };

                _ctx.PessoaAtestados.Add(relacionamento);

                await _ctx.SaveChangesAsync();

                return new ResponseDto
                {
                    IsOk = true
                };
            }
            catch (Exception ex)
            {
                return new ResponseDto
                {
                    IsOk = false,
                    Error = ex.Message
                };
            }
        }



        //public async Task<Fornecedores?> GetByIdAsync(int tenantId, int id)
        //{
        //    return await _ctx.Fornecedores.AsNoTracking()
        //        .FirstOrDefaultAsync(p => p.Id == id && p.TenantId == tenantId && !p.Deleted);
        //}

        //public async Task RemoveAsync(Fornecedores fornecedor)
        //{
        //    _ctx.Fornecedores.Update(fornecedor);
        //    await _ctx.SaveChangesAsync();
        //}

        //public async Task UpdateAsync(Fornecedores fornecedor)
        //{
        //    _ctx.Fornecedores.Update(fornecedor);
        //    await _ctx.SaveChangesAsync();
        //}
    }

}
