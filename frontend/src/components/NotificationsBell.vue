<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { Bell, CheckCircle2, TriangleAlert } from 'lucide-vue-next'

const props = defineProps<{ whatsappState: string }>()
const emit = defineEmits<{ manageWhatsApp: [] }>()
const open = ref(false)
const root = ref<HTMLElement | null>(null)
const trigger = ref<HTMLButtonElement | null>(null)
const panel = ref<HTMLElement | null>(null)
const hasWarning = computed(() => ['close', 'refused'].includes(props.whatsappState))
async function toggle() { open.value = !open.value; if (open.value) { await nextTick(); panel.value?.focus() } }
function outside(event: PointerEvent) { if (event.target instanceof Node && !root.value?.contains(event.target)) open.value = false }
function keyboard(event: KeyboardEvent) { if (event.key === 'Escape' && open.value) { event.preventDefault(); open.value = false; trigger.value?.focus() } }
function manage() { open.value = false; emit('manageWhatsApp') }
onMounted(() => { document.addEventListener('pointerdown', outside); document.addEventListener('keydown', keyboard) })
onBeforeUnmount(() => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', keyboard) })
</script>

<template>
  <div ref="root" class="notifications">
    <button ref="trigger" class="bell" :class="{ 'bell-warning': hasWarning }" aria-label="Notificações" :title="hasWarning ? 'WhatsApp desconectado' : 'Nenhum aviso de conexão'" :aria-expanded="open" aria-controls="notifications-panel" @click="toggle"><Bell :size="18" aria-hidden="true" /><span v-if="hasWarning" class="notification-badge" aria-label="1 aviso">1</span></button>
    <section v-if="open" id="notifications-panel" ref="panel" class="notifications-panel" tabindex="-1" aria-labelledby="notifications-title">
      <header><h2 id="notifications-title">Notificações</h2><span>{{ hasWarning ? '1 aviso' : 'Sem avisos' }}</span></header>
      <div v-if="hasWarning" class="notification-warning"><TriangleAlert :size="20" aria-hidden="true" /><div><h3>WhatsApp desconectado</h3><p>Conecte o WhatsApp para voltar a receber novos documentos.</p><button class="manage-whatsapp" @click="manage">Gerenciar conexão</button></div></div>
      <div v-else class="notifications-empty"><CheckCircle2 :size="24" /><p>Nenhum aviso de conexão no momento.</p></div>
    </section>
  </div>
</template>

<style scoped>
.notifications{position:relative;flex-shrink:0}.bell{display:grid;place-items:center;position:relative;width:29px;height:29px;border:0;background:none;color:#89948e;padding:5px}.bell-warning{color:#b86a1c}.bell-warning>svg{transform-origin:50% 15%;animation:notification-ring 2.8s ease-in-out infinite}.notification-badge{position:absolute;top:-3px;right:-3px;display:grid;place-items:center;min-width:14px;height:14px;padding:0 3px;border:2px solid white;border-radius:10px;background:#dc7b30;color:#fff;font-size:8px;font-weight:700;line-height:1}.bell:focus-visible,.manage-whatsapp:focus-visible{outline:2px solid #28775e;outline-offset:3px}.notifications-panel{position:absolute;top:calc(100% + 14px);right:0;width:320px;max-width:calc(100vw - 24px);border:1px solid #e2e9e4;border-radius:10px;background:white;box-shadow:0 12px 35px #17332322;z-index:20;overflow:hidden}.notifications-panel:focus-visible{outline:2px solid #a0c8b0}.notifications-panel header{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:15px 16px;border-bottom:1px solid #eef1ef}.notifications-panel h2{font:700 13px Manrope,sans-serif;margin:0;color:#3b5043}.notifications-panel header>span{font-size:9px;color:#93a096}.notification-warning{display:flex;gap:11px;padding:18px 16px}.notification-warning>svg{flex-shrink:0;color:#c47831;margin-top:2px}.notification-warning h3{font-size:12px;font-weight:600;color:#91602b;margin:0 0 5px}.notification-warning p{font-size:11px;color:#8d9a91;line-height:1.55;margin:0 0 12px}.manage-whatsapp{padding:7px 10px;border:1px solid #d9e7de;border-radius:6px;background:#f0f7f3;color:#28775e;font-size:10px}.notifications-empty{padding:25px 16px;text-align:center;color:#92a498}.notifications-empty p{font-size:11px;line-height:1.5;margin:9px 0 0}@keyframes notification-ring{0%,22%,100%{transform:rotate(0)}3%,11%,19%{transform:rotate(14deg)}7%,15%{transform:rotate(-14deg)}}@media(prefers-reduced-motion:reduce){.bell-warning>svg{animation:none}}@media(max-width:700px){.notifications-panel{position:fixed;top:64px;right:12px}}
</style>
