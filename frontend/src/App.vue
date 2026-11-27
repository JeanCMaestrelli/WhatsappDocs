<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Activity, ClipboardCheck, Building2, CalendarDays, Check, ChevronDown, Clock3, FileText, Hash, Hospital, Menu, Phone, Search, Settings, Stethoscope, UserRound, X } from 'lucide-vue-next'
import { useAtestados } from './composables/useAtestados'
import Pagination from './components/Pagination.vue'
import AtestadoImages from './components/AtestadoImages.vue'
import ConferenciaPublicaPage from './components/ConferenciaPublicaPage.vue'
import PessoasPage from './components/PessoasPage.vue'
import AdmissaoPage from './components/AdmissaoPage.vue'
import OverviewPage from './components/OverviewPage.vue'
import SettingsPage from './components/SettingsPage.vue'
import WhatsAppConnection from './components/WhatsAppConnection.vue'
import NotificationsBell from './components/NotificationsBell.vue'
import type { Atestado } from './types'
import { celularBR, dataBR, dataHoraBR, diasBR, statusDescricao, vazio } from './formatters'

const search = ref(''), drawer = ref(false), selected = ref<Atestado | null>(null)
const whatsappControl = ref<InstanceType<typeof WhatsAppConnection> | null>(null)
const whatsappState = ref('unknown')
function currentPage() {
  return window.location.hash === '#admissao' ? 'admissao' : window.location.hash === '#configuracoes' ? 'configuracoes' : window.location.hash === '#pessoas' ? 'pessoas' : window.location.hash === '#atestados' ? 'atestados' : 'inicio'
}
const publicRoute = window.location.pathname.replace(/\/$/, '') === '/conferencia'
const publicToken = ref(publicRoute ? window.location.hash.slice(1) : '')
const activePage = ref(currentPage())
const isOverview = computed(() => activePage.value === 'inicio')
const isPessoas = computed(() => activePage.value === 'pessoas')
const isAdmissao = computed(() => activePage.value === 'admissao')
const isSettings = computed(() => activePage.value === 'configuracoes')
const pageTitle = computed(() => isOverview.value ? 'Visão geral' : isAdmissao.value ? 'Admissão' : isSettings.value ? 'Configurações' : isPessoas.value ? 'Cadastro de Pessoas' : 'Atestados médicos')
const { records, loading, error, refreshError, load } = useAtestados(computed(() => !publicRoute && activePage.value === 'atestados'))
watch(records, updated => {
  if (selected.value) selected.value = updated.find(a => a.id === selected.value?.id) ?? selected.value
})
function syncPage() { activePage.value = currentPage(); if (publicRoute) publicToken.value = window.location.hash.slice(1) }
function navigate(event: MouseEvent, hash: string) {
  if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  // Troca a rota sem a rolagem nativa até o elemento com o mesmo ID.
  if (window.location.hash !== hash) window.history.pushState(null, '', hash)
  syncPage()
  drawer.value = false
}
watch(activePage, () => { search.value = ''; drawer.value = false; selected.value = null })
const page = ref(1)
const pageSize = ref(12)
const totalIncompletos = computed(() => records.value.filter(a => statusDescricao(a.status) === 'Incompleto').length)
const totalIlegiveis = computed(() => records.value.filter(a => statusDescricao(a.status) === 'Ilegível').length)
const totalSemCadastro = computed(() => records.value.filter(a => statusDescricao(a.status) === 'Sem cadastro').length)
const statusFilter = ref('all')
const hasFilters = computed(() => Boolean(search.value.trim()) || statusFilter.value !== 'all')
const filtered = computed(() => {
  const q = search.value.trim().toLocaleLowerCase('pt-BR')
  return records.value.filter(a => {
    const matchesStatus = statusFilter.value === 'all' || statusDescricao(a.status) === statusDescricao(statusFilter.value)
    const matchesSearch = !q || [a.paciente,a.Profissional,a.NumConsRegional,a.Local,a.cid,a.celular].some(x => x?.toLocaleLowerCase('pt-BR').includes(q))
    return matchesStatus && matchesSearch
  })
})
// Paginação local até que a API forneça página, tamanho e total de registros.
const paged = computed(() => filtered.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value))
watch([search, pageSize, statusFilter], () => { page.value = 1 })
watch(() => filtered.value.length, total => { page.value = Math.min(page.value, Math.max(1, Math.ceil(total / pageSize.value))) })
const details = computed(() => {
  const a = selected.value
  if (!a) return []
  return [
    { name: 'Paciente', value: vazio(a.paciente), icon: UserRound },
    { name: 'Profissional e registro', value: vazio(a.Profissional) + ' · Registro ' + vazio(a.NumConsRegional) + (a.ConsRegUF ? '/' + a.ConsRegUF : ''), icon: Stethoscope },
    { name: 'Local de atendimento', value: vazio(a.Local), icon: Building2 },
    { name: 'Data de emissão', value: dataBR(a.dataEmissao), icon: CalendarDays },
    { name: 'CID', value: vazio(a.cid), icon: Hash },
    { name: 'Início do afastamento', value: dataBR(a.afastamentoInicio), icon: CalendarDays },
    { name: 'Duração', value: diasBR(a.afastamentoDuracaoDias), icon: Clock3 },
    { name: 'Recebido em', value: dataHoraBR(a.criadoem), icon: Clock3 },
    { name: 'Celular', value: celularBR(a.celular), icon: Phone },
    { name: 'Status', value: statusDescricao(a.status), icon: Check },
    { name: 'Identificador', value: String(a.id), icon: Hash },
  ]
})
onMounted(() => {
  if (!publicRoute && isOverview.value && window.location.hash !== '#inicio') window.history.replaceState(null, '', '#inicio')
  window.addEventListener('hashchange', syncPage); window.addEventListener('popstate', syncPage)
})
onBeforeUnmount(() => { window.removeEventListener('hashchange', syncPage); window.removeEventListener('popstate', syncPage) })
</script>

<template>
  <ConferenciaPublicaPage v-if="publicRoute" :key="publicToken" :token="publicToken" />
  <div v-else class="shell">
    <div v-if="drawer" class="scrim" @click="drawer = false"></div>
    <aside class="sidebar" :class="{ open: drawer }">
      <div class="brand"><div class="brand-icon"><Activity :size="20" /></div><div><b>whats<span>docs</span></b><small>GESTÃO DOCUMENTAL</small></div><button class="close-menu" aria-label="Fechar menu" @click="drawer = false"><X :size="20" /></button></div>
      <p class="nav-label">MENU PRINCIPAL</p>
      <nav><a href="#inicio" class="nav-item" :class="{ active: isOverview }" @click="navigate($event, '#inicio')"><Activity :size="18" />Visão geral<span v-if="isOverview" class="active-dot"></span></a><a href="#atestados" class="nav-item" :class="{ active: activePage === 'atestados' }" @click="navigate($event, '#atestados')"><FileText :size="18" />Atestados médicos<span v-if="activePage === 'atestados'" class="active-dot"></span></a><a href="#pessoas" class="nav-item" :class="{ active: isPessoas }" @click="navigate($event, '#pessoas')"><UserRound :size="18" />Cadastro de Pessoas<span v-if="isPessoas" class="active-dot"></span></a><a href="#admissao" class="nav-item" :class="{ active: isAdmissao }" @click="navigate($event, '#admissao')"><ClipboardCheck :size="18" />Admissão<span v-if="isAdmissao" class="active-dot"></span></a><a href="#configuracoes" class="nav-item" :class="{ active: isSettings }" @click="navigate($event, '#configuracoes')"><Settings :size="18" />Configurações<span v-if="isSettings" class="active-dot"></span></a></nav>
      <WhatsAppConnection ref="whatsappControl" @state-change="whatsappState = $event" />
    </aside>
    <div class="main">
      <header class="topbar"><div class="crumb"><button class="menu-toggle" aria-label="Abrir menu" @click="drawer = true"><Menu :size="20" /></button><span>WhatsAppDocs</span><em>/</em><b>{{ pageTitle }}</b></div><div class="tools"><label v-if="!isSettings && !isOverview" class="search"><Search :size="16"/><input v-model="search" :placeholder="isAdmissao ? 'Buscar nome, CPF ou celular...' : isPessoas ? 'Buscar pessoa ou celular...' : 'Buscar paciente, profissional...'" :aria-label="isAdmissao ? 'Buscar admissões' : isPessoas ? 'Buscar pessoas' : 'Buscar atestados'"></label><NotificationsBell :whatsapp-state="whatsappState" @manage-whats-app="whatsappControl?.open()" /><div class="user"><div class="avatar">JD</div><div><b>Jean Duarte</b><small>Administrador</small></div><ChevronDown :size="15"/></div></div></header>
      <main v-if="activePage === 'atestados'" class="content" id="atestados">
        <div class="page-title"><div><div class="overline"><i></i>CENTRAL DE DOCUMENTOS</div><h1>Atestados médicos</h1><p>Acompanhe os documentos recebidos e suas informações em um só lugar.</p></div><div class="tag"><span></span> Integração ativa</div></div>
        <section class="summary" aria-label="Resumo dos atestados"><div class="summary-metric"><div class="sum-icon"><FileText :size="18"/></div><div><small>TOTAL DE ATESTADOS</small><b>{{ records.length }}</b></div></div><div class="summary-metric summary-incomplete"><div class="sum-icon"><FileText :size="18"/></div><div><small>INCOMPLETOS</small><b>{{ totalIncompletos }}</b></div></div><div class="summary-metric summary-illegible"><div class="sum-icon"><FileText :size="18"/></div><div><small>ILEGÍVEIS</small><b>{{ totalIlegiveis }}</b></div></div><div class="summary-metric summary-registration-error"><div class="sum-icon"><FileText :size="18"/></div><div><small>SEM CADASTRO</small><b>{{ totalSemCadastro }}</b></div></div><span>Documentos recebidos via WhatsApp</span></section>
        <section class="list"><div class="list-head"><div><h2>Todos os atestados <small>{{ filtered.length }}</small></h2><p>Documentos organizados em um só lugar</p></div><div class="filters-bar"><label for="status-filter"><span class="filter-label">Status do atestado</span><select id="status-filter" v-model="statusFilter"><option value="all">Todos os status</option><option value="1">Completo</option><option value="2">Incompleto</option><option value="3">Ilegível</option><option value="4">Sem cadastro</option></select></label><button v-if="hasFilters" class="clear-filters" @click="statusFilter = 'all'; search = ''">Limpar filtros</button></div></div>
          <p v-if="refreshError" class="refresh-warning" role="status">{{ refreshError }}</p>
          <Pagination v-if="!loading && !error && filtered.length" v-model:page="page" v-model:page-size="pageSize" :total="filtered.length" />
          <div v-if="loading" class="state"><div class="spinner"></div><b>Carregando atestados</b><p>Buscando documentos recebidos.</p></div>
          <div v-else-if="error" class="state"><div class="state-icon error-icon">!</div><b>Não foi possível carregar</b><p>{{ error }}</p><button @click="load">Tentar novamente</button></div>
          <div v-else-if="filtered.length === 0" class="state"><div class="state-icon"><FileText :size="21"/></div><b>{{ hasFilters ? 'Nenhum resultado encontrado' : 'Nenhum atestado por aqui' }}</b><p>{{ hasFilters ? 'Ajuste a busca ou o status selecionado para encontrar outros atestados.' : 'Quando um atestado chegar pelo WhatsApp, ele aparecerá aqui.' }}</p></div>
          <div v-else class="cards" :key="page + '-' + pageSize"><article v-for="a in paged" :key="a.id" class="card" role="button" tabindex="0" @click="selected = a" @keydown.enter="selected = a">
            <div class="card-head"><div class="file-icon"><FileText :size="18"/></div><span v-if="a.status != null && String(a.status).trim()" class="status" :class="{ 'status-incomplete': statusDescricao(a.status) === 'Incompleto', 'status-illegible': statusDescricao(a.status) === 'Ilegível', 'status-registration-error': statusDescricao(a.status) === 'Sem cadastro' }"><i></i>{{ statusDescricao(a.status) }}</span><span v-else class="status-missing">Status não informado</span><span class="id">#{{ a.id }}</span></div>
            <h3>{{ vazio(a.paciente) }}</h3><div class="doctor"><Stethoscope :size="15"/><span>{{ vazio(a.Profissional) }}</span><small>Registro {{ vazio(a.NumConsRegional) }}<template v-if="a.ConsRegUF">/{{ a.ConsRegUF }}</template></small></div>
            <div class="rule"></div><div class="clinic"><Hospital :size="15"/><span>{{ vazio(a.Local) }}</span></div>
            <div class="facts"><div><small>EMISSÃO</small><b><CalendarDays :size="14"/>{{ dataBR(a.dataEmissao) }}</b></div><div><small>AFASTAMENTO</small><b><Clock3 :size="14"/>{{ dataBR(a.afastamentoInicio) }} <span>· {{ diasBR(a.afastamentoDuracaoDias) }}</span></b></div></div>
            <div class="card-foot"><span v-if="a.cid" class="cid">CID {{ a.cid }}</span><span class="received">Recebido {{ dataBR(a.criadoem) }}</span><span class="details-link">Ver detalhes ↗</span></div>
          </article></div>
        </section>
      </main>
      <OverviewPage v-else-if="isOverview" :whatsapp-state="whatsappState" @navigate="navigate" @manage-whats-app="whatsappControl?.open()" />
      <PessoasPage v-else-if="isPessoas" :query="search" />
      <AdmissaoPage v-else-if="isAdmissao" :query="search" />
      <SettingsPage v-else />
      <footer><span>© 2026 WhatsAppDocs</span><span>Gestão de documentos com cuidado <b>·</b> v1.0</span></footer>
    </div>
    <Teleport to="body"><div v-if="selected" class="backdrop" @click.self="selected = null"><aside class="detail" role="dialog" aria-modal="true"><div class="detail-top"><div class="file-icon"><FileText :size="19"/></div><button aria-label="Fechar detalhes" @click="selected = null"><X :size="19"/></button></div><div class="detail-title"><small>REGISTRO #{{ selected.id }}</small><h2>Detalhes do atestado</h2><p>Informações recebidas pela integração do WhatsApp.</p></div><div class="detail-fields"><div v-for="item in details" :key="item.name" class="detail-row"><div class="detail-icon"><component :is="item.icon" :size="16"/></div><div><small>{{ item.name }}</small><b>{{ item.value }}</b></div></div></div><AtestadoImages :atestado-id="selected.id" /></aside></div></Teleport>
  </div>
</template>
