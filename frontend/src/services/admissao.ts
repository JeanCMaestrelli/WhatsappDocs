import { apiBaseUrl } from './apiConfig'
import { friendlyApiError } from '../utils/apiErrors'

export interface AdmissaoDados {
  nome: string; cpf: string; rg: string; cnh: string; tituloEleitor: string; reservistaNumero: string; reservistaSerie: string; celular: string
  dataNascimento: string; sexo: string; nacionalidade: string; nomeMae: string
  nomePai: string; estadoCivil: string; grauInstrucao: string; raca: string
  cidadeNascimento: string; ufNascimento: string
  titularComprovante: string; logradouro: string; numero: string; complemento: string
  bairro: string; cidade: string; uf: string; cep: string
}
export interface AdmissaoDependente { nome: string; cpf: string; dataNascimento: string }
export interface DadosDependentes { possuiDependentes: boolean | null; dependentes: AdmissaoDependente[] }
export interface AdmissaoDocumento { id: number; mimetype: string; tipos: string[]; criadoEm: string }
export interface Admissao extends AdmissaoDados, DadosDependentes {
  id: number; processoId: number; pessoaNome: string; status: string; processoStatus: string
  integrado: boolean; dataIntegrado: string | null; criadoEm: string; atualizadoEm: string
  conferidoEm: string | null; confirmadoUsuarioEm?: string | null; versao: string; documentos: AdmissaoDocumento[]
}
async function request<T>(path: string, init?: RequestInit): Promise<T> {
  try {
    const response = await fetch(`${apiBaseUrl}/api/Admissao${path}`, {
      ...init, cache: 'no-store', headers: { Accept: 'application/json', ...init?.headers },
    })
    const data = await response.json().catch(() => null)
    if (!response.ok) throw new Error(friendlyApiError(data?.error || 'Não foi possível concluir a solicitação. Tente novamente.'))
    return data as T
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    if (error instanceof TypeError) throw new Error('Não foi possível conectar ao servidor. Tente novamente em instantes.')
    throw error
  }
}
export const listarAdmissoes = (signal?: AbortSignal) => request<Admissao[]>('', { signal })
export const consultarAdmissao = (id: number, signal?: AbortSignal) => request<Admissao>(`/${id}`, { signal })
export const salvarAdmissao = (id: number, dados: AdmissaoDados & DadosDependentes & { versao: string }, confirmar: boolean) =>
  request<{ isOk: boolean }>(`/${id}${confirmar ? '/conferir' : ''}`, {
    method: confirmar ? 'POST' : 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(dados),
  })
export async function imagemAdmissao(id: number, documento: number, signal: AbortSignal): Promise<Blob> {
  const response = await fetch(`${apiBaseUrl}/api/Admissao/${id}/documentos/${documento}`, { signal, cache: 'no-store' })
  if (!response.ok) throw new Error('Não foi possível carregar a imagem. Tente novamente.')
  return response.blob()
}
export function situacaoAdmissao(item: Admissao) {
  if (item.status === 'conferido') return 'Conferido'
  if (item.processoStatus === 'cancelado') return 'Cancelado'
  if (item.confirmadoUsuarioEm) return 'Confirmado pelo candidato'
  if (item.status === 'aguardando_conferencia') return 'Aguardando conferência'
  return 'Recebendo documentos'
}
export const nomesDocumentos: Record<string, string> = { cpf: 'CPF', rg: 'RG', cnh: 'CNH', comprovante_residencia: 'Comprovante de residência', ctps_digital: 'Carteira de Trabalho Digital', titulo_eleitor: 'Título de eleitor', reservista: 'Reservista / Dispensa de incorporação' }

export const gerarLinkConferencia = (id: number) => request<{ url: string; expiraEm: string }>(`/${id}/link`, { method: 'POST' })
export interface ConferenciaPublica extends AdmissaoDados, DadosDependentes { versao: string; expiraEm: string; documentos: AdmissaoDocumento[] }
async function publico<T>(token: string, path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${apiBaseUrl}/api/Conferencia${path}`, {
    ...init, cache: 'no-store', referrerPolicy: 'no-referrer',
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}`, ...init?.headers },
  }).catch(() => { throw new Error('Não foi possível conectar. Confira sua conexão e tente novamente.') })
  const data = await response.json().catch(() => null)
  if (!response.ok) throw new Error(friendlyApiError(data?.error || (response.status === 429 ? 'Muitas consultas em pouco tempo. Aguarde um minuto e tente novamente.' : 'Não foi possível abrir a conferência. Tente novamente.')))
  return data as T
}
export async function consultarConferencia(token: string, signal: AbortSignal): Promise<Admissao & { expiraEm: string }> {
  const dados = await publico<ConferenciaPublica>(token, '', { signal })
  return { ...dados, id: 0, processoId: 0, pessoaNome: '', status: 'aguardando_conferencia', processoStatus: 'aguardando_conferencia', integrado: false, dataIntegrado: null, criadoEm: '', atualizadoEm: '', conferidoEm: null }
}
export const confirmarConferencia = (token: string, dados: AdmissaoDados & DadosDependentes & { versao: string }) =>
  publico<{ isOk: boolean }>(token, '/confirmar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(dados) })
export async function imagemConferencia(token: string, documento: number, signal: AbortSignal) {
  const response = await fetch(`${apiBaseUrl}/api/Conferencia/documentos/${documento}`, {
    signal, cache: 'no-store', referrerPolicy: 'no-referrer', headers: { Authorization: `Bearer ${token}` },
  })
  if (!response.ok) throw new Error('Não foi possível abrir a imagem. O link pode ter expirado.')
  return response.blob()
}
