import { ref } from 'vue'

const STORAGE_KEY = 'whatsappdocs.atestados.refreshInterval'
const DEFAULT_REFRESH_SECONDS = 3
export const refreshOptions = [
  { value: 0, label: 'Desativada' },
  { value: DEFAULT_REFRESH_SECONDS, label: '3 segundos (padrão)' },
  { value: 5, label: '5 segundos' },
  { value: 10, label: '10 segundos' },
  { value: 15, label: '15 segundos' },
  { value: 30, label: '30 segundos' },
  { value: 60, label: '1 minuto' },
  { value: 120, label: '2 minutos' },
]

function readInterval() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    const value = stored === null ? DEFAULT_REFRESH_SECONDS : Number(stored)
    return refreshOptions.some(option => option.value === value) ? value : DEFAULT_REFRESH_SECONDS
  } catch {
    return DEFAULT_REFRESH_SECONDS
  }
}

export const atestadosRefreshSeconds = ref(readInterval())

export function saveRefreshInterval(value: number): boolean {
  if (!refreshOptions.some(option => option.value === value)) return false
  try {
    localStorage.setItem(STORAGE_KEY, String(value))
    atestadosRefreshSeconds.value = value
    return true
  } catch {
    return false
  }
}
