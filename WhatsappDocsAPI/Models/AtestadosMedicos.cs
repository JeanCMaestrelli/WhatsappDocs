using System;
using System.Collections.Generic;

namespace WhatsappDocsAPI.Models;

public partial class AtestadosMedicos
{
    public int Id { get; set; }

    public string? Paciente { get; set; }

    public string? Profissional { get; set; }

    public string? Num_Cons_Regional { get; set; }

    public string? Cons_Reg_UF { get; set; }

    public string? Local { get; set; }

    public DateTime? Data_Emissao { get; set; }

    public string? Cid { get; set; }

    public DateOnly? Afastamento_Inicio { get; set; }

    public int? Afastamento_Duracao_Dias { get; set; }

    public DateTime Criado_em { get; set; }

    public string? Celular { get; set; }

    public int Status { get; set; } = 0; //1- Completo 2- Incompleto 3- Ilegível

    public bool Integrado { get; set; } = false;

    public DateTime? Data_Integrado { get; set; }

}
