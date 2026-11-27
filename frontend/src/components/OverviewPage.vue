<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { ArrowRight, CheckCircle2, ClipboardCheck, Clock3, FileText, RefreshCw, TriangleAlert, Users } from 'lucide-vue-next'
import { listarPessoas } from '../api'
import { useAtestados } from '../composables/useAtestados'
import { listarAdmissoes, situacaoAdmissao, type Admissao } from '../services/admissao'
import { dataHoraBR, statusDescricao } from '../formatters'
import type { Pessoa } from '../types'

const props = defineProps<{ whatsappState: string }>()
const emit = defineEmits<{ navigate: [event: MouseEvent, hash: string]; manageWhatsApp: [] }>()
const { records: atestados, loading: loadingAtestados, error: errorAtestados, refreshError, load: loadAtestados } = useAtestados(ref(true))
const admissoes = ref<Admissao[] | null>(null), pessoas = ref<Pessoa[] | null>(null)
const updating = ref(false), errorAdmissoes = ref(''), errorPessoas = ref('')
let request: AbortController | null = null
let timer: ReturnType<typeof setTimeout> | undefined
let mounted = false
async function loadSummary() {
  if (!mounted || document.hidden || request) return
  clearTimeout(timer)
  const controller = new AbortController(); request = controller; updating.value = true
  const timeout = setTimeout(() => controller.abort(), 20000)
  try {
    const results = await Promise.allSettled([listarAdmissoes(controller.signal), listarPessoas(controller.signal)])
    if (request !== controller) return
    if (results[0].status === 'fulfilled') { admissoes.value = results[0].value; errorAdmissoes.value = '' }
    else errorAdmissoes.value = admissoes.value ? 'Admissões: não foi possível atualizar. Exibindo a última consulta.' : 'Não foi possível carregar o resumo de admissões.'
    if (results[1].status === 'fulfilled') { pessoas.value = results[1].value; errorPessoas.value = '' }
    else errorPessoas.value = pessoas.value ? 'Pessoas: não foi possível atualizar. Exibindo a última consulta.' : 'Não foi possível carregar o resumo de pessoas.'
  } finally {
    clearTimeout(timeout)
    if (request === controller) {
      request = null; updating.value = false
      if (mounted && !document.hidden) timer = setTimeout(() => { void loadSummary() }, 30000)
    }
  }
}
function visibilityChange() {
  clearTimeout(timer)
  if (document.hidden) { request?.abort(); request = null; updating.value = false }
  else void loadSummary()
}
function refresh() { void loadSummary(); void loadAtestados() }
onMounted(() => { mounted = true; document.addEventListener('visibilitychange', visibilityChange); void loadSummary() })
onBeforeUnmount(() => { mounted = false; clearTimeout(timer); request?.abort(); request = null; document.removeEventListener('visibilitychange', visibilityChange) })

const atestadosReady = computed(() => !loadingAtestados.value && !errorAtestados.value)
const pendentes = computed(() => admissoes.value?.filter(a => a.status === 'aguardando_conferencia' && a.processoStatus !== 'cancelado').length)
const recebendo = computed(() => admissoes.value?.filter(a => a.status === 'aguardando_documentos' && a.processoStatus !== 'cancelado').length)
const ativos = computed(() => pessoas.value?.filter(p => p.ativo === true).length ?? 0)
const incompletos = computed(() => atestados.value.filter(a => String(a.status) === '2').length)
const ilegíveisOuSemCadastro = computed(() => atestados.value.filter(a => ['3','4'].includes(String(a.status))).length)
const metrics = computed(() => [
  { label: 'ATESTADOS RECEBIDOS', value: atestadosReady.value ? atestados.value.length : '—', detail: 'Documentos enviados pelo WhatsApp', icon: FileText, hash: '#atestados', tone: 'green' },
  { label: 'SOLICITAÇÕES DE ADMISSÃO', value: admissoes.value?.length ?? '—', detail: admissoes.value ? `${recebendo.value} recebendo documentos` : 'Aguardando consulta', icon: ClipboardCheck, hash: '#admissao', tone: 'blue' },
  { label: 'ADMISSÕES PARA CONFERIR', value: pendentes.value ?? '—', detail: 'Aguardando conferência interna', icon: Clock3, hash: '#admissao', tone: 'amber' },
  { label: 'PESSOAS CADASTRADAS', value: pessoas.value?.length ?? '—', detail: pessoas.value ? `${ativos.value} com cadastro ativo` : 'Aguardando consulta', icon: Users, hash: '#pessoas', tone: 'purple' },
])
const attention = computed(() => [
  { label: 'Admissões aguardando conferência', count: pendentes.value ?? '—', hash: '#admissao' },
  { label: 'Atestados incompletos', count: atestadosReady.value ? incompletos.value : '—', hash: '#atestados' },
  { label: 'Atestados ilegíveis ou sem cadastro', count: atestadosReady.value ? ilegíveisOuSemCadastro.value : '—', hash: '#atestados' },
])
const atividades = computed(() => {
  const docs = atestados.value.map(a => ({ key: `atestado-${a.id}`, name: a.paciente?.trim() || 'Paciente não identificado', type: 'Atestado médico', status: statusDescricao(a.status), date: a.criadoem, hash: '#atestados', icon: FileText }))
  const admissions = (admissoes.value ?? []).map(a => ({ key: `admissao-${a.id}`, name: a.nome || a.pessoaNome || 'Titular não identificado', type: 'Admissão', status: situacaoAdmissao(a), date: a.criadoEm, hash: '#admissao', icon: ClipboardCheck }))
  const timestamp = (date: string | null | undefined) => date ? Date.parse(date) || 0 : 0
  return [...docs, ...admissions].sort((a, b) => timestamp(b.date) - timestamp(a.date)).slice(0, 5)
})
const warnings = computed(() => [errorAtestados.value, refreshError.value, errorAdmissoes.value, errorPessoas.value].filter(Boolean))
const connected = computed(() => props.whatsappState === 'open')
const whatsappWarning = computed(() => ['close','refused','unconfigured'].includes(props.whatsappState))
const connectionLabels: Record<string, string> = { open: 'WhatsApp conectado', close: 'WhatsApp desconectado', refused: 'Conexão recusada', connecting: 'Conectando WhatsApp', unconfigured: 'Configure o WhatsApp' }
const connectionLabel = computed(() => connectionLabels[props.whatsappState] ?? 'Verificando conexão')
</script>

<template>
  <main id="inicio" class="content overview">
    <div class="page-title overview-title"><div><div class="overline"><i></i>PAINEL DE ACOMPANHAMENTO</div><h1>Visão geral</h1><p>Um resumo dos documentos recebidos, admissões e cadastros.</p></div><button class="overview-refresh" :disabled="updating || loadingAtestados" @click="refresh"><RefreshCw :size="15" />Atualizar</button></div>
    <div v-if="warnings.length" class="overview-warning" role="status"><TriangleAlert :size="18" /><div><p v-for="warning in warnings" :key="warning">{{ warning }}</p></div></div>
    <section class="overview-metrics" aria-label="Resumo da operação">
      <a v-for="metric in metrics" :key="metric.label" :href="metric.hash" class="overview-metric" :class="metric.tone" @click="emit('navigate', $event, metric.hash)"><div class="metric-top"><span class="metric-icon"><component :is="metric.icon" :size="21" /></span><ArrowRight :size="15" /></div><small>{{ metric.label }}</small><b>{{ metric.value }}</b><p>{{ metric.detail }}</p></a>
    </section>
    <div class="overview-columns">
      <section class="overview-panel activity-panel" aria-labelledby="activity-title"><div class="overview-panel-heading"><div><h2 id="activity-title">Recebimentos recentes</h2><p>Últimos atestados e solicitações de admissão</p></div><span class="live-label"><i></i>Atualização automática</span></div>
        <div v-if="!atividades.length" class="overview-empty"><FileText :size="30" /><h3>{{ loadingAtestados || admissoes === null && updating ? 'Carregando recebimentos' : 'Nenhum recebimento disponível' }}</h3><p>{{ warnings.length ? 'Consulte os avisos de atualização acima.' : 'Os novos documentos e solicitações aparecerão aqui.' }}</p></div>
        <div v-else class="activity-list"><a v-for="item in atividades" :key="item.key" :href="item.hash" class="activity-row" @click="emit('navigate', $event, item.hash)"><span class="activity-icon"><component :is="item.icon" :size="19" /></span><div class="activity-data"><small>{{ item.type }}</small><strong>{{ item.name }}</strong><span>{{ dataHoraBR(item.date) }}</span></div><span class="activity-status">{{ item.status }}</span><ArrowRight :size="15" class="activity-arrow" /></a></div>
      </section>
      <section class="overview-panel attention-panel" aria-labelledby="attention-title"><div class="overview-panel-heading"><div><h2 id="attention-title">Para acompanhar</h2><p>Itens que precisam de atenção</p></div></div><a v-for="item in attention" :key="item.label" :href="item.hash" class="attention-row" @click="emit('navigate', $event, item.hash)"><span>{{ item.label }}</span><b :class="{ pending: typeof item.count === 'number' && item.count > 0 }">{{ item.count }}</b><ArrowRight :size="14" /></a></section>
    </div>
    <section class="overview-shortcuts" aria-label="Acesso rápido"><a href="#atestados" @click="emit('navigate', $event, '#atestados')"><FileText :size="18" /><span><b>Atestados médicos</b><small>Consultar documentos recebidos</small></span><ArrowRight :size="16" /></a><a href="#admissao" @click="emit('navigate', $event, '#admissao')"><ClipboardCheck :size="18" /><span><b>Admissão digital</b><small>Conferir dados e documentos</small></span><ArrowRight :size="16" /></a><a href="#pessoas" @click="emit('navigate', $event, '#pessoas')"><Users :size="18" /><span><b>Cadastro de pessoas</b><small>Gerenciar pessoas e celulares</small></span><ArrowRight :size="16" /></a><button type="button" class="connection-shortcut" :class="{ disconnected: whatsappWarning }" @click="emit('manageWhatsApp')"><CheckCircle2 v-if="connected" :size="18" /><TriangleAlert v-else-if="whatsappWarning" :size="18" /><Clock3 v-else :size="18" /><span><b>{{ connectionLabel }}</b><small>Gerenciar conexão</small></span><ArrowRight :size="16" /></button></section>
  </main>
</template>

<style scoped>
.overview{overflow-y:auto;overscroll-behavior:contain}.overview>*{flex-shrink:0}.overview-title{gap:16px}.overview-refresh{display:inline-flex;align-items:center;gap:7px;border:1px solid #dae7df;background:#fff;color:#28775e;border-radius:7px;padding:9px 13px;font-size:11px;flex-shrink:0}.overview-refresh:disabled{opacity:.5;cursor:default}.overview a:focus-visible,.overview button:focus-visible{outline:2px solid #28775e;outline-offset:3px}.overview-warning{display:flex;gap:10px;background:#fff6eb;border:1px solid #efd4b4;color:#84471c;border-radius:9px;padding:13px;margin-bottom:20px;font-size:11px;line-height:1.6}.overview-warning>svg{flex-shrink:0}.overview-warning p{margin:0}.overview-metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-bottom:24px}.overview-metric{display:flex;flex-direction:column;border:1px solid #e3ebe6;background:#fff;border-radius:11px;padding:19px;text-decoration:none;color:#2e493b;min-width:0;transition:border-color .15s,box-shadow .15s}.overview-metric:hover{border-color:#aecfbd;box-shadow:0 4px 20px #25473508}.metric-top{display:flex;align-items:center;justify-content:space-between;margin-bottom:19px;color:#a0afa5}.metric-icon{width:40px;height:40px;display:grid;place-items:center;border-radius:10px;background:#eaf5ee;color:#348565}.overview-metric.blue .metric-icon{background:#edf3fa;color:#537a9f}.overview-metric.amber .metric-icon{background:#fff3e2;color:#b7812b}.overview-metric.purple .metric-icon{background:#f2edfa;color:#8b6aae}.overview-metric>small{font-size:9px;font-weight:600;letter-spacing:.6px;line-height:1.5;color:#8b9a90}.overview-metric>b{font:700 29px Manrope,sans-serif;line-height:1.2;margin:8px 0;color:#2f493b}.overview-metric>p{font-size:10px;line-height:1.6;color:#8c9a91;margin:0}.overview-columns{display:grid;grid-template-columns:minmax(0,1.65fr) minmax(260px,1fr);gap:20px;align-items:stretch}.overview-panel{background:#fff;border:1px solid #e3ebe6;border-radius:11px;min-width:0;overflow:hidden}.overview-panel-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:21px;border-bottom:1px solid #eef2ef}.overview h2{font:700 14px Manrope,sans-serif;margin:0;color:#3d5948}.overview-panel-heading p{font-size:10px;line-height:1.6;color:#8c9c91;margin:5px 0 0}.live-label{display:flex;align-items:center;gap:5px;color:#80988a;font-size:8px;white-space:nowrap}.live-label i{height:5px;width:5px;border-radius:50%;background:#56a576}.activity-row{display:flex;align-items:center;gap:11px;padding:19px 21px;border-bottom:1px solid #eef2ef;color:#3d5948;text-decoration:none}.activity-row:last-child{border:0}.activity-row:hover{background:#f8fbf9}.activity-icon{width:35px;height:35px;flex-shrink:0;display:grid;place-items:center;background:#eef6f1;border-radius:9px;color:#61947a}.activity-data{min-width:0;flex:1}.activity-data small{font-size:9px;color:#8a9b90}.activity-data strong{display:block;font-size:11px;font-weight:600;overflow-wrap:anywhere;line-height:1.5;margin:4px 0}.activity-data>span{font-size:9px;color:#97a49b}.activity-status{font-size:9px;color:#718a7a;background:#f0f6f2;border-radius:12px;padding:5px 8px;max-width:120px;text-align:center;line-height:1.5}.activity-arrow{flex-shrink:0;color:#91a698}.overview-empty{padding:57px 20px;text-align:center;color:#94ad9d}.overview-empty h3{font:600 13px Manrope,sans-serif;color:#4d6958;margin:16px 0 7px}.overview-empty p{font-size:11px;color:#95a499;line-height:1.7;margin:0}.attention-panel{display:flex;flex-direction:column}.attention-row{flex:1}.attention-row{display:flex;align-items:center;gap:10px;text-decoration:none;color:#72887a;padding:16px 20px;border-bottom:1px solid #eef2ef;font-size:11px;line-height:1.5}.attention-row:last-child{border:0}.attention-row>span{flex:1}.attention-row>b{font-size:11px;font-weight:600;background:#f1f5f2;color:#81998a;min-width:24px;padding:3px 7px;border-radius:7px;text-align:center}.attention-row>b.pending{color:#a47126;background:#fff2df}.attention-row:hover{background:#f8fbf9}.overview-shortcuts{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-top:24px}.overview-shortcuts>a,.overview-shortcuts>button{display:flex;align-items:center;gap:11px;border:1px solid #e3ebe6;background:#fff;border-radius:10px;padding:17px;color:#61836f;text-decoration:none;text-align:left;min-width:0;min-height:88px}.overview-shortcuts>a:hover,.overview-shortcuts>button:hover{background:#f4f9f6}.overview-shortcuts>a>svg,.overview-shortcuts>button>svg{flex-shrink:0}.overview-shortcuts>a>span,.overview-shortcuts>button>span{flex:1;min-width:0}.overview-shortcuts b,.overview-shortcuts small{display:block}.overview-shortcuts b{font-size:11px;color:#486a56;font-weight:600;line-height:1.5}.overview-shortcuts small{font-size:9px;color:#91a397;line-height:1.6;margin-top:3px}@media(max-width:1150px){.overview-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}.live-label{display:none}}@media(max-width:800px){.overview-columns{grid-template-columns:1fr}.overview-shortcuts{grid-template-columns:repeat(2,minmax(0,1fr))}.overview-refresh{font-size:10px}.overview-metric{padding:16px}.metric-top{margin-bottom:12px}}@media(max-width:480px){.overview-title{align-items:flex-start}.overview-title h1{font-size:23px}.overview-metrics{gap:10px}.overview-metric{padding:13px}.overview-metric>small{font-size:8px}.overview-metric>b{font-size:26px}.overview-shortcuts{grid-template-columns:1fr}.activity-row{padding:16px 14px;gap:9px}.activity-arrow{display:none}.activity-status{max-width:95px;font-size:8px}.overview-panel-heading{padding:18px}.metric-icon{width:34px;height:34px}}@media(prefers-reduced-motion:reduce){.overview-metric{transition:none}}
.overview-shortcuts>.connection-shortcut{background:#f3f9f5;border-color:#deebe2}.overview-shortcuts>.connection-shortcut:hover{background:#e9f4ed}.overview-shortcuts>.connection-shortcut.disconnected{background:#fff8f0;border-color:#f0dfc9;color:#b47d36}.connection-shortcut.disconnected b{color:#95642b}
</style>
