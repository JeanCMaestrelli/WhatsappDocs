using System.ComponentModel.DataAnnotations;

namespace WhatsappDocsAPI.Models;

public class AdmissaoDados
{
    [MaxLength(200)] public string? Nome { get; set; }
    [MaxLength(11)] public string? Cpf { get; set; }
    [MaxLength(30)] public string? Rg { get; set; }
    [MaxLength(20)] public string? Cnh { get; set; }
    [MaxLength(12)] public string? TituloEleitor { get; set; }
    [MaxLength(30)] public string? ReservistaNumero { get; set; }
    [MaxLength(20)] public string? ReservistaSerie { get; set; }
    [MaxLength(20)] public string? Celular { get; set; }
    [MaxLength(10)] public string? DataNascimento { get; set; }
    [MaxLength(30)] public string? Sexo { get; set; }
    [MaxLength(100)] public string? Nacionalidade { get; set; }
    [MaxLength(200)] public string? NomeMae { get; set; }
    [MaxLength(200)] public string? NomePai { get; set; }
    [MaxLength(40)] public string? EstadoCivil { get; set; }
    [MaxLength(80)] public string? GrauInstrucao { get; set; }
    [MaxLength(30)] public string? Raca { get; set; }
    [MaxLength(200)] public string? CidadeNascimento { get; set; }
    [MaxLength(2)] public string? UfNascimento { get; set; }
    public bool? PossuiDependentes { get; set; }
    [MaxLength(50)] public List<AdmissaoDependente> Dependentes { get; set; } = [];
    [MaxLength(200)] public string? TitularComprovante { get; set; }
    [MaxLength(200)] public string? Logradouro { get; set; }
    [MaxLength(200)] public string? Numero { get; set; }
    [MaxLength(200)] public string? Complemento { get; set; }
    [MaxLength(200)] public string? Bairro { get; set; }
    [MaxLength(200)] public string? Cidade { get; set; }
    [MaxLength(2)] public string? Uf { get; set; }
    [MaxLength(8)] public string? Cep { get; set; }
}

public class AdmissaoDependente
{
    [MaxLength(200)] public string? Nome { get; set; }
    [MaxLength(11)] public string? Cpf { get; set; }
    [MaxLength(10)] public string? DataNascimento { get; set; }
}

public class AdmissaoEdicao : AdmissaoDados
{
    [Required, MaxLength(100)] public string Versao { get; set; } = "";
}

public class Admissao : AdmissaoDados
{
    public long Id { get; set; }
    public long ProcessoId { get; set; }
    public string? PessoaNome { get; set; }
    public string Status { get; set; } = "";
    public string ProcessoStatus { get; set; } = "";
    public bool Integrado { get; set; }
    public DateTime? DataIntegrado { get; set; }
    public DateTime CriadoEm { get; set; }
    public DateTime AtualizadoEm { get; set; }
    public DateTime? ConferidoEm { get; set; }
    public DateTime? ConfirmadoUsuarioEm { get; set; }
    public string Versao { get; set; } = "";
    public IEnumerable<AdmissaoDocumento> Documentos { get; set; } = [];
}

public class AdmissaoDocumento
{
    public long Id { get; set; }
    public string Mimetype { get; set; } = "";
    public string[] Tipos { get; set; } = [];
    public DateTime CriadoEm { get; set; }
}

public class AdmissaoImagem
{
    public byte[] Imagem { get; set; } = [];
    public string Mimetype { get; set; } = "";
}

public class ConferenciaPublica : AdmissaoDados
{
    public string Versao { get; set; } = "";
    public DateTime ExpiraEm { get; set; }
    public IEnumerable<AdmissaoDocumento> Documentos { get; set; } = [];
}

public class AdmissaoLink
{
    public long Id { get; set; }
    public string? Hash { get; set; }
    public DateTime? ExpiraEm { get; set; }
    public DateTime? ConfirmadoUsuarioEm { get; set; }
}
