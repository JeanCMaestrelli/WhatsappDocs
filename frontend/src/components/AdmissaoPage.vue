<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ClipboardCheck, Eye, RefreshCw } from 'lucide-vue-next'
import { listarAdmissoes, situacaoAdmissao, type Admissao } from '../services/admissao'
import { celularBR, dataHoraBR } from '../formatters'
import Pagination from './Pagination.vue'
import AdmissaoConferencia from './AdmissaoConferencia.vue'

const props = defineProps<{ query: string }>()
const registros = ref<Admissao[]>([]), loading = ref(true), error = ref(''), success = ref('')
const status = ref('todos'), integrado = ref('todos'), page = ref(1), pageSize = ref(12)
const selected = ref<number | null>(null)
let controller: AbortController | null = null
const filtered = computed(() => {
  const q = props.query.trim().toLocaleLowerCase('pt-BR')
  const digits = q.replace(/\D/g, '')
  return registros.value.filter(a => (status.value === 'todos' || (status.value === 'cancelado' ? a.processoStatus === 'cancelado' : a.status === status.value && a.processoStatus !== 'cancelado'))
    && (integrado.value === 'todos' || a.integrado === (integrado.value === 'sim'))
    && (!q || [a.nome, a.pessoaNome, a.cpf, a.celular, String(a.id)].some(v => v?.toLocaleLowerCase('pt-BR').includes(q))
      || (digits.length >= 3 && [a.cpf, a.celular].some(v => v?.includes(digits)))))
})
const paged = computed(() => filtered.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value))
const aguardando = computed(() => registros.value.filter(a => a.status === 'aguardando_conferencia' && a.processoStatus !== 'cancelado').length)
const conferidos = computed(() => registros.value.filter(a => a.status === 'conferido').length)
watch([() => props.query, status, integrado, pageSize], () => { page.value = 1 })
watch(() => filtered.value.length, n => { page.value = Math.min(page.value, Math.max(1, Math.ceil(n / pageSize.value))) })
async function load() {
  controller?.abort(); const req = new AbortController(); controller = req
  loading.value = true; error.value = ''
  try { const data = await listarAdmissoes(req.signal); if (!req.signal.aborted) registros.value = data }
  catch (e) { if (!req.signal.aborted) error.value = e instanceof Error ? e.message : 'Não foi possível carregar as admissões.' }
  finally { if (!req.signal.aborted) loading.value = false }
}
function saved(confirmado: boolean) {
  success.value = confirmado ? 'Conferência confirmada. A solicitação está disponível para integração.' : 'Correções salvas com sucesso.'
  void load()
}
onMounted(load)
onBeforeUnmount(() => controller?.abort())
</script>

<template>
  <main id="admissao" class="content">
    <div class="page-title"><div><div class="overline"><i></i>GESTÃO DE DOCUMENTOS</div><h1>Admissão</h1><p>Acompanhe a coleta e confira os dados recebidos pelo WhatsApp.</p></div></div>
    <p v-if="success" class="ad-success" role="status">{{ success }}</p>
    <section class="summary ad-summary" aria-label="Resumo das admissões">
      <div v-for="metric in [{ nome: 'SOLICITAÇÕES', valor: registros.length }, { nome: 'AGUARDANDO CONFERÊNCIA', valor: aguardando }, { nome: 'CONFERIDAS', valor: conferidos }]" :key="metric.nome" class="summary-metric"><div class="sum-icon"><ClipboardCheck :size="18" /></div><div><small>{{ metric.nome }}</small><b>{{ metric.valor }}</b></div></div>
    </section>
    <section class="list"><div class="list-head"><div><h2>Solicitações <small>{{ filtered.length }}</small></h2><p>Dados do titular, documentos e andamento da conferência</p></div><button class="ad-button" :disabled="loading" @click="load"><RefreshCw :size="14" />Atualizar</button></div>
      <Pagination v-if="!loading && !error" v-model:page="page" v-model:page-size="pageSize" :total="filtered.length" entity-label="solicitações"><template #filters>
        <label>Situação <select v-model="status"><option value="todos">Todas</option><option value="aguardando_documentos">Recebendo documentos</option><option value="aguardando_conferencia">Aguardando conferência</option><option value="conferido">Conferido</option><option value="cancelado">Cancelado</option></select></label>
        <label>Integrado <select v-model="integrado"><option value="todos">Todos</option><option value="sim">Sim</option><option value="nao">Não</option></select></label>
      </template></Pagination>
      <div v-if="loading" class="state" role="status"><div class="spinner"></div><b>Carregando admissões</b></div>
      <div v-else-if="error" class="state" role="alert"><b>Não foi possível carregar</b><p>{{ error }}</p><button @click="load">Tentar novamente</button></div>
      <div v-else-if="!filtered.length" class="state"><div class="state-icon"><ClipboardCheck :size="24" /></div><b>Nenhuma solicitação encontrada</b><p>{{ registros.length ? 'Ajuste a busca e os filtros.' : 'As solicitações aparecerão aqui quando a coleta de documentos começar no WhatsApp.' }}</p></div>
      <div v-else class="ad-scroll"><table class="ad-table"><thead><tr><th>Solicitação / Pessoa</th><th>Celular</th><th>Recebida em</th><th>Situação</th><th>Integrado</th><th>Ações</th></tr></thead><tbody>
        <tr v-for="item in paged" :key="item.id"><td><small>#{{ item.id }}</small><strong>{{ item.nome || item.pessoaNome || 'Nome ainda não identificado' }}</strong></td><td>{{ celularBR(item.celular) }}</td><td>{{ dataHoraBR(item.criadoEm) }}</td><td><span class="ad-status" :class="{ done: item.status === 'conferido', pending: item.status === 'aguardando_conferencia' }">{{ situacaoAdmissao(item) }}</span></td><td>{{ item.integrado ? 'Sim' : 'Não' }}</td><td><button class="ad-button" :aria-label="'Conferir solicitação ' + item.id" @click="selected = item.id; success = ''"><Eye :size="15" />{{ item.status === 'conferido' || item.processoStatus === 'cancelado' ? 'Visualizar' : 'Conferir' }}</button></td></tr>
      </tbody></table></div>
    </section>
    <AdmissaoConferencia v-if="selected !== null" :id="selected" @close="selected = null" @saved="saved" />
  </main>
</template>

<style scoped>
.ad-summary{display:flex;gap:35px;flex-wrap:wrap}.ad-summary .summary-metric{flex:1;min-width:150px}.ad-button{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:8px 11px;border:1px solid #dfe9e3;background:#fff;color:#28775e;border-radius:7px;font-size:11px;white-space:nowrap}.ad-button:disabled{opacity:.5}.ad-button:focus-visible{outline:2px solid #28775e;outline-offset:2px}.ad-scroll{overflow:auto;min-height:0;flex:1}.ad-table{width:100%;border-collapse:collapse;font-size:11px;text-align:left}.ad-table th{position:sticky;top:0;background:#f5f8f6;padding:13px;color:#85978c;font-size:10px;z-index:1}.ad-table td{padding:16px 13px;border-bottom:1px solid #edf1ee;white-space:nowrap}.ad-table td:first-child{min-width:180px;white-space:normal}.ad-table strong{display:block;font-weight:600;margin-top:4px}.ad-table small{color:#87948b}.ad-status{display:inline-block;padding:6px 9px;border-radius:12px;background:#f0f2f4;color:#687881;font-size:10px}.ad-status.pending{color:#9b681f;background:#fff4df}.ad-status.done{color:#28775e;background:#eaf5ee}.ad-success{margin:0 0 16px;padding:12px;background:#eaf5ee;color:#28775e;border:1px solid #d9eadf;border-radius:7px;font-size:12px}:deep(.pagination-info){flex-wrap:wrap;row-gap:9px}:deep(.pagination){gap:10px;flex-wrap:wrap}@media(max-width:750px){.ad-summary{gap:15px}.ad-table td,.ad-table th{padding:11px}.ad-summary .summary-metric{min-width:120px}}
</style>
