using WhatsappDocsAPI.Models;
using WhatsappDocsAPI.Repository;
using Microsoft.AspNetCore.Mvc;
using WhatsappDocsAPI.Bkp;

namespace MaesterAPI.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class ImagensController : ControllerBase
    {
        private readonly ImagensAtestadosRepository _repo;

        public ImagensController(ImagensAtestadosRepository repo)
        {
            _repo = repo;
        }

        // GET api/imagens/cadastro/10
        [HttpGet("cadastro/{cadastroId}")]
        public async Task<IActionResult> GetByCadastro(int cadastroId)
        {
            var result = await _repo.GetImagensByCadastroIdAsync(cadastroId);

            if (!result.IsOk)
                return BadRequest(result);

            return Ok(result);
        }

        // POST api/imagens
        [HttpPost]
        public async Task<IActionResult> UploadImagem([FromBody] ImagemUploadDto dto)
        {
            if (string.IsNullOrWhiteSpace(dto.Base64))
            {
                return BadRequest(new ResponseDto
                {
                    IsOk = false,
                    Error = "Base64 da imagem não informado."
                });
            }

            try
            {
                // Remove prefixo "data:image/jpeg;base64,"
                var base64 = dto.Base64.Contains(",")
                    ? dto.Base64.Split(',')[1]
                    : dto.Base64;

                var bytes = Convert.FromBase64String(base64);

                var result = await _repo.InsertImagemAsync(dto.CadastroId, dto.Tipo, bytes);

                if (!result.IsOk)
                    return BadRequest(result);

                return Ok(result);
            }
            catch (Exception ex)
            {
                return BadRequest(new ResponseDto
                {
                    IsOk = false,
                    Error = ex.Message
                });
            }
        }

        // DELETE api/imagens/5
        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(int id)
        {
            var result = await _repo.DeleteImagemAsync(id);

            if (!result.IsOk)
                return BadRequest(result);

            return Ok(result);
        }
    }
}