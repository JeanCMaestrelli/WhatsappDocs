import { onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'
import { listarAtestados } from '../api'
import type { Atestado } from '../types'
import { atestadosRefreshSeconds } from '../settings'

const REQUEST_TIMEOUT = 20_000

export function useAtestados(enabled: Ref<boolean>) {
  const records = ref<Atestado[]>([])
  const loading = ref(true)
  const error = ref('')
  const refreshError = ref('')
  let loaded = false
  let mounted = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let request: AbortController | undefined

  function canRefresh() {
    return mounted && enabled.value && !document.hidden
  }

  function stop() {
    clearTimeout(timer)
    request?.abort()
    request = undefined
  }

  async function load() {
    if (!canRefresh() || request) return
    clearTimeout(timer)
    const controller = new AbortController()
    request = controller
    loading.value = !loaded
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT)
    try {
      const result = await listarAtestados(controller.signal)
      if (request !== controller) return
      records.value = result
      loaded = true
      error.value = ''
      refreshError.value = ''
    } catch {
      if (request !== controller) return
      if (loaded) {
        refreshError.value = 'Não foi possível atualizar os atestados. Exibindo a última consulta.' + (atestadosRefreshSeconds.value > 0 ? ' Tentaremos novamente automaticamente.' : '')
      } else {
        error.value = 'Não foi possível consultar os atestados. Verifique sua conexão e tente novamente.'
      }
    } finally {
      clearTimeout(timeout)
      if (request === controller) {
        request = undefined
        loading.value = false
        // Agenda somente após concluir a consulta, evitando requisições sobrepostas.
        if (canRefresh() && atestadosRefreshSeconds.value > 0) {
          timer = setTimeout(() => { void load() }, atestadosRefreshSeconds.value * 1000)
        }
      }
    }
  }

  function resume() {
    stop()
    if (canRefresh()) void load()
  }

  watch(enabled, resume)
  watch(atestadosRefreshSeconds, () => {
    clearTimeout(timer)
    if (canRefresh() && !request && atestadosRefreshSeconds.value > 0) {
      timer = setTimeout(() => { void load() }, atestadosRefreshSeconds.value * 1000)
    }
  })
  function onVisibilityChange() {
    if (document.hidden) stop()
    else if (atestadosRefreshSeconds.value > 0 || !loaded) resume()
  }
  onMounted(() => {
    mounted = true
    document.addEventListener('visibilitychange', onVisibilityChange)
    resume()
  })
  onBeforeUnmount(() => {
    mounted = false
    stop()
    document.removeEventListener('visibilitychange', onVisibilityChange)
  })

  return { records, loading, error, refreshError, load }
}
