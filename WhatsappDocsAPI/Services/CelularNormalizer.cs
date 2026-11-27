using System.Text.RegularExpressions;
using WhatsappDocsAPI.Models;

namespace WhatsappDocsAPI.Services;

public static class CelularNormalizer
{
    public static string? Normalize(string? value)
    {
        if (string.IsNullOrWhiteSpace(value) || !Regex.IsMatch(value, @"^[+\d\s().-]+$")) return null;
        var digits = Regex.Replace(value, @"\D", "");
        if (digits.StartsWith("55") && (digits.Length == 12 || digits.Length == 13)) digits = digits[2..];
        if (digits.Length == 10) digits = digits[..2] + "9" + digits[2..];
        return Regex.IsMatch(digits, @"^[1-9]{2}9\d{8}$") ? "55" + digits : null;
    }

    public static string? Normalize(Pessoa pessoa)
    {
        if (pessoa.PessoaCelulares == null || pessoa.PessoaCelulares.Count == 0)
            return "Informe ao menos um número de celular com DDD.";
        var numbers = pessoa.PessoaCelulares.Select(phone => Normalize(phone.Celular)).ToList();
        if (numbers.Any(phone => phone == null))
            return "Informe um celular válido com DDD e nono dígito. Exemplo: (41) 99798-8434.";
        if (numbers.Distinct().Count() != numbers.Count)
            return "Há celulares repetidos. Remova os números duplicados.";
        for (var index = 0; index < numbers.Count; index++) pessoa.PessoaCelulares[index].Celular = numbers[index];
        return null;
    }
}
