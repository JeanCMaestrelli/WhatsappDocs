using System;
using System.Collections.Generic;

namespace WhatsappDocsAPI.Models;

public class AtestadosImg
{
    public int Id { get; set; }

    public int AtestadosMedicosId { get; set; }

    public string Tipo { get; set; } = null!;

    public DateTime Dataupload { get; set; }

    public byte[] Arquivo { get; set; } = null!;

    public string? Mimetype { get; set; }

}

public class AtestadosImgUploadDto
{
    public int CadastroId { get; set; }
    public string Tipo { get; set; } = string.Empty;
    public string Base64 { get; set; } = string.Empty;
}
