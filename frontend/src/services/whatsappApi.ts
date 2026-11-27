export interface WhatsAppStatus { configured: boolean; state: string }
export interface WhatsAppQr { qrCode: string | null; state: string }
import { apiBaseUrl as base } from './apiConfig'
async function request<T>(path: string, signal: AbortSignal, method = 'GET'): Promise<T> {
  let response: Response
  try { response = await fetch(base + '/api/WhatsApp/' + path, { method, signal, cache: 'no-store', headers: { Accept: 'application/json' } }) }
  catch (e) {
    if (signal.aborted) throw e
    throw new Error('Não foi possível acessar o servidor. Verifique se a API está em execução.')
  }
  const data = await response.json()
  if (!response.ok) throw new Error(typeof data?.error === 'string' ? data.error : 'Não foi possível consultar a conexão do WhatsApp.')
  return data as T
}
export async function getWhatsAppStatus(signal: AbortSignal): Promise<WhatsAppStatus> {
  const data = await request<WhatsAppStatus>('status', signal)
  if (typeof data.configured !== 'boolean' || typeof data.state !== 'string') throw new Error('Não foi possível verificar o status do WhatsApp.')
  return data
}
export const getWhatsAppQr = (signal: AbortSignal) => request<WhatsAppQr>('conectar', signal, 'POST')
export const disconnectWhatsApp = (signal: AbortSignal) => request<{ success: boolean }>('desconectar', signal, 'POST')
