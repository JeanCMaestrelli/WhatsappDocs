<script setup lang="ts">
import { computed } from 'vue'
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'

const props = withDefaults(defineProps<{ page: number; pageSize: number; total: number; entityLabel?: string }>(), { entityLabel: 'atestados' })
const emit = defineEmits<{ 'update:page': [value: number]; 'update:pageSize': [value: number] }>()
const pages = computed(() => Math.max(1, Math.ceil(props.total / props.pageSize)))
const start = computed(() => props.total ? (props.page - 1) * props.pageSize + 1 : 0)
const end = computed(() => Math.min(props.page * props.pageSize, props.total))
const visiblePages = computed(() => {
  const first = Math.max(1, Math.min(props.page - 2, pages.value - 4))
  return Array.from({ length: Math.min(5, pages.value) }, (_, i) => first + i)
})
function selectPage(value: number) {
  if (value >= 1 && value <= pages.value) emit('update:page', value)
}
function selectSize(event: Event) {
  emit('update:pageSize', Number((event.target as HTMLSelectElement).value))
  emit('update:page', 1)
}
</script>

<template>
  <nav class="pagination" :aria-label="'Paginação: ' + entityLabel">
    <div class="pagination-info"><span aria-live="polite">{{ start }}–{{ end }} de <b>{{ total }}</b> {{ entityLabel }}</span><label>Por página <select :value="pageSize" @change="selectSize"><option :value="6">6</option><option :value="12">12</option><option :value="24">24</option><option :value="48">48</option></select></label><slot name="filters" /></div>
    <div class="pagination-controls">
      <button :disabled="page <= 1" aria-label="Página anterior" @click="selectPage(page - 1)"><ChevronLeft :size="15" /></button>
      <button v-if="visiblePages[0] > 1" aria-label="Ir para a primeira página" @click="selectPage(1)">1</button><span v-if="visiblePages[0] > 2" class="pagination-ellipsis">…</span>
      <button v-for="number in visiblePages" :key="number" :class="{ current: number === page }" :aria-current="number === page ? 'page' : undefined" :aria-label="'Ir para a página ' + number" @click="selectPage(number)">{{ number }}</button>
      <span v-if="visiblePages[visiblePages.length - 1] < pages - 1" class="pagination-ellipsis">…</span><button v-if="visiblePages[visiblePages.length - 1] < pages" aria-label="Ir para a última página" @click="selectPage(pages)">{{ pages }}</button>
      <button :disabled="page >= pages" aria-label="Próxima página" @click="selectPage(page + 1)"><ChevronRight :size="15" /></button>
    </div>
  </nav>
</template>
