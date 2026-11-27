using System;
using System.Collections.Generic;

namespace WhatsappDocsAPI.Bkp;

public partial class Dependente
{
    public int Id { get; set; }

    public int Cadastroid { get; set; }

    public string Nome { get; set; } = null!;

    public string? Cpf { get; set; }

    public DateTime? Datanascimento { get; set; }

    public string? Sexo { get; set; }

    public string? Estadocivil { get; set; }

    public string? Grauparentesco { get; set; }

    public virtual Cadastro Cadastro { get; set; } = null!;
}
