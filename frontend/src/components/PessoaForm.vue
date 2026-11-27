<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { Plus, Trash2, UserRound, X } from 'lucide-vue-next'
import { atualizarPessoa, cadastrarPessoa } from '../api'
import type { Pessoa, PessoaCadastro } from '../types'
import { maskDigits } from '../utils/inputMasks'
import { normalizarCelular } from '../utils/celular'
import MaskedInput from './MaskedInput.vue'
import TextInput from './TextInput.vue'

const props = defineProps<{ pessoa?: Pessoa | null }>()
const editing = computed(() => Boolean(props.pessoa))
const emit = defineEmits<{ close: []; saved: [] }>()
const form = ref<HTMLFormElement | null>(null)
const nome = ref(props.pessoa?.nome ?? ''), cpf = ref(props.pessoa?.cpf ?? ''), matricula = ref(props.pessoa?.matricula ?? '')
const ativo = ref<boolean | null>(props.pessoa?.ativo ?? null)
const initialPhones = (props.pessoa?.celulares ?? []).filter(Boolean).map((value, index) => ({ id: index + 1, value: maskDigits(value, 'celular') }))
const phones = ref(initialPhones.length ? initialPhones : [{ id: 1, value: '' }])
let nextId = phones.value.length + 1
const saving = ref(false)
const error = ref('')
let previousFocus: HTMLElement | null = null
function close() { if (!saving.value) emit('close') }
function keyboard(event: KeyboardEvent) {
  if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation() }
  if (event.key === 'Tab') {
    const elements = form.value?.querySelectorAll<HTMLElement>('input:not(:disabled), select:not(:disabled), button:not(:disabled)')
    if (!elements?.length) return
    const first = elements[0], last = elements[elements.length - 1]
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
    if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
  }
}
async function submit() {
  if (saving.value) return
  error.value = ''
  if (!nome.value.trim() || nome.value.trim().length > 150) { error.value = 'Informe o nome com até 150 caracteres.'; return }
  const cpfDigits = cpf.value.replace(/\D/g, '')
  if (cpfDigits.length !== 11) { error.value = 'Informe o CPF com 11 dígitos.'; return }
  if (!matricula.value.trim() || matricula.value.trim().length > 20) { error.value = 'Informe a matrícula com até 20 caracteres.'; return }
  if (editing.value && ativo.value === null) { error.value = 'Informe se a pessoa está ativa.'; return }
  const filled = phones.value.filter(p => p.value.trim())
  if (!filled.length) { error.value = 'Informe ao menos um número de celular com DDD.'; return }
  const normalized = filled.map(p => normalizarCelular(p.value))
  if (normalized.some(value => value === null)) {
    error.value = 'Informe um celular válido com DDD e nono dígito. Exemplo: (41) 99798-8434.'; return
  }
  const numbers = normalized.filter((value): value is string => value !== null)
  if (new Set(numbers).size !== numbers.length) { error.value = 'Há celulares repetidos. Remova os números duplicados.'; return }
  saving.value = true
  try {
    const payload: PessoaCadastro = { nome: nome.value.trim().toLocaleUpperCase('pt-BR'), cpf: cpfDigits, matricula: matricula.value.trim(), pessoaCelulares: numbers.map(celular => ({ celular })) }
    if (props.pessoa && ativo.value !== null) await atualizarPessoa({ ...payload, id: props.pessoa.id, ativo: ativo.value })
    else await cadastrarPessoa(payload)
    emit('saved')
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Erro de comunicação. Tente novamente.'
  } finally { saving.value = false }
}
onMounted(async () => { previousFocus = document.activeElement as HTMLElement | null; await nextTick(); form.value?.querySelector<HTMLInputElement>('#pessoa-nome')?.focus() })
onBeforeUnmount(() => previousFocus?.focus())
</script>

<template>
  <Teleport to="body"><div class="person-form-backdrop" @keydown="keyboard">
    <form ref="form" class="person-form" role="dialog" aria-modal="true" aria-labelledby="person-form-title" :aria-busy="saving" @submit.prevent="submit">
      <header><div><span class="person-form-icon"><UserRound :size="20" /></span><h2 id="person-form-title">{{ editing ? 'Editar pessoa' : 'Nova pessoa' }}</h2></div><button type="button" class="form-icon-button" aria-label="Fechar cadastro" :disabled="saving" @click="close"><X :size="19" /></button></header>
      <div class="person-form-body"><p class="person-form-intro">Preencha os dados da pessoa e seus celulares de contato.</p>
        <fieldset :disabled="saving"><legend class="filter-label">Dados da pessoa</legend>
          <label for="pessoa-nome">Nome completo <span>*</span><TextInput id="pessoa-nome" v-model="nome" autocomplete="name" required maxlength="150" /></label>
          <div class="person-form-columns"><label for="pessoa-cpf">CPF <span>*</span><MaskedInput id="pessoa-cpf" v-model="cpf" mask="cpf" autocomplete="off" required /></label><label for="pessoa-matricula">Matrícula <span>*</span><input id="pessoa-matricula" v-model="matricula" required maxlength="20" /></label></div>
          <label v-if="editing" for="pessoa-ativo" class="person-situation">Ativo <span>*</span><select id="pessoa-ativo" v-model="ativo" required><option :value="null" disabled>Selecione</option><option :value="true">Sim</option><option :value="false">Não</option></select></label>
          <div class="phones-heading"><h3>Celulares <small>Ao menos um obrigatório</small></h3><button type="button" class="add-phone" @click="phones.push({ id: nextId++, value: '' })"><Plus :size="14" />Adicionar celular</button></div>
          <p class="phone-help">Informe DDD e número. Ao salvar, adicionaremos o DDI 55 e o nono dígito, caso estejam ausentes.</p>
          <div v-for="(phone, index) in phones" :key="phone.id" class="phone-input-row"><label :for="'pessoa-phone-' + phone.id">Celular {{ index + 1 }}<MaskedInput :id="'pessoa-phone-' + phone.id" v-model="phone.value" mask="celular" autocomplete="tel" :required="index === 0 && !phones.some(p => p.value.trim())" /></label><button type="button" class="form-icon-button" :disabled="phones.length === 1" :aria-label="'Remover celular ' + (index + 1)" @click="phones = phones.filter(p => p.id !== phone.id)"><Trash2 :size="17" /></button></div>
        </fieldset><p v-if="error" class="person-form-error" role="alert">{{ error }}</p>
      </div>
      <div class="person-form-actions"><button type="button" :disabled="saving" class="cancel-person" @click="close">Cancelar</button><button type="submit" class="save-person" :disabled="saving">{{ saving ? 'Salvando…' : editing ? 'Salvar alterações' : 'Cadastrar pessoa' }}</button></div>
    </form>
  </div></Teleport>
</template>

<style scoped>
.person-form-backdrop{position:fixed;inset:0;background:#14271f88;backdrop-filter:blur(3px);z-index:45;display:grid;place-items:center;padding:20px}.person-form{width:min(540px,100%);max-height:calc(100dvh - 40px);background:#fff;border-radius:13px;box-shadow:0 20px 70px #0003;display:flex;flex-direction:column;overflow:hidden}.person-form header{display:flex;justify-content:space-between;align-items:center;padding:18px 22px;border-bottom:1px solid #e9eeeb;flex-shrink:0}.person-form header>div{display:flex;align-items:center;gap:10px}.person-form h2{font:700 17px Manrope,sans-serif;margin:0;color:#334a3c}.person-form-icon{display:grid;place-items:center;width:34px;height:34px;border-radius:9px;background:#eaf4ef;color:#28775e}.person-form-body{overflow:auto;padding:20px 22px}.person-form-intro{margin:0 0 20px;color:#85938b;font-size:11px}.person-form fieldset{margin:0;padding:0;border:0;min-width:0}.person-form label{display:block;font-size:11px;color:#56675c;font-weight:500}.person-form label>span{color:#a76953}.person-form input{display:block;width:100%;margin-top:6px;border:1px solid #dde7e0;border-radius:7px;padding:10px 11px;font-size:12px;background:#fff;color:#334a3c}.person-form input:focus{outline:2px solid #a0c8b0;outline-offset:1px}.person-form input::placeholder{color:#a4afa8}.person-form-columns{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:16px}.phones-heading{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:25px}.phones-heading h3{font-size:12px;margin:0;color:#4a6052}.phones-heading small{font-weight:400;font-size:9px;color:#9aa69e;margin-left:6px}.add-phone{display:flex;align-items:center;gap:5px;padding:6px 0;border:0;background:none;color:#28775e;font-size:10px}.phone-help{font-size:10px;color:#8a998f;line-height:1.5;margin:5px 0 13px}.phone-input-row{display:flex;align-items:flex-end;gap:8px;margin-top:11px}.phone-input-row label{flex:1;min-width:0}.form-icon-button{display:grid;place-items:center;border:0;border-radius:6px;background:transparent;color:#89988e;padding:9px}.phone-input-row .form-icon-button{height:37px}.person-form-actions{display:flex;justify-content:flex-end;gap:9px;padding:15px 22px;border-top:1px solid #e9eeeb;flex-shrink:0}.person-form-actions button{padding:10px 15px;border-radius:7px;font-size:11px}.cancel-person{background:#fff;border:1px solid #dfe7e1;color:#64786b}.save-person{background:#28775e;border:1px solid #28775e;color:#fff}.person-form button:disabled{opacity:.55;cursor:default}.person-form button:focus-visible{outline:2px solid #28775e;outline-offset:2px}.person-form-error{background:#fdf0ed;color:#a84432;font-size:11px;line-height:1.5;padding:12px;border-radius:7px;margin:16px 0 0}@media(max-width:550px){.person-form-backdrop{padding:10px}.person-form{max-height:calc(100dvh - 20px)}.person-form header,.person-form-body,.person-form-actions{padding:16px}.person-form-columns{grid-template-columns:1fr;gap:14px}.phones-heading h3{font-size:11px}}
.person-situation{margin-top:16px}.person-situation select{display:block;width:100%;margin-top:6px;border:1px solid #dde7e0;border-radius:7px;padding:10px 11px;font-size:12px;color:#334a3c;background:#fff}.person-situation select:focus-visible{outline:2px solid #a0c8b0;outline-offset:1px}
</style>
