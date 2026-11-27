using Npgsql;

namespace WhatsappDocsAPI.Services;

public static class DatabaseErrorMessages
{
    public static string Translate(Exception exception, string fallback = "Não foi possível concluir a operação. Tente novamente.")
    {
        for (Exception? current = exception; current != null; current = current.InnerException)
        {
            if (current is not PostgresException databaseError) continue;
            var constraint = databaseError.ConstraintName?.ToLowerInvariant() ?? "";
            return databaseError.SqlState switch
            {
                "23505" => DuplicateMessage(constraint),
                "23503" => "Verifique os registros vinculados a este cadastro antes de continuar.",
                "23502" => "Preencha todos os campos obrigatórios antes de continuar.",
                "23514" => "Um dos campos contém um valor não permitido. Revise os dados informados.",
                "22001" => "Um dos campos ultrapassou o limite de caracteres. Revise os dados informados.",
                "22P02" or "22007" or "22008" => "Um dos campos está em um formato inválido. Revise os dados informados.",
                "40001" or "40P01" => "Outra operação está alterando os dados. Tente novamente em instantes.",
                _ => fallback
            };
        }
        return fallback;
    }

    private static string DuplicateMessage(string constraint)
    {
        if (constraint.Contains("celular"))
            return constraint.Contains("pessoaid")
                ? "Este celular já foi informado neste cadastro. Remova o número repetido."
                : "Este número de celular já está cadastrado. Informe outro número.";
        if (constraint.Contains("cpf")) return "Este CPF já está cadastrado. Verifique se a pessoa já possui cadastro.";
        if (constraint.Contains("matricula")) return "Esta matrícula já está cadastrada. Verifique a matrícula informada.";
        if (constraint.Contains("nome")) return "Já existe um cadastro com este nome. Verifique os dados informados.";
        return "Já existe um cadastro com esses dados. Verifique as informações antes de continuar.";
    }
}
