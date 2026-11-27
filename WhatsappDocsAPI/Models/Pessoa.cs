using System;
using System.Collections.Generic;

namespace WhatsappDocsAPI.Models;

public class Pessoa
{
    public int Id { get; set; }
    public string? Nome { get; set; }
    public string? Cpf { get; set; }
    public string? Matricula { get; set; }
    public Boolean? Ativo { get; set; }
    public DateTime? Datacreated { get; set; } = DateTime.Now;
    public DateTime? Dataupdated { get; set; }
    public List<PessoaCelular> PessoaCelulares { get; set; } = new();
    public List<PessoaAtestado> PessoaAtestados { get; set; } = new();

}

public class PessoaDto
{
    public int Id { get; set; }
    public string? Nome { get; set; }
    public string? Cpf { get; set; }
    public string? Matricula { get; set; }
    public Boolean? Ativo { get; set; }
    public DateTime? Datacreated { get; set; }
    public List<string> Celulares { get; set; } = new();
}

