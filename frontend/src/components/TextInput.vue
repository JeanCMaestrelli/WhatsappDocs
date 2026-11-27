<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{ modelValue: string; uppercase?: boolean }>(), { uppercase: true })
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
const normalize = (value: string) => props.uppercase ? value.toLocaleUpperCase('pt-BR') : value
const displayValue = computed(() => normalize(props.modelValue))
let composing = false
function update(event: Event) {
  if (composing || (event as InputEvent).isComposing) return
  const input = event.target as HTMLInputElement
  const start = input.selectionStart
  const end = input.selectionEnd
  const before = input.value
  const value = normalize(before)
  input.value = value
  if (start !== null && end !== null) input.setSelectionRange(normalize(before.slice(0, start)).length, normalize(before.slice(0, end)).length)
  emit('update:modelValue', value)
}
function endComposition(event: Event) { composing = false; update(event) }
</script>

<template>
  <input type="text" :value="displayValue" :autocapitalize="uppercase ? 'characters' : 'off'" @input="update" @compositionstart="composing = true" @compositionend="endComposition" />
</template>
