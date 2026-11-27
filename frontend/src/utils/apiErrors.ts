/** Compatibilidade com respostas técnicas de versões anteriores da API. */
export function friendlyApiError(message: string, fallback = 'Não foi possível concluir a operação. Tente novamente.'): string {
  if (/23505|duplicate key value|unique constraint/i.test(message)) {
    if (/celular/i.test(message)) return /pessoaid.*celular/i.test(message)
      ? 'Este celular já foi informado neste cadastro. Remova o número repetido.'
      : 'Este número de celular já está cadastrado. Informe outro número.'
    if (/cpf/i.test(message)) return 'Este CPF já está cadastrado. Verifique se a pessoa já possui cadastro.'
    if (/matricula/i.test(message)) return 'Esta matrícula já está cadastrada. Verifique a matrícula informada.'
    if (/nome/i.test(message)) return 'Já existe um cadastro com este nome. Verifique os dados informados.'
    return 'Já existe um cadastro com esses dados. Verifique as informações antes de continuar.'
  }
  if (/23503|foreign key constraint/i.test(message)) return 'Verifique os registros vinculados a este cadastro antes de continuar.'
  if (/23502|not-null constraint|null value in column/i.test(message)) return 'Preencha todos os campos obrigatórios antes de continuar.'
  if (/22001|value too long/i.test(message)) return 'Um dos campos ultrapassou o limite de caracteres. Revise os dados informados.'
  if (/22P02|22007|22008|invalid input syntax/i.test(message)) return 'Um dos campos está em um formato inválido. Revise os dados informados.'
  if (/23514|check constraint/i.test(message)) return 'Um dos campos contém um valor não permitido. Revise os dados informados.'
  if (/40001|40P01|deadlock detected/i.test(message)) return 'Outra operação está alterando os dados. Tente novamente em instantes.'
  if (/\b[0-9A-Z]{5}:|Npgsql|Postgres|SqlException|DbUpdateException|exception|constraint|DETAIL:|stack trace|syntax error|connection string|permission denied|error detail/i.test(message)) return fallback
  return message.trim() || fallback
}
