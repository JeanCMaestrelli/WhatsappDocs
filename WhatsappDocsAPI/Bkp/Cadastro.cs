using System;
using System.Collections.Generic;

namespace WhatsappDocsAPI.Bkp;

public partial class Cadastro
{
    public int Id { get; set; }

    public string Nome { get; set; } = null!;

    public string Email { get; set; } = null!;

    public string Celular { get; set; } = null!;

    public string? Rg { get; set; }

    public string? Cpf { get; set; }

    public string? Complemento { get; set; }

    public DateTime? Datanascimento { get; set; }

    public DateTime? Datacadastro { get; set; }

    public DateTime? Dataresposta { get; set; }

    public bool Respondido { get; set; }

    public bool ColetaDados { get; set; }

    public DateTime? DataInicioColeta { get; set; }

    public string? Cep { get; set; }

    public string? Rua { get; set; }

    public string? Numero { get; set; }

    public string? Bairro { get; set; }

    public string? Cidade { get; set; }

    public string? Estado { get; set; }

    public string? Sobrenome { get; set; }

    public bool? Docsvalidados { get; set; }

    public bool? Dependentes { get; set; }

    public bool? Textuais { get; set; }

    public virtual ICollection<Dependente> DependentesNavigation { get; set; } = new List<Dependente>();

    public virtual ICollection<Imagen> Imagens { get; set; } = new List<Imagen>();
}
