<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { CheckCircle2, LogOut, QrCode, RefreshCw, TriangleAlert, X } from 'lucide-vue-next'
import { disconnectWhatsApp, getWhatsAppQr, getWhatsAppStatus } from '../services/whatsappApi'

const modalOpen = ref(false)
const emit = defineEmits<{ 'state-change': [state: string] }>()
defineExpose({ open: () => { modalOpen.value = true } })
const state = ref('unknown')
watch(state, value => emit('state-change', value), { immediate: true })
const configured = ref(true)
const qrCode = ref('')
const busy = ref(false)
const error = ref('')
const confirmDisconnect = ref(false)
const disconnecting = ref(false)
const manuallyDisconnected = ref(false)
let disconnectController: AbortController | undefined
const dialog = ref<HTMLElement | null>(null)
const trigger = ref<HTMLButtonElement | null>(null)
const labels: Record<string, string> = { open: 'WhatsApp conectado', close: 'WhatsApp desconectado', connecting: 'Conectando WhatsApp', refused: 'Conexão recusada', unconfigured: 'Configurar WhatsApp', unknown: 'Status não verificado' }
const label = computed(() => labels[state.value] || 'Status não verificado')
const disconnected = computed(() => state.value === 'close' || state.value === 'refused')
let timer: ReturnType<typeof setTimeout> | undefined
let controller: AbortController | undefined
let version = 0
let active = false
let lastQrAttempt = -Infinity

async function refresh(forceQr = false) {
  if (disconnecting.value) return
  if (forceQr) manuallyDisconnected.value = false
  clearTimeout(timer)
  controller?.abort()
  const current = ++version
  if (!active || document.hidden) return
  const request = new AbortController()
  controller = request
  busy.value = true
  try {
    const status = await getWhatsAppStatus(request.signal)
    if (request.signal.aborted || current !== version) return
    state.value = status.state
    if (state.value !== 'open') confirmDisconnect.value = false
    configured.value = status.configured
    error.value = ''
    if (state.value === 'open' || !configured.value) qrCode.value = ''
    if (!manuallyDisconnected.value && modalOpen.value && configured.value && state.value !== 'open' && (forceQr || Date.now() - lastQrAttempt >= (qrCode.value ? 45000 : 5000))) {
      lastQrAttempt = Date.now()
      qrCode.value = ''
      const qr = await getWhatsAppQr(request.signal)
      if (request.signal.aborted || current !== version) return
      if (qr.state === 'open') { state.value = 'open'; return }
      if (qr.qrCode && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(qr.qrCode)) qrCode.value = qr.qrCode
      else error.value = 'O QR Code ainda não está disponível. Aguarde ou clique em Atualizar QR Code.'
    }
  } catch (e) {
    if (request.signal.aborted || current !== version) return
    state.value = 'unknown'
    qrCode.value = ''
    error.value = e instanceof Error ? e.message : 'Não foi possível consultar o WhatsApp.'
  } finally {
    if (active && current === version) {
      busy.value = false
      if (!document.hidden) timer = setTimeout(() => refresh(), modalOpen.value ? 5000 : 30000)
    }
  }
}
async function disconnect() {
  if (disconnecting.value || !confirmDisconnect.value) return
  clearTimeout(timer); controller?.abort(); ++version
  busy.value = false; disconnecting.value = true; error.value = ''
  disconnectController = new AbortController()
  try {
    const result = await disconnectWhatsApp(disconnectController.signal)
    if (!result.success) throw new Error('Não foi possível desconectar o WhatsApp. Tente novamente.')
    if (!active) return
    manuallyDisconnected.value = true; confirmDisconnect.value = false; qrCode.value = ''; state.value = 'unknown'
  } catch (e) {
    if (!active) return
    error.value = e instanceof Error ? e.message : 'Não foi possível desconectar o WhatsApp.'
  } finally { disconnecting.value = false }
  if (active && manuallyDisconnected.value) await refresh()
  else if (active && !document.hidden) timer = setTimeout(() => refresh(), modalOpen.value ? 5000 : 30000)
}
function close() { if (!disconnecting.value) modalOpen.value = false }
function keyboard(event: KeyboardEvent) {
  if (event.key === 'Escape') { event.preventDefault(); close() }
  if (event.key === 'Tab') {
    const buttons = dialog.value?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')
    if (!buttons?.length) return
    const first = buttons[0], last = buttons[buttons.length - 1]
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
  }
}
watch(modalOpen, async open => {
  qrCode.value = ''; lastQrAttempt = -Infinity; confirmDisconnect.value = false
  void refresh(open && !manuallyDisconnected.value)
  await nextTick()
  if (open) dialog.value?.querySelector<HTMLButtonElement>('[aria-label="Fechar conexão do WhatsApp"]')?.focus()
  else trigger.value?.focus()
})
function visibilityChanged() {
  if (document.hidden) { clearTimeout(timer); controller?.abort(); ++version; busy.value = false; qrCode.value = '' }
  else void refresh()
}
onMounted(() => { active = true; document.addEventListener('visibilitychange', visibilityChanged); void refresh() })
onBeforeUnmount(() => { active = false; ++version; clearTimeout(timer); controller?.abort(); disconnectController?.abort(); document.removeEventListener('visibilitychange', visibilityChanged) })
</script>

<template>
  <button ref="trigger" class="connection whatsapp-trigger" :class="{ 'connection-alert': disconnected }" :data-state="state" aria-label="Gerenciar conexão do WhatsApp" @click="modalOpen = true"><span class="wa"><TriangleAlert v-if="disconnected" class="connection-alert-icon" :size="18" aria-hidden="true" /><QrCode v-else :size="17" /></span><span class="connection-copy"><b aria-live="polite">{{ label }}</b><small>{{ state === 'open' ? 'Clique para consultar a conexão' : 'Clique para conectar ou verificar' }}</small></span><i></i></button>
  <Teleport to="body"><div v-if="modalOpen" class="whatsapp-backdrop" @click.self="close" @keydown="keyboard"><section ref="dialog" class="whatsapp-dialog" role="dialog" aria-modal="true" aria-labelledby="whatsapp-title">
    <header><div class="whatsapp-icon"><QrCode :size="22" /></div><h2 id="whatsapp-title">Conexão com WhatsApp</h2><button class="whatsapp-close" :disabled="disconnecting" aria-label="Fechar conexão do WhatsApp" @click="close"><X :size="20" /></button></header>
    <div class="whatsapp-body"><p class="whatsapp-status" :class="{ connected: state === 'open' }" role="status">{{ label }}</p>
      <template v-if="state === 'open'"><CheckCircle2 class="connected-icon" :size="52" /><p>O WhatsApp está conectado. Você pode fechar esta janela.</p><button v-if="!confirmDisconnect" class="whatsapp-disconnect" :disabled="busy || disconnecting" @click="confirmDisconnect = true"><LogOut :size="15" />Desconectar WhatsApp</button></template>
      <p v-else-if="!configured">A integração do WhatsApp precisa ser configurada no servidor. Solicite a configuração ao administrador.</p>
      <p v-else-if="manuallyDisconnected">Você encerrou a sessão. Para conectar novamente, clique em Conectar WhatsApp e leia um novo QR Code.</p>
      <template v-else><p>No WhatsApp do celular, abra <strong>Aparelhos conectados</strong>, toque em <strong>Conectar um aparelho</strong> e leia o QR Code.</p><div class="qr-container"><img v-if="qrCode" :src="qrCode" alt="QR Code para conectar o WhatsApp" @error="qrCode = ''; error = 'Não foi possível exibir o QR Code. Tente atualizar.'" /><span v-else-if="busy" class="spinner"></span><QrCode v-else :size="58" /></div></template>
      <div v-if="confirmDisconnect" class="whatsapp-confirm"><p>Deseja desconectar o WhatsApp? O recebimento de novos documentos será interrompido até uma nova conexão.</p><div><button class="whatsapp-cancel-disconnect" :disabled="disconnecting" @click="confirmDisconnect = false">Cancelar</button><button class="whatsapp-confirm-disconnect" :disabled="disconnecting" @click="disconnect">{{ disconnecting ? 'Desconectando…' : 'Confirmar desconexão' }}</button></div></div>
      <p v-if="error" class="whatsapp-error" role="alert">{{ error }}</p>
      <p class="whatsapp-polling">O status é verificado automaticamente a cada 5 segundos.</p>
    </div>
    <div class="whatsapp-actions"><button :disabled="busy || disconnecting || confirmDisconnect" class="whatsapp-refresh" @click="refresh(true)"><RefreshCw :size="15" />{{ state === 'open' ? 'Verificar conexão' : manuallyDisconnected ? 'Conectar WhatsApp' : configured ? 'Atualizar QR Code' : 'Verificar conexão' }}</button><button class="whatsapp-done" :disabled="disconnecting" @click="close">Fechar</button></div>
  </section></div></Teleport>
</template>

<style scoped>
.whatsapp-trigger{width:100%;text-align:left;cursor:pointer;font-family:inherit}.connection-copy{min-width:0}.whatsapp-trigger b{font-weight:600}.whatsapp-trigger i{background:#a3ada7}.whatsapp-trigger[data-state="open"] i{background:#55b47b}.whatsapp-trigger[data-state="close"] i,.whatsapp-trigger[data-state="refused"] i{background:#dc8353}.whatsapp-trigger:focus-visible{outline:2px solid #28775e;outline-offset:2px}.whatsapp-backdrop{position:fixed;inset:0;z-index:50;background:#14271f88;backdrop-filter:blur(3px);display:grid;place-items:center;padding:18px}.whatsapp-dialog{width:min(440px,100%);max-height:calc(100dvh - 36px);overflow:auto;background:#fff;border-radius:13px;box-shadow:0 20px 70px #0003}.whatsapp-dialog header{display:flex;align-items:center;gap:10px;padding:18px 20px;border-bottom:1px solid #e9eeeb}.whatsapp-icon{width:37px;height:37px;border-radius:10px;background:#eaf4ef;color:#28775e;display:grid;place-items:center;flex-shrink:0}.whatsapp-dialog h2{font:700 16px Manrope,sans-serif;color:#334a3c;margin:0}.whatsapp-close{margin-left:auto;display:grid;place-items:center;border:0;background:none;color:#89988e;padding:5px}.whatsapp-body{padding:20px;text-align:center}.whatsapp-body p{font-size:11px;color:#85938b;line-height:1.6;margin:0 0 14px}.whatsapp-body .whatsapp-status{display:inline-block;padding:5px 10px;border-radius:20px;background:#f0f3f1;color:#75857b;font-weight:600}.whatsapp-body .connected{background:#eaf4ef;color:#28775e}.qr-container{width:240px;height:240px;max-width:100%;margin:16px auto;display:grid;place-items:center;border:1px solid #e4ece7;border-radius:10px;background:#fff;color:#a2b2a8}.qr-container img{display:block;max-width:100%;max-height:100%;object-fit:contain;padding:12px}.qr-container .spinner{margin:0}.connected-icon{display:block;margin:20px auto;color:#3a9471}.whatsapp-body .whatsapp-error{border-radius:7px;padding:11px;background:#fdf0ed;color:#a84433;text-align:left}.whatsapp-body .whatsapp-polling{font-size:9px;margin-bottom:0;color:#a2aca6}.whatsapp-actions{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:15px 20px;border-top:1px solid #e9eeeb}.whatsapp-actions button{display:flex;align-items:center;gap:6px;font-size:11px;padding:9px 12px;border-radius:7px}.whatsapp-refresh{border:1px solid #dfe7e1;background:#fff;color:#527461}.whatsapp-done{border:1px solid #28775e;background:#28775e;color:#fff}.whatsapp-actions button:disabled{opacity:.5;cursor:default}.whatsapp-dialog button:focus-visible{outline:2px solid #28775e;outline-offset:2px}@media(max-width:440px){.whatsapp-dialog header,.whatsapp-actions{padding:14px}.whatsapp-dialog h2{font-size:14px}.whatsapp-body{padding:16px}.qr-container{width:220px;height:220px}}
.whatsapp-disconnect{display:inline-flex;align-items:center;gap:7px;border:1px solid #edcaca;color:#b02c2c;background:#fff;padding:9px 12px;border-radius:7px;font-size:11px;margin-bottom:16px}.whatsapp-confirm{padding:13px;border:1px solid #f1d6ce;border-radius:8px;background:#fff8f5;margin-bottom:14px}.whatsapp-confirm>div{display:flex;justify-content:center;gap:8px}.whatsapp-confirm button{padding:8px 10px;border-radius:6px;font-size:10px}.whatsapp-cancel-disconnect{background:#fff;color:#718278;border:1px solid #dfe7e1}.whatsapp-confirm-disconnect{background:#b02c2c;color:#fff;border:1px solid #b02c2c}.whatsapp-dialog button:disabled{opacity:.5;cursor:default}
.whatsapp-trigger.connection-alert{background:#fff5ec;border-color:#edc7a5}.connection-alert .wa{background:#ffead8;color:#ac500d}.connection-alert .connection-copy b{color:#99500e}.connection-alert-icon{animation:whatsapp-alert-pulse 1.6s ease-in-out infinite}@keyframes whatsapp-alert-pulse{0%,100%{opacity:1}50%{opacity:.4}}@media(prefers-reduced-motion:reduce){.connection-alert-icon{animation:none}}
</style>
