<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ChevronLeft, ChevronRight, RotateCcw, RotateCw, X, ZoomIn, ZoomOut, Maximize } from 'lucide-vue-next'

const props = defineProps<{ src: string; title: string; hasPrevious: boolean; hasNext: boolean }>()
const emit = defineEmits<{ close: []; previous: []; next: [] }>()
const dialog = ref<HTMLElement | null>(null)
const stage = ref<HTMLElement | null>(null)
const sideBySide = ref(false)
let layoutQuery: MediaQueryList | undefined
function updateLayout() { sideBySide.value = layoutQuery?.matches ?? false }
const zoom = ref(1)
const rotation = ref(0)
const naturalWidth = ref(800)
const naturalHeight = ref(1000)
const stageWidth = ref(800)
const stageHeight = ref(600)
const failed = ref(false)
const dragging = ref(false)
const canPan = computed(() => zoom.value > 1 && !failed.value)
let drag: { pointerId: number; x: number; y: number; left: number; top: number } | null = null
function stopDrag() {
  const pointerId = drag?.pointerId
  drag = null
  dragging.value = false
  if (pointerId !== undefined && stage.value?.hasPointerCapture?.(pointerId)) stage.value.releasePointerCapture(pointerId)
}
function startDrag(event: PointerEvent) {
  if (!canPan.value || !stage.value || drag || event.button !== 0 || event.isPrimary === false) return
  event.preventDefault()
  drag = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, left: stage.value.scrollLeft, top: stage.value.scrollTop }
  dragging.value = true
  stage.value.setPointerCapture?.(event.pointerId)
}
function moveDrag(event: PointerEvent) {
  if (!drag || drag.pointerId !== event.pointerId || !stage.value) return
  event.preventDefault()
  stage.value.scrollLeft = drag.left - (event.clientX - drag.x)
  stage.value.scrollTop = drag.top - (event.clientY - drag.y)
}
function endDrag(event: PointerEvent) {
  if (drag?.pointerId === event.pointerId) stopDrag()
}
const sideways = computed(() => Math.abs(rotation.value % 180) === 90)
const fit = computed(() => Math.min(1,
  Math.max(1, stageWidth.value - 48) / (sideways.value ? naturalHeight.value : naturalWidth.value),
  Math.max(1, stageHeight.value - 48) / (sideways.value ? naturalWidth.value : naturalHeight.value)))
const width = computed(() => naturalWidth.value * fit.value * zoom.value)
const height = computed(() => naturalHeight.value * fit.value * zoom.value)
let observer: ResizeObserver | undefined
let previousFocus: HTMLElement | null = null
function reset() { stopDrag(); zoom.value = 1; rotation.value = 0; if (stage.value) { stage.value.scrollLeft = 0; stage.value.scrollTop = 0 } }
function setZoom(value: number) { zoom.value = Math.max(.5, Math.min(4, Math.round(value * 100) / 100)) }
function loaded(event: Event) {
  const image = event.target as HTMLImageElement
  naturalWidth.value = image.naturalWidth || 800
  naturalHeight.value = image.naturalHeight || 1000
}
function keyboard(event: KeyboardEvent) {
  if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); emit('close') }
  if (event.key === 'ArrowLeft' && props.hasPrevious) { event.preventDefault(); emit('previous') }
  if (event.key === 'ArrowRight' && props.hasNext) { event.preventDefault(); emit('next') }
  if (event.key === 'Tab' && !sideBySide.value) {
    const buttons = dialog.value?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')
    if (!buttons?.length) return
    const first = buttons[0], last = buttons[buttons.length - 1]
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
  }
}
watch(() => props.src, () => { reset(); failed.value = false; if (stage.value) stage.value.scrollTo?.(0, 0) })
watch(canPan, value => { if (!value) stopDrag() })
onMounted(async () => {
  previousFocus = document.activeElement as HTMLElement | null
  if (typeof window.matchMedia === 'function') {
    layoutQuery = window.matchMedia('(min-width: 1000px)')
    updateLayout()
    layoutQuery.addEventListener('change', updateLayout)
  }
  await nextTick()
  dialog.value?.querySelector<HTMLButtonElement>('button[aria-label="Fechar imagem"]')?.focus()
  const measure = () => {
    if (!stage.value) return
    stageWidth.value = stage.value.clientWidth || 800
    stageHeight.value = stage.value.clientHeight || 600
  }
  measure()
  if (typeof ResizeObserver !== 'undefined' && stage.value) {
    observer = new ResizeObserver(measure)
    observer.observe(stage.value)
  }
})
onBeforeUnmount(() => { stopDrag(); observer?.disconnect(); layoutQuery?.removeEventListener('change', updateLayout); previousFocus?.focus() })
</script>

<template>
  <Teleport to="body">
    <div class="viewer-backdrop" @click.self="emit('close')">
      <section ref="dialog" class="image-viewer" role="dialog" :aria-modal="!sideBySide" aria-labelledby="viewer-title" @keydown="keyboard">
        <header class="viewer-header"><h2 id="viewer-title">{{ title }}</h2><button aria-label="Fechar imagem" @click="emit('close')"><X :size="20" /></button></header>
        <div class="viewer-toolbar" aria-label="Ferramentas da imagem">
          <div class="viewer-tool-group"><button aria-label="Diminuir zoom" :disabled="zoom <= .5" @click="setZoom(zoom - .25)"><ZoomOut :size="18" /></button><span aria-live="polite">{{ Math.round(zoom * 100) }}%</span><button aria-label="Aumentar zoom" :disabled="zoom >= 4" @click="setZoom(zoom + .25)"><ZoomIn :size="18" /></button></div>
          <div class="viewer-tool-group"><button aria-label="Rotacionar para a esquerda" @click="rotation -= 90"><RotateCcw :size="18" /></button><button aria-label="Rotacionar para a direita" @click="rotation += 90"><RotateCw :size="18" /></button><button aria-label="Restaurar visualização" @click="reset"><Maximize :size="18" /></button></div>
          <div class="viewer-tool-group viewer-navigation"><button aria-label="Imagem anterior" :disabled="!hasPrevious" @click="emit('previous')"><ChevronLeft :size="18" /></button><button aria-label="Próxima imagem" :disabled="!hasNext" @click="emit('next')"><ChevronRight :size="18" /></button></div>
        </div>
        <div ref="stage" class="viewer-stage" :class="{ 'can-pan': canPan, dragging }" @pointerdown="startDrag" @pointermove="moveDrag" @pointerup="endDrag" @pointercancel="endDrag" @lostpointercapture="endDrag">
          <p v-if="failed" class="viewer-error" role="alert">Não foi possível exibir esta imagem.</p>
          <div v-else class="viewer-canvas"><div class="viewer-image-box" :style="{ width: (sideways ? height : width) + 'px', height: (sideways ? width : height) + 'px' }"><img :src="src" :alt="title" :draggable="false" :style="{ width: width + 'px', height: height + 'px', transform: 'translate(-50%, -50%) rotate(' + rotation + 'deg)' }" @load="loaded" @error="failed = true" /></div></div>
        </div>
        <p class="viewer-hint">Após ampliar, arraste a imagem com o mouse ou toque para explorar o documento. Esc para fechar.</p>
      </section>
    </div>
  </Teleport>
</template>

<style scoped>
.viewer-backdrop{position:fixed;inset:0;z-index:60;background:#10221dd9;display:grid;place-items:center;padding:24px;backdrop-filter:blur(5px)}.image-viewer{width:min(1100px,100%);height:min(850px,calc(100dvh - 48px));display:flex;flex-direction:column;background:#fff;border-radius:14px;overflow:hidden;box-shadow:0 20px 70px #0004}.viewer-header{display:flex;align-items:center;justify-content:space-between;padding:13px 18px;border-bottom:1px solid #e9eeeb;flex-shrink:0}.viewer-header h2{font:700 14px Manrope,sans-serif;margin:0;color:#455149}.image-viewer button{display:grid;place-items:center;width:34px;height:34px;border:1px solid #e1e9e4;background:#fff;border-radius:7px;color:#386951}.image-viewer button:hover:not(:disabled){background:#eaf4ef}.image-viewer button:disabled{opacity:.35;cursor:default}.image-viewer button:focus-visible{outline:2px solid #28775e;outline-offset:2px}.viewer-toolbar{display:flex;gap:16px;align-items:center;flex-wrap:wrap;padding:10px 18px;border-bottom:1px solid #e9eeeb;flex-shrink:0}.viewer-tool-group{display:flex;gap:6px;align-items:center}.viewer-tool-group span{width:48px;text-align:center;font-size:12px;color:#56675d;font-variant-numeric:tabular-nums}.viewer-navigation{margin-left:auto}.viewer-stage{flex:1;min-height:0;overflow:auto;background:#edf1ef;overscroll-behavior:contain}.viewer-canvas{min-width:100%;min-height:100%;width:max-content;display:flex;align-items:center;justify-content:center;padding:24px}.viewer-image-box{position:relative;flex-shrink:0}.viewer-image-box img{position:absolute;left:50%;top:50%;max-width:none;object-fit:contain;box-shadow:0 3px 18px #0002}.viewer-hint{font-size:10px;color:#87958d;margin:0;padding:10px 18px;flex-shrink:0}.viewer-error{text-align:center;padding:30px;color:#925642;font-size:12px}@media(max-width:600px){.viewer-backdrop{padding:8px}.image-viewer{height:calc(100dvh - 16px);border-radius:10px}.viewer-header,.viewer-toolbar{padding:10px;gap:8px}.image-viewer button{width:32px;height:32px}.viewer-tool-group{gap:4px}.viewer-tool-group span{width:38px;font-size:10px}.viewer-hint{font-size:9px;padding:10px}}
.viewer-stage.can-pan{cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none}.viewer-stage.dragging{cursor:grabbing}.viewer-image-box img{-webkit-user-drag:none}
/* Reserva o painel de detalhes à direita e permite interagir com ambos. */
@media(min-width:1000px){.viewer-backdrop{right:420px;padding:16px;background:transparent;backdrop-filter:none;pointer-events:none}.image-viewer{width:100%;height:calc(100dvh - 32px);min-width:0;pointer-events:auto}.viewer-header{gap:10px}.viewer-header h2{min-width:0;overflow-wrap:anywhere}.viewer-header>button{flex-shrink:0}}
</style>
