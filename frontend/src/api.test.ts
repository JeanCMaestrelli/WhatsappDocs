import { afterEach, describe, expect, it, vi } from 'vitest'
import { listarAtestados } from './api'

afterEach(() => vi.unstubAllGlobals())
describe('novos campos da API de atestados', () => {
  it.each([
    { Profissional: 'Profissional exemplo', NumConsRegional: '1234', ConsRegUF: 'PR', Local: 'Clínica exemplo' },
    { profissional: 'Profissional exemplo', numConsRegional: '1234', consRegUF: 'PR', local: 'Clínica exemplo' },
    { profissional: 'Profissional exemplo', num_Cons_Regional: '1234', cons_Reg_UF: 'PR', local: 'Clínica exemplo' },
  ])('normaliza os campos recebidos sem alterar os demais dados', async fields => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => [{ id: 1, paciente: 'Paciente exemplo', ...fields }] }))
    const [atestado] = await listarAtestados()
    expect(atestado).toMatchObject({ id: 1, paciente: 'Paciente exemplo', Profissional: 'Profissional exemplo', NumConsRegional: '1234', ConsRegUF: 'PR', Local: 'Clínica exemplo' })
  })
  it('mapeia as datas e a duração com sublinhados preservando nulos e zero', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => [
      { id: 1, data_Emissao: '2026-10-05T00:00:00', afastamento_Inicio: '2026-09-30', afastamento_Duracao_Dias: 15, criado_em: '2026-10-07T10:51:09.349' },
      { id: 2, data_Emissao: null, afastamento_Inicio: null, afastamento_Duracao_Dias: 0, criado_em: null },
    ] }))
    const [primeiro, segundo] = await listarAtestados()
    expect(primeiro).toMatchObject({ dataEmissao: '2026-10-05T00:00:00', afastamentoInicio: '2026-09-30', afastamentoDuracaoDias: 15, criadoem: '2026-10-07T10:51:09.349' })
    expect(segundo).toMatchObject({ dataEmissao: null, afastamentoInicio: null, afastamentoDuracaoDias: 0, criadoem: null })
  })
})
