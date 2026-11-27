using Microsoft.AspNetCore.Mvc;
using WhatsappDocsAPI.Models;
using WhatsappDocsAPI.Repositories;

namespace WhatsappDocsAPI.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class AtestadosController : ControllerBase
    {
        private readonly AtestadosRepository _atestadosRepository;
        public AtestadosController(AtestadosRepository atestadosRepository)
        {
            _atestadosRepository = atestadosRepository;
        }

        // GET: api/<AtestadosController>
        [HttpGet]
        public async Task<IActionResult> Get()
        {
            var response = await _atestadosRepository.GetAll();
            return Ok(response);
        }

        // GET api/imagens/cadastro/10
        [HttpGet("imagens/{atestadoId}")]
        public async Task<IActionResult> GetByCadastro(int atestadoId)
        {
            var response = await _atestadosRepository.GetImagensByAtestadoIdAsync(atestadoId);

            if (!response.IsOk)
                return BadRequest(response);

            return Ok(response.Data);
        }

        [HttpPost("relation/{atestadoId}")]
        public async Task<IActionResult> CriarRelacionamento(int atestadoId)
        {
            var response = await _atestadosRepository.CriarRelacionamento(atestadoId);

            if (!response.IsOk)
                return BadRequest(response);

            return Ok(response);
        }

        //// GET api/<AtestadosController>/5
        //[HttpGet("{id}")]
        //public string Get(int id)
        //{
        //    return "value";
        //}

        //// POST api/<AtestadosController>
        //[HttpPost]
        //public void Post([FromBody] string value)
        //{
        //}

        //// PUT api/<AtestadosController>/5
        //[HttpPut("{id}")]
        //public void Put(int id, [FromBody] string value)
        //{
        //}

        //// DELETE api/<AtestadosController>/5
        //[HttpDelete("{id}")]
        //public void Delete(int id)
        //{
        //}
    }
}
