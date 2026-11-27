<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Pencil, Phone, Plus, RefreshCw, Trash2, Users, UserRound } from 'lucide-vue-next'
import { listarPessoas } from '../api'
import type { Pessoa } from '../types'
import { celularBR, dataHoraBR, vazio } from '../formatters'
import Pagination from './Pagination.vue'
import PessoaForm from './PessoaForm.vue'
import PessoaDeleteDialog from './PessoaDeleteDialog.vue'

const props = defineProps<{ query: string }>()
const pessoas = ref<Pessoa[]>([])
const loading = ref(true)
const error = ref('')
const formOpen = ref(false)
const editingPessoa = ref<Pessoa | null>(null)
const deletingPessoa = ref<Pessoa | null>(null)
async function deleted() { deletingPessoa.value = null; success.value = 'Pessoa excluída com sucesso.'; await load() }
function openEdit(pessoa: Pessoa) { editingPessoa.value = pessoa; success.value = ''; formOpen.value = true }
const success = ref('')
async function saved() { formOpen.value = false; success.value = editingPessoa.value ? 'Pessoa atualizada com sucesso.' : 'Pessoa cadastrada com sucesso.'; editingPessoa.value = null; await load() }
const page = ref(1)
const pageSize = ref(12)
const ativoFilter = ref('all')
const hasFilters = computed(() => Boolean(props.query.trim()) || ativoFilter.value !== 'all')
let controller: AbortController | undefined
const celulares = (p: Pessoa) => (p.celulares ?? []).filter(c => typeof c === 'string' && c.trim())
const filtered = computed(() => {
  const query = props.query.trim().toLocaleLowerCase('pt-BR')
  const digits = query.replace(/\D/g, '')
  return pessoas.value.filter(p => {
    const matchesAtivo = ativoFilter.value === 'all' || p.ativo === (ativoFilter.value === 'true')
    const matchesQuery = !query || p.nome?.toLocaleLowerCase('pt-BR').includes(query) || celulares(p).some(c => c.toLocaleLowerCase('pt-BR').includes(query) || (digits && c.replace(/\D/g, '').includes(digits)))
    return matchesAtivo && matchesQuery
  })
})
const paged = computed(() => filtered.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value))
watch([() => props.query, pageSize, ativoFilter], () => { page.value = 1 })
watch(() => filtered.value.length, total => { page.value = Math.min(page.value, Math.max(1, Math.ceil(total / pageSize.value))) })
async function load() {
  controller?.abort()
  const request = new AbortController()
  controller = request
  loading.value = true; error.value = ''
  try { const data = await listarPessoas(request.signal); if (!request.signal.aborted) pessoas.value = data }
  catch (e) { if (!request.signal.aborted) error.value = e instanceof Error ? e.message : 'Erro de comunicação com o servidor.' }
  finally { if (!request.signal.aborted) loading.value = false }
}
onMounted(load)
onBeforeUnmount(() => controller?.abort())
</script>

<template>
  <main id="pessoas" class="content">
    <div class="page-title"><div><div class="overline"><i></i>CADASTROS</div><h1>Cadastro de Pessoas</h1><p>Consulte as pessoas cadastradas e seus celulares de contato.</p></div><button class="new-person" @click="editingPessoa = null; formOpen = true; success = ''"><Plus :size="15" />Nova pessoa</button></div>
    <p v-if="success" class="people-success" role="status">{{ success }}</p>
    <section class="summary people-summary" aria-label="Resumo de pessoas"><div class="summary-metric"><div class="sum-icon"><Users :size="18" /></div><div><small>PESSOAS CADASTRADAS</small><b>{{ pessoas.length }}</b></div></div></section>
    <section class="list"><div class="list-head"><div><h2>Pessoas <small>{{ filtered.length }}</small></h2><p>Pessoas e seus respectivos celulares</p></div><button class="people-refresh" :disabled="loading" @click="load"><RefreshCw :size="14" />Atualizar</button></div>
      <Pagination v-if="!loading && !error" v-model:page="page" v-model:page-size="pageSize" :total="filtered.length" entity-label="pessoas"><template #filters><label for="pessoas-ativo-filter">Ativo <select id="pessoas-ativo-filter" v-model="ativoFilter"><option value="all">Todos</option><option value="true">Sim</option><option value="false">Não</option></select></label></template></Pagination>
      <div v-if="loading" class="state" role="status"><div class="spinner"></div><b>Carregando pessoas</b><p>Consultando os cadastros no servidor.</p></div>
      <div v-else-if="error" class="state" role="alert"><div class="state-icon error-icon">!</div><b>Não foi possível carregar as pessoas</b><p>{{ error }}</p><button @click="load">Tentar novamente</button></div>
      <div v-else-if="!filtered.length" class="state"><div class="state-icon"><Users :size="22" /></div><b>{{ hasFilters ? 'Nenhuma pessoa encontrada' : 'Nenhuma pessoa cadastrada' }}</b><p>{{ hasFilters ? 'Ajuste a busca ou o filtro Ativo para encontrar outras pessoas.' : 'Os cadastros aparecerão aqui quando estiverem disponíveis.' }}</p></div>
      <div v-else class="people-scroll" :key="page + '-' + pageSize"><table class="people-table"><thead><tr><th scope="col">Pessoa</th><th scope="col">Celulares</th><th scope="col">Data de criação</th><th scope="col">Ativo</th><th scope="col">Ações</th></tr></thead><tbody><tr v-for="pessoa in paged" :key="pessoa.id"><td data-label="Pessoa"><div class="person-name"><span class="person-icon"><UserRound :size="17" /></span><strong>{{ vazio(pessoa.nome) }}</strong></div></td><td data-label="Celulares"><div v-if="celulares(pessoa).length" class="person-phones"><span v-for="(celular, index) in celulares(pessoa)" :key="index" class="phone-badge"><Phone :size="12" />{{ celularBR(celular) }}</span></div><span v-else class="no-phone">Nenhum celular informado</span></td><td data-label="Data de criação"><span class="person-created">{{ dataHoraBR(pessoa.datacreated) }}</span></td><td data-label="Ativo"><span class="person-active" :class="{ 'is-active': pessoa.ativo === true, 'is-inactive': pessoa.ativo === false }">{{ pessoa.ativo === true ? 'Sim' : pessoa.ativo === false ? 'Não' : '—' }}</span></td><td data-label="Ações"><div class="person-actions"><button type="button" class="edit-person" :title="'Editar pessoa ' + vazio(pessoa.nome)" :aria-label="'Editar pessoa ' + vazio(pessoa.nome)" @click="openEdit(pessoa)"><Pencil :size="15" /></button><button type="button" class="delete-person" :aria-label="'Excluir pessoa ' + vazio(pessoa.nome)" :title="'Excluir pessoa ' + vazio(pessoa.nome)" @click="deletingPessoa = pessoa; success = ''"><Trash2 :size="15" /></button></div></td></tr></tbody></table></div>
    </section>
    <PessoaForm v-if="formOpen" :pessoa="editingPessoa" @close="formOpen = false; editingPessoa = null" @saved="saved" />
    <PessoaDeleteDialog v-if="deletingPessoa" :pessoa="deletingPessoa" @close="deletingPessoa = null" @deleted="deleted" />
  </main>
</template>

<style scoped>
.people-summary{grid-template-columns:repeat(2,minmax(0,1fr))}.people-refresh{display:flex;align-items:center;gap:7px;border:1px solid #e1e9e4;border-radius:6px;background:#fff;color:#527461;padding:7px 10px;font-size:10px}.people-refresh:disabled{opacity:.5;cursor:default}.people-refresh:focus-visible{outline:2px solid #28775e;outline-offset:2px}.people-scroll{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain}.people-table{width:100%;border-collapse:collapse;text-align:left;font-size:11px}.people-table th{position:sticky;top:0;background:#f7faf8;color:#8b9890;font-size:9px;font-weight:600;letter-spacing:.5px;padding:12px 14px;z-index:1}.people-table td{padding:15px 14px;border-bottom:1px solid #edf1ee;vertical-align:middle}.people-table th:first-child{width:48%}.person-name{display:flex;align-items:center;gap:10px}.person-name strong{font-size:11px;font-weight:600;color:#455149;overflow-wrap:anywhere}.person-icon{display:grid;place-items:center;width:32px;height:32px;border-radius:9px;background:#eef6f1;color:#65917a;flex-shrink:0}.person-phones{display:flex;gap:6px;flex-wrap:wrap}.phone-badge{display:inline-flex;align-items:center;gap:6px;background:#f1f6f3;color:#527560;border-radius:6px;padding:7px 9px;font-size:10px;white-space:nowrap}.no-phone{color:#98a29b;font-size:10px}@media(max-width:700px){.people-summary small{font-size:7px}}@media(max-width:550px){.people-table thead{display:none}.people-table,.people-table tbody,.people-table tr,.people-table td{display:block;width:100%}.people-table tr{border:1px solid #e9eeeb;border-radius:8px;margin-bottom:10px;padding:3px 0}.people-table td{border:0;padding:10px 12px}.people-table td::before{content:attr(data-label);display:block;font-size:8px;color:#929d96;margin-bottom:6px}.person-icon{display:none}.phone-badge{font-size:10px}.people-table td+td{padding-top:0}}
.new-person{display:flex;align-items:center;gap:6px;padding:9px 12px;background:#28775e;color:#fff;border:0;border-radius:7px;font-size:10px;white-space:nowrap}.new-person:focus-visible{outline:2px solid #28775e;outline-offset:2px}.people-success{background:#eaf4ef;color:#28775e;border:1px solid #d4e7dc;border-radius:7px;padding:11px 13px;font-size:11px;margin:0 0 16px;flex-shrink:0}.page-title{gap:10px;flex-wrap:wrap}
.people-table th:first-child{width:40%}.person-created{font-size:10px;color:#7c8b82;white-space:nowrap}
.person-active{display:inline-block;font-size:10px;color:#8a988f;padding:5px 9px;border-radius:12px;white-space:nowrap}.person-active.is-active{color:#28775e;background:#eaf4ef}.person-active.is-inactive{color:#6c7580;background:#f0f2f4}
.edit-person{display:inline-flex;align-items:center;gap:5px;border:1px solid #dfe9e3;border-radius:6px;background:#fff;padding:7px 9px;color:#28775e;font-size:10px;white-space:nowrap}.edit-person:hover{background:#edf6f0}.edit-person:focus-visible{outline:2px solid #28775e;outline-offset:2px}
:deep(.pagination-info){flex-wrap:wrap;row-gap:8px}
.person-actions{display:flex;align-items:center;gap:6px}.person-actions button{display:grid;place-items:center;width:31px;height:31px;padding:0;flex-shrink:0}.delete-person{border:1px solid #f1d8d8;border-radius:6px;background:#fff;color:#b02c2c}.delete-person:hover{background:#fdecec}.delete-person:focus-visible{outline:2px solid #b02c2c;outline-offset:2px}
</style>
