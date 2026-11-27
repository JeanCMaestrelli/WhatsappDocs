using System;
using System.Collections.Generic;

namespace WhatsappDocsAPI.Models;

public class PessoaAtestado
{
    public int Id { get; set; }
    public int PessoaId { get; set; }
    public int AtestadoId { get; set; }
    public Pessoa? Pessoa { get; set; } // navegação
}
