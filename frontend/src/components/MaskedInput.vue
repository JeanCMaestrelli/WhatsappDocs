<script setup lang="ts">
import { computed } from 'vue'
import { caretAfterDigits, formatInputMask, maskDigits } from '../utils/inputMasks'
import type { InputMask } from '../utils/inputMasks'

const props = defineProps<{ modelValue: string; mask: InputMask }>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
const formatted = computed(() => formatInputMask(props.modelValue, props.mask))
function update(input: HTMLInputElement, value: string, digitsBeforeCaret: number) {
  const digits = maskDigits(value, props.mask)
  const masked = formatInputMask(digits, props.mask)
  input.value = masked
  const caret = caretAfterDigits(masked, digitsBeforeCaret)
  input.setSelectionRange(caret, caret)
  emit('update:modelValue', digits)
}
function onInput(event: Event) {
  const input = event.target as HTMLInputElement
  const digitsBeforeCaret = input.value.slice(0, input.selectionStart ?? input.value.length).replace(/\D/g, '').length
  update(input, input.value, digitsBeforeCaret)
}
function onPaste(event: ClipboardEvent) {
  if (!event.clipboardData) return
  event.preventDefault()
  const input = event.target as HTMLInputElement
  const start = input.selectionStart ?? 0
  const end = input.selectionEnd ?? start
  const pasted = maskDigits(event.clipboardData.getData('text'), props.mask)
  const before = input.value.slice(0, start)
  const value = before + pasted + input.value.slice(end)
  update(input, value, before.replace(/\D/g, '').length + pasted.length)
}
function onBeforeInput(event: Event) {
  const editing = event as InputEvent
  if (!['deleteContentBackward', 'deleteContentForward'].includes(editing.inputType)) return
  const input = event.target as HTMLInputElement
  const start = input.selectionStart ?? 0
  if (start !== input.selectionEnd) return
  const backward = editing.inputType === 'deleteContentBackward'
  const adjacent = backward ? start - 1 : start
  if (adjacent < 0 || adjacent >= input.value.length || /\d/.test(input.value[adjacent])) return
  let index = adjacent
  while (index >= 0 && index < input.value.length && !/\d/.test(input.value[index])) index += backward ? -1 : 1
  if (index < 0 || index >= input.value.length) return
  editing.preventDefault()
  const remaining = input.value.slice(0, index) + input.value.slice(index + 1)
  const count = input.value.slice(0, backward ? index : start).replace(/\D/g, '').length
  update(input, remaining, count)
}
</script>

<template>
  <input :type="mask === 'celular' ? 'tel' : 'text'" :inputmode="mask === 'cpf' ? 'numeric' : 'tel'" :value="formatted" :maxlength="mask === 'cpf' ? 14 : 15" :placeholder="mask === 'cpf' ? '000.000.000-00' : '(41) 99999-9999'" @beforeinput="onBeforeInput" @input="onInput" @paste="onPaste" />
</template>
