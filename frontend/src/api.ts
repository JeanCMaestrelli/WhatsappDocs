import type { Atestado, AtestadoApi, AtestadoImagem, Pessoa, PessoaCadastro, PessoaEdicao } from './types'
import { friendlyApiError } from './utils/apiErrors'
import { apiBaseUrl as base } from './services/apiConfig'
async function salvarPessoa(pessoa: PessoaCadastro | PessoaEdicao, method: 'POST' | 'PUT'): Promise<void> {
  const response = await fetch(`${base}/api/Pessoa`, {
    method, headers: { Accept: 'application/json', 'Content-Type': 'application/json' }, body: JSON.stringify(pessoa),
  }).catch(() => {
    throw new Error(`Não foi possível conectar à API em ${base}. Verifique se o backend está em execução e tente novamente.`)
  })
  const result = await response.json().catch(() => null) as { isOk?: boolean; error?: string; title?: string; errors?: Record<string, string[]> } | null
  if (!response.ok || result?.isOk === false) {
    const validation = result?.errors ? Object.values(result.errors).flat().join(' ') : ''
    const fallback = `Não foi possível ${method === 'PUT' ? 'atualizar' : 'cadastrar'} a pessoa. Tente novamente.`
    throw new Error(friendlyApiError(result?.error || validation || result?.title || fallback, fallback))
  }
}
export function cadastrarPessoa(pessoa: PessoaCadastro): Promise<void> { return salvarPessoa(pessoa, 'POST') }
export function atualizarPessoa(pessoa: PessoaEdicao): Promise<void> { return salvarPessoa(pessoa, 'PUT') }
export async function excluirPessoa(id: number): Promise<void> {
  const response = await fetch(`${base}/api/Pessoa/${id}`, { method: 'DELETE', headers: { Accept: 'application/json' } }).catch(() => {
    throw new Error(`Não foi possível conectar à API em ${base}. Verifique se o backend está em execução e tente novamente.`)
  })
  const result = await response.json().catch(() => null) as { isOk?: boolean; error?: string; title?: string } | null
  if (!response.ok || result?.isOk === false) throw new Error(friendlyApiError(result?.error || result?.title || 'Não foi possível excluir a pessoa. Tente novamente.'))
}
export async function listarPessoas(signal?: AbortSignal): Promise<Pessoa[]> {
  const response = await fetch(`${base}/api/Pessoa`, { headers: { Accept: 'application/json' }, signal })
  if (!response.ok) throw new Error(`Não foi possível consultar as pessoas (HTTP ${response.status}).`)
  const data: unknown = await response.json()
  if (!Array.isArray(data)) throw new Error('A resposta de pessoas não está no formato esperado.')
  return data as Pessoa[]
}
export async function listarAtestados(signal?: AbortSignal): Promise<Atestado[]> {
  const response = await fetch(`${base}/api/Atestados`, { headers: { Accept: 'application/json' }, signal, cache: 'no-store' })
  if (!response.ok) throw new Error(`Falha ao consultar a API (HTTP ${response.status}).`)
  const data: unknown = await response.json()
  if (!Array.isArray(data)) throw new Error('A resposta da API não está no formato esperado.')
  // Normaliza os nomes reais do JSON e mantém compatibilidade com o DTO anterior.
  return data.map(raw => {
    const item = raw as Atestado & AtestadoApi & { numConsRegional?: string | null; consRegUF?: string | null }
    return {
      ...item,
      Profissional: item.Profissional ?? item.profissional,
      NumConsRegional: item.NumConsRegional ?? item.numConsRegional ?? item.num_Cons_Regional,
      ConsRegUF: item.ConsRegUF ?? item.consRegUF ?? item.cons_Reg_UF,
      Local: item.Local ?? item.local,
      dataEmissao: item.dataEmissao ?? item.data_Emissao,
      afastamentoInicio: item.afastamentoInicio ?? item.afastamento_Inicio,
      afastamentoDuracaoDias: item.afastamentoDuracaoDias ?? item.afastamento_Duracao_Dias,
      criadoem: item.criadoem ?? item.criado_em,
    }
  })
}
export async function consultarImagens(atestadoId: number, signal?: AbortSignal): Promise<AtestadoImagem[]> {
  const response = await fetch(`${base}/api/Atestados/imagens/${atestadoId}`, {
    headers: { Accept: 'application/json' }, signal,
  })
  if (!response.ok) throw new Error(`Não foi possível consultar as imagens (HTTP ${response.status}).`)
  const data: unknown = await response.json()
  if (!Array.isArray(data)) throw new Error('A resposta de imagens não está no formato esperado.')
  return data as AtestadoImagem[]
}
