using System.Globalization;
using System.Text.RegularExpressions;
using WhatsappDocsAPI.Models;

namespace WhatsappDocsAPI.Services;

public static class AdmissaoValidation
{
    private static readonly string[] Ufs = "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".Split(' ');
    private static readonly string[] EstadosCivis = ["SOLTEIRO","CASADO","SEPARADO JUDICIALMENTE","DIVORCIADO","VIÚVO","UNIÃO ESTÁVEL","OUTRO"];
    private static readonly string[] Graus = ["SEM INSTRUÇÃO","ENSINO FUNDAMENTAL INCOMPLETO","ENSINO FUNDAMENTAL COMPLETO","ENSINO MÉDIO INCOMPLETO","ENSINO MÉDIO COMPLETO","ENSINO SUPERIOR INCOMPLETO","ENSINO SUPERIOR COMPLETO","PÓS-GRADUAÇÃO","MESTRADO","DOUTORADO","OUTRO"];
    private static readonly string[] Racas = ["BRANCA","PRETA","PARDA","AMARELA","INDÍGENA","PREFIRO NÃO INFORMAR"];
    private static bool DataValida(string? data) => DateOnly.TryParseExact(data,"yyyy-MM-dd",CultureInfo.InvariantCulture,DateTimeStyles.None,out var d)
        && d.Year>=1900 && d<=DateOnly.FromDateTime(DateTime.Today);
    public const string OrientacaoComplementares = "Complete nascimento, estado civil, celular, sexo, filiação, grau de instrução, raça/cor, cidade e UF de nascimento. Informe também se possui dependentes e preencha os dados de cada um.";
    public static bool ComplementaresCompletos(AdmissaoEdicao d) =>
        !new[]{d.DataNascimento,d.EstadoCivil,d.Celular,d.Sexo,d.NomePai,d.NomeMae,d.GrauInstrucao,d.Raca,d.CidadeNascimento,d.UfNascimento}.Any(string.IsNullOrWhiteSpace)
        && d.PossuiDependentes!=null && (d.PossuiDependentes==false || d.Dependentes.Count>0);
    public static string? Validar(AdmissaoEdicao d,bool confirmar)
    {
        string? Texto(string? s) => string.IsNullOrWhiteSpace(s)?null:s.Trim().ToUpper(CultureInfo.GetCultureInfo("pt-BR"));
        d.Nome=Texto(d.Nome);d.Rg=Texto(d.Rg);d.Cnh=Texto(d.Cnh);d.Cpf=Texto(d.Cpf);
        d.TituloEleitor=Texto(d.TituloEleitor);d.ReservistaNumero=Texto(d.ReservistaNumero);d.ReservistaSerie=Texto(d.ReservistaSerie);
        d.TitularComprovante=Texto(d.TitularComprovante);d.Logradouro=Texto(d.Logradouro);
        d.Numero=Texto(d.Numero);d.Complemento=Texto(d.Complemento);d.Bairro=Texto(d.Bairro);
        d.Cidade=Texto(d.Cidade);d.Uf=Texto(d.Uf);d.Cep=Texto(d.Cep);
        d.Sexo=Texto(d.Sexo);d.Nacionalidade=Texto(d.Nacionalidade);d.NomeMae=Texto(d.NomeMae);
        d.DataNascimento=Texto(d.DataNascimento);
        d.NomePai=Texto(d.NomePai);d.EstadoCivil=Texto(d.EstadoCivil);d.GrauInstrucao=Texto(d.GrauInstrucao);
        d.Raca=Texto(d.Raca);d.CidadeNascimento=Texto(d.CidadeNascimento);d.UfNascimento=Texto(d.UfNascimento);
        if(d.EstadoCivil!=null && !EstadosCivis.Contains(d.EstadoCivil)) return "Selecione um estado civil válido.";
        if(d.GrauInstrucao!=null && !Graus.Contains(d.GrauInstrucao)) return "Selecione um grau de instrução válido.";
        if(d.Raca!=null && !Racas.Contains(d.Raca)) return "Selecione a raça/cor ou a opção prefiro não informar.";
        if(d.UfNascimento!=null && !Ufs.Append("EX").Contains(d.UfNascimento)) return "Selecione uma UF de nascimento válida ou exterior.";
        if(d.DataNascimento!=null && !DataValida(d.DataNascimento))
            return "Confira a data de nascimento.";
        if(d.Sexo!=null && !new[]{"MASCULINO","FEMININO","NÃO INFORMADO","NÃO ESPECIFICADO"}.Contains(d.Sexo))
            return "Selecione o sexo conforme a carteira de trabalho.";
        if(!string.IsNullOrWhiteSpace(d.Celular)) {
            d.Celular=CelularNormalizer.Normalize(d.Celular);
            if(d.Celular==null) return "Informe um celular válido com DDD.";
        } else d.Celular=null;
        if(d.Cpf!=null && !CpfValido(d.Cpf)) return "Confira o CPF informado.";
        if(d.Rg!=null && !Regex.IsMatch(d.Rg,@"^[A-Z0-9./-]{3,30}$")) return "Confira o número do RG.";
        if(d.Cnh!=null && !Regex.IsMatch(d.Cnh,@"^\d{5,20}$")) return "Confira o número de registro da CNH.";
        if(d.TituloEleitor!=null && (!Regex.IsMatch(d.TituloEleitor,@"^\d{12}$") || d.TituloEleitor.Distinct().Count()==1)) return "Informe a inscrição eleitoral com doze dígitos, incluindo os zeros iniciais.";
        if(d.ReservistaNumero!=null && !Regex.IsMatch(d.ReservistaNumero,@"^\d{1,30}$")) return "Confira o número do certificado militar.";
        if(d.ReservistaSerie!=null && !Regex.IsMatch(d.ReservistaSerie,@"^[A-Z0-9][A-Z0-9 ./-]{0,19}$")) return "Confira a série do certificado militar.";
        if(d.Cep!=null && !Regex.IsMatch(d.Cep,@"^\d{8}$")) return "Informe o CEP com oito dígitos.";
        if(d.Uf!=null && !"AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".Split(' ').Contains(d.Uf)) return "Selecione uma UF válida.";
        if(confirmar && new[]{d.Nome,d.Cpf,d.Rg,d.Celular,d.Logradouro,d.Numero,d.Bairro,d.Cidade,d.Uf,d.Cep}.Any(string.IsNullOrWhiteSpace))
            return "Preencha nome, CPF, RG, celular e endereço completo antes de confirmar.";
        d.Dependentes ??= [];
        if(d.Dependentes.Count>50) return "Informe no máximo 50 dependentes por solicitação.";
        if(d.PossuiDependentes!=true && d.Dependentes.Count>0) return "Marque que possui dependentes ou remova os dependentes informados.";
        var cpfs=new HashSet<string>();
        for(var i=0;i<d.Dependentes.Count;i++) {
            var dep=d.Dependentes[i];
            if(dep==null) return $"Confira os dados do dependente {i+1}.";
            dep.Nome=Texto(dep.Nome);dep.Cpf=Texto(dep.Cpf);dep.DataNascimento=Texto(dep.DataNascimento);
            if(dep.Nome==null || dep.Cpf==null || dep.DataNascimento==null) return $"Preencha nome, CPF e nascimento do dependente {i+1}.";
            if(!CpfValido(dep.Cpf)) return $"Confira o CPF do dependente {i+1}.";
            if(!DataValida(dep.DataNascimento)) return $"Confira a data de nascimento do dependente {i+1}.";
            if(dep.Cpf==d.Cpf) return "O CPF do dependente deve ser diferente do CPF do titular.";
            if(!cpfs.Add(dep.Cpf)) return "Há dependentes com o mesmo CPF. Confira a lista.";
        }
        return null;
    }
    private static bool CpfValido(string cpf)
    {
        if(!Regex.IsMatch(cpf,@"^\d{11}$") || cpf.Distinct().Count()==1) return false;
        for(var tamanho=9;tamanho<=10;tamanho++) {
            var soma=0;for(var i=0;i<tamanho;i++) soma+=(cpf[i]-'0')*(tamanho+1-i);
            var digito=soma*10%11;if((digito==10?0:digito)!=cpf[tamanho]-'0') return false;
        }
        return true;
    }
}
