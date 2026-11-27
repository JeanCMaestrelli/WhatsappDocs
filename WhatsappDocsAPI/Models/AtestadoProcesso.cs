namespace WhatsappDocsAPI.Models
{
    public class AtestadoProcesso
    {
        public int Id { get; set; }
        public string? Celular { get; set; } 
        public string? Status { get; set; } = "pendente";
        public int? PessoaId { get; set; } // FK para tabela Pessoa
        public DateTime? DataRecebimento { get; set; }
    }

}
