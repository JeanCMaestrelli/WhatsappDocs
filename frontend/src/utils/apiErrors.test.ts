import { describe, expect, it } from 'vitest'
import { friendlyApiError } from './apiErrors'

describe('mensagens amigáveis da API', () => {
  it.each([
    ['23505: duplicate key value violates unique constraint "ix_pessoacelulares_celular" DETAIL: Detail redacted', 'Este número de celular já está cadastrado. Informe outro número.'],
    ['23505: unique constraint "ix_pessoacelulares_pessoaid_celular"', 'Este celular já foi informado neste cadastro. Remova o número repetido.'],
    ['23505: unique constraint "ix_pessoa_cpf"', 'Este CPF já está cadastrado. Verifique se a pessoa já possui cadastro.'],
    ['23505: unique constraint "ix_pessoa_matricula"', 'Esta matrícula já está cadastrada. Verifique a matrícula informada.'],
    ['23505: unique constraint "ix_pessoa_nome"', 'Já existe um cadastro com este nome. Verifique os dados informados.'],
    ['23503: foreign key constraint', 'Verifique os registros vinculados a este cadastro antes de continuar.'],
    ['23502: null value in column', 'Preencha todos os campos obrigatórios antes de continuar.'],
    ['22001: value too long', 'Um dos campos ultrapassou o limite de caracteres. Revise os dados informados.'],
    ['22P02: invalid input syntax', 'Um dos campos está em um formato inválido. Revise os dados informados.'],
    ['40P01: deadlock detected', 'Outra operação está alterando os dados. Tente novamente em instantes.'],
  ])('traduz %s', (message, expected) => { expect(friendlyApiError(message)).toBe(expected) })
  it('oculta detalhes técnicos desconhecidos e preserva mensagens amigáveis', () => {
    expect(friendlyApiError('42P01: relation "tabela_interna" does not exist')).toBe('Não foi possível concluir a operação. Tente novamente.')
    expect(friendlyApiError('CPF já cadastrado.')).toBe('CPF já cadastrado.')
  })
})
