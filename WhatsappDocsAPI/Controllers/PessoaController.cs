using WhatsappDocsAPI.Models;
using WhatsappDocsAPI.Repository;
using Microsoft.AspNetCore.Mvc;
using WhatsappDocsAPI.Bkp;

namespace WhatsappDocsAPI.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class PessoaController : ControllerBase
    {
        private readonly PessoaRepository _repository;

        public PessoaController(PessoaRepository repository)
        {
            _repository = repository;
        }

        [HttpGet]
        public async Task<IActionResult> GetAll()
        {
            var response = await _repository.GetAllAsync();
            if (!response.IsOk)
                return BadRequest(response);

            return Ok(response.Data);
        }


        [HttpGet("{id}")]
        public async Task<IActionResult> GetById(int id)
        {
            var response = await _repository.GetByIdAsync(id);
            if (!response.IsOk)
                return BadRequest(response);

            if (response.Data == null || !response.Data.Any())
                return NotFound(new ResponseDto { IsOk = false, Error = "Cadastro não encontrado" });

            return Ok(response);
        }

        [HttpPost]
        public async Task<IActionResult> Create([FromBody] Pessoa pessoa)
        {
            var response = await _repository.InsertAsync(pessoa);
            if (!response.IsOk)
                return BadRequest(response);

            return Ok(response);
        }

        
        [HttpPut]
        public async Task<IActionResult> Update([FromBody] Pessoa pessoa)
        {
            var response = await _repository.UpdateAsync(pessoa);
            if (!response.IsOk)
                return BadRequest(response);

            return Ok(response);
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(int id)
        {
            var response = await _repository.DeleteAsync(id);
            if (!response.IsOk)
                return BadRequest(response);

            return Ok(response);
        }
    }
}