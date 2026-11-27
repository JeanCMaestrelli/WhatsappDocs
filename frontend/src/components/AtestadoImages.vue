<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { consultarImagens } from '../api'
import type { AtestadoImagem } from '../types'
import { dataHoraBR } from '../formatters'
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'
import ImageViewer from './ImageViewer.vue'

const props = defineProps<{ atestadoId: number }>()
const imagens = ref<AtestadoImagem[]>([])
const loading = ref(true)
const error = ref('')
const retry = ref(0)
const invalidImages = ref<number[]>([])
const carousel = ref<HTMLElement | null>(null)
const selectedIndex = ref<number | null>(null)
const selectedImage = computed(() => selectedIndex.value === null ? null : previews.value[selectedIndex.value])
function scrollCarousel(direction: number) { carousel.value?.scrollBy({ left: direction * 160, behavior: 'smooth' }) }
function moveImage(direction: number) {
  if (selectedIndex.value === null) return
  const next = selectedIndex.value + direction
  if (next >= 0 && next < previews.value.length) selectedIndex.value = next
}
const previews = computed(() => imagens.value.map(imagem => {
  const mime = (imagem.mimetype?.trim() || imagem.tipo?.trim() || '').toLowerCase()
  const supported = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/bmp', 'image/avif'].includes(mime)
  const arquivo = imagem.arquivo?.replace(/\s/g, '') || ''
  return { ...imagem, src: supported && arquivo ? 'data:' + mime + ';base64,' + arquivo : '' }
}))

watch([() => props.atestadoId, retry], async ([id], _, onCleanup) => {
  const controller = new AbortController()
  onCleanup(() => controller.abort())
  loading.value = true
  error.value = ''
  imagens.value = []
  invalidImages.value = []
  selectedIndex.value = null
  try {
    const result = await consultarImagens(id, controller.signal)
    if (!controller.signal.aborted) imagens.value = result
  } catch (e) {
    if (!controller.signal.aborted) error.value = e instanceof Error ? e.message : 'Erro ao carregar as imagens.'
  } finally {
    if (!controller.signal.aborted) loading.value = false
  }
}, { immediate: true })
</script>

<template>
  <section class="atestado-images" aria-labelledby="images-title">
    <h3 id="images-title">Imagens do atestado</h3>
    <div v-if="loading" class="image-state" role="status"><span class="spinner"></span>Carregando imagens…</div>
    <div v-else-if="error" class="image-state" role="alert"><p>{{ error }}</p><button @click="retry++">Tentar novamente</button></div>
    <p v-else-if="!previews.length" class="image-state">Nenhuma imagem disponível para este atestado.</p>
    <div v-else class="carousel-wrap">
      <div class="carousel-toolbar"><span>{{ previews.length }} {{ previews.length === 1 ? 'imagem' : 'imagens' }} · Clique para ampliar</span><div><button aria-label="Rolar miniaturas para a esquerda" :disabled="previews.length < 2" @click="scrollCarousel(-1)"><ChevronLeft :size="16" /></button><button aria-label="Rolar miniaturas para a direita" :disabled="previews.length < 2" @click="scrollCarousel(1)"><ChevronRight :size="16" /></button></div></div>
      <div ref="carousel" class="image-gallery" aria-label="Miniaturas do atestado">
      <figure v-for="(imagem, index) in previews" :key="imagem.id">
        <button v-if="imagem.src && !invalidImages.includes(imagem.id)" class="thumbnail" :aria-label="'Ampliar imagem ' + (index + 1)" @click="selectedIndex = index"><img :src="imagem.src" :alt="'Imagem ' + (index + 1) + ' do atestado ' + atestadoId" @error="invalidImages.push(imagem.id)" /></button>
        <p v-else class="image-state">Não foi possível exibir esta imagem. O arquivo está vazio, inválido ou em formato não suportado.</p>
        <figcaption>Imagem {{ index + 1 }}<span v-if="imagem.dataupload"> · Recebida em {{ dataHoraBR(imagem.dataupload) }}</span></figcaption>
      </figure>
      </div>
    </div>
    <ImageViewer v-if="selectedImage && selectedIndex !== null" :src="selectedImage.src" :title="'Imagem ' + (selectedIndex + 1) + ' de ' + previews.length + ' · Atestado #' + atestadoId" :has-previous="selectedIndex > 0" :has-next="selectedIndex < previews.length - 1" @close="selectedIndex = null" @previous="moveImage(-1)" @next="moveImage(1)" />
  </section>
</template>

<style scoped>
.atestado-images{margin-top:23px}.atestado-images h3{font:700 13px Manrope,sans-serif;margin:0 0 12px;color:#455149}.image-state{display:flex;align-items:center;flex-direction:column;gap:10px;background:#f6f8f6;border:1px solid #edf0ee;border-radius:8px;padding:20px 12px;text-align:center;font-size:11px;line-height:1.5;color:#758179;margin:0}.image-state p{margin:0}.image-state button{border:0;border-radius:6px;background:#28775e;color:white;padding:8px 12px;font-size:11px}.image-state .spinner{margin:0}.image-gallery{display:grid;gap:15px}.image-gallery figure{margin:0;min-width:0}.image-gallery img{display:block;width:100%;height:auto;border:1px solid #e9eeeb;border-radius:8px;background:#f6f8f6}.image-gallery figcaption{font-size:9px;color:#89958f;margin-top:7px;line-height:1.5}
.carousel-toolbar{display:flex;justify-content:space-between;gap:8px;align-items:center;margin-bottom:10px;font-size:10px;color:#87958d}.carousel-toolbar>div{display:flex;gap:5px}.carousel-toolbar button{display:grid;place-items:center;width:27px;height:27px;border:1px solid #e1e9e4;border-radius:6px;background:#fff;color:#48775e}.carousel-toolbar button:disabled{opacity:.35;cursor:default}.image-gallery{display:flex;overflow-x:auto;gap:12px;scroll-snap-type:x proximity;overscroll-behavior-x:contain;padding:2px 2px 10px}.image-gallery figure{flex:0 0 128px;scroll-snap-align:start}.thumbnail{display:block;padding:6px;width:128px;height:148px;border:1px solid #e1e9e4;border-radius:8px;background:#f6f8f6;cursor:zoom-in;transition:border-color .15s}.thumbnail:hover{border-color:#6d9f84}.thumbnail:focus-visible,.carousel-toolbar button:focus-visible{outline:2px solid #28775e;outline-offset:2px}.thumbnail img{width:100%;height:100%;object-fit:contain;border:0;border-radius:3px;background:transparent}.image-gallery .image-state{height:148px;padding:8px;font-size:9px}
</style>
