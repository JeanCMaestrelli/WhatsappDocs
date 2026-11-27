using System;
using System.Collections.Generic;

namespace WhatsappDocsAPI.Models;

public class PessoaCelular
{
    public int Id { get; set; }
    public int PessoaId { get; set; }
    public string? Celular { get; set; }
    public Pessoa? Pessoa { get; set; } // navegação
}
