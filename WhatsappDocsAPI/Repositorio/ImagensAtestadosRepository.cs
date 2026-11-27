using Dapper;
using WhatsappDocsAPI.Models;
using Npgsql;
using System.Data;
using WhatsappDocsAPI.Bkp;

namespace WhatsappDocsAPI.Repository
{
    public class ImagensAtestadosRepository
    {
        private readonly string _connectionString;

        public ImagensAtestadosRepository(IConfiguration config)
        {
            _connectionString = config.GetConnectionString("DefaultConnection")
                ?? throw new ArgumentNullException(nameof(config), "Connection string não encontrada.");
        }

        private IDbConnection Connection => new NpgsqlConnection(_connectionString);

        public async Task<ResponseDtoWithData<Imagen>> GetImagensByCadastroIdAsync(int cadastroId)
        {
            try
            {
                using var conn = Connection;
                conn.Open();

                const string sql = @"
                SELECT Id, CadastroId, Tipo, Arquivo, DataUpload
                FROM Imagens
                WHERE CadastroId = @CadastroId
                ORDER BY Tipo;";

                var imagens = await conn.QueryAsync<Imagen>(sql, new { CadastroId = cadastroId });

                return new ResponseDtoWithData<Imagen>
                {
                    IsOk = true,
                    Data = imagens.ToList()
                };
            }
            catch (Exception ex)
            {
                return new ResponseDtoWithData<Imagen>
                {
                    IsOk = false,
                    Error = ex.Message
                };
            }
        }

        public async Task<ResponseDto> InsertImagemAsync(int cadastroId, string tipo, byte[] arquivo)
        {
            try
            {
                using var conn = Connection;
                conn.Open();

                const string sql = @"
            INSERT INTO Imagens (CadastroId, Tipo, Arquivo)
            VALUES (@CadastroId, @Tipo, @Arquivo);
        ";

                await conn.ExecuteAsync(sql, new
                {
                    CadastroId = cadastroId,
                    Tipo = tipo,
                    Arquivo = arquivo
                });

                return new ResponseDto { IsOk = true };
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

        public async Task<ResponseDto> DeleteImagemAsync(int id)
        {
            try
            {
                using var conn = Connection;
                conn.Open();

                const string sql = "DELETE FROM Imagens WHERE Id = @Id";

                await conn.ExecuteAsync(sql, new { Id = id });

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
    }
}