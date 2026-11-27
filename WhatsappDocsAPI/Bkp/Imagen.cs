using System;
using System.Collections.Generic;

namespace WhatsappDocsAPI.Bkp;

public partial class Imagen
{
    public int Id { get; set; }

    public int Cadastroid { get; set; }

    public string Tipo { get; set; } = null!;

    public DateTime Dataupload { get; set; }

    public byte[] Arquivo { get; set; } = null!;

    public string? Mimetype { get; set; }

    public virtual Cadastro Cadastro { get; set; } = null!;
}

public class ImagemUploadDto
{
    public int CadastroId { get; set; }
    public string Tipo { get; set; } = string.Empty;
    public string Base64 { get; set; } = string.Empty;
}
