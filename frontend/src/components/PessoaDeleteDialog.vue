<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { Trash2 } from 'lucide-vue-next'
import type { Pessoa } from '../types'
import { excluirPessoa } from '../api'
import { vazio } from '../formatters'

const props = defineProps<{ pessoa: Pessoa }>()
const emit = defineEmits<{ close: []; deleted: [] }>()
const dialog = ref<HTMLElement | null>(null)
const busy = ref(false)
const error = ref('')
let previousFocus: HTMLElement | null = null
function close() { if (!busy.value) emit('close') }
async function confirm() {
  if (busy.value) return
  busy.value = true; error.value = ''
  try { await excluirPessoa(props.pessoa.id); emit('deleted') }
  catch (e) { error.value = e instanceof Error ? e.message : 'Não foi possível excluir a pessoa.' }
  finally { busy.value = false }
}
function keyboard(event: KeyboardEvent) {
  if (event.key === 'Escape') { event.preventDefault(); close() }
  if (event.key === 'Tab') {
    const buttons = dialog.value?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')
    if (!buttons?.length) return
    if (event.shiftKey && document.activeElement === buttons[0]) { event.preventDefault(); buttons[buttons.length - 1].focus() }
    else if (!event.shiftKey && document.activeElement === buttons[buttons.length - 1]) { event.preventDefault(); buttons[0].focus() }
  }
}
onMounted(async () => { previousFocus = document.activeElement as HTMLElement | null; await nextTick(); dialog.value?.querySelector<HTMLButtonElement>('.cancel-delete')?.focus() })
onBeforeUnmount(() => { if (previousFocus?.isConnected) previousFocus.focus() })
</script>

<template>
  <Teleport to="body"><div class="delete-backdrop" @click.self="close" @keydown="keyboard"><section ref="dialog" class="delete-dialog" role="alertdialog" aria-modal="true" aria-labelledby="delete-person-title" aria-describedby="delete-person-description" :aria-busy="busy">
    <div class="delete-symbol"><Trash2 :size="23" /></div><h2 id="delete-person-title">Excluir pessoa</h2><p id="delete-person-description">Deseja excluir o cadastro de <strong>{{ vazio(pessoa.nome) }}</strong> e seus celulares vinculados?</p>
    <p v-if="error" class="delete-error" role="alert">{{ error }}</p>
    <div class="delete-buttons"><button type="button" class="cancel-delete" :disabled="busy" @click="close">Cancelar</button><button type="button" class="confirm-delete" :disabled="busy" @click="confirm">{{ busy ? 'Excluindo…' : 'Excluir pessoa' }}</button></div>
  </section></div></Teleport>
</template>

<style scoped>
.delete-backdrop{position:fixed;inset:0;z-index:45;background:#14271f88;backdrop-filter:blur(3px);display:grid;place-items:center;padding:18px}.delete-dialog{width:min(420px,100%);max-height:calc(100dvh - 36px);overflow:auto;background:#fff;border-radius:12px;padding:25px;box-shadow:0 20px 70px #0003}.delete-symbol{display:grid;place-items:center;width:44px;height:44px;background:#fdecec;color:#b02c2c;border-radius:12px;margin-bottom:15px}.delete-dialog h2{font:700 18px Manrope,sans-serif;margin:0 0 10px;color:#35473d}.delete-dialog p{font-size:12px;line-height:1.6;color:#819087;margin:0}.delete-dialog strong{color:#4b5c52;overflow-wrap:anywhere}.delete-buttons{display:flex;justify-content:flex-end;gap:9px;margin-top:23px}.delete-buttons button{border-radius:7px;padding:10px 13px;font-size:11px}.cancel-delete{border:1px solid #dfe7e1;background:#fff;color:#64786b}.confirm-delete{border:1px solid #b02c2c;background:#b02c2c;color:white}.delete-buttons button:disabled{opacity:.55;cursor:default}.delete-buttons button:focus-visible{outline:2px solid #28775e;outline-offset:2px}.delete-dialog .delete-error{margin-top:15px;border-radius:7px;background:#fdf0ed;color:#a84432;padding:11px;font-size:11px}
</style>
