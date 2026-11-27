export function vazio(value: string | number | null | undefined): string {
  return value === null || value === undefined || String(value).trim() === '' ? '—' : String(value).trim()
}
export function statusDescricao(value: number | string | null | undefined): string {
  const codigo = vazio(value)
  const descricoes: Record<string, string> = { '1': 'Completo', '2': 'Incompleto', '3': 'Ilegível', '4': 'Sem cadastro' }
  return codigo === '—' ? 'Status não informado' : (descricoes[codigo] ?? codigo)
}
export function dataBR(value: string | null | undefined): string {
  if (!value?.trim()) return '—'
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? '—' : new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' }).format(d)
}
export function dataHoraBR(value: string | null | undefined): string {
  if (!value?.trim()) return '—'
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? '—' : new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(d)
}
export function celularBR(value: string | null | undefined): string {
  const digits = value?.replace(/\D/g, '') || ''
  if (!digits) return '—'
  const local = digits.startsWith('55') && digits.length >= 12 ? digits.slice(2) : digits
  if (local.length === 11) return '(' + local.slice(0, 2) + ') ' + local.slice(2, 7) + '-' + local.slice(7)
  if (local.length === 10) return '(' + local.slice(0, 2) + ') ' + local.slice(2, 6) + '-' + local.slice(6)
  return value?.trim() || '—'
}
export function diasBR(value: number | null | undefined): string {
  return value === null || value === undefined || !Number.isFinite(value) ? '—' : value + (value === 1 ? ' dia' : ' dias')
}
