<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { AlertCircle, Check, ClipboardCheck, Plus, Trash2, RotateCw, Save, X, ZoomIn, ZoomOut } from 'lucide-vue-next'
import { consultarAdmissao, imagemAdmissao, nomesDocumentos, salvarAdmissao, consultarConferencia, confirmarConferencia, imagemConferencia, gerarLinkConferencia, situacaoAdmissao, type Admissao, type AdmissaoDados, type AdmissaoDependente } from '../services/admissao'
import { dataHoraBR } from '../formatters'
import { normalizarCelular } from '../utils/celular'
import TextInput from './TextInput.vue'
import MaskedInput from './MaskedInput.vue'

const props = defineProps<{ id: number; publicToken?: string }>()
const emit = defineEmits<{ close: []; saved: [confirmado: boolean] }>()
const item = ref<Admissao | null>(null), loading = ref(true), busy = ref(false), error = ref(''), notice = ref('')
const modal = ref<HTMLElement | null>(null), selectedDoc = ref<number | null>(null)
const imageUrl = ref(''), imageLoading = ref(false), imageError = ref(''), zoom = ref(1), rotation = ref(0), checked = ref(false)
const imageDimensions = ref({ width: 1, height: 1 })
const imageSideways = computed(() => rotation.value % 180 !== 0)
// A caixa ocupa os limites da foto já girada, sem conteúdo em coordenadas negativas.
const imageCanvasStyle = computed(() => {
  const { width, height } = imageDimensions.value
  return {
    width: `${zoom.value * 100 * (imageSideways.value ? height / width : 1)}%`,
    aspectRatio: imageSideways.value ? `${height} / ${width}` : `${width} / ${height}`,
  }
})
const imageStyle = computed(() => ({
  width: `${imageSideways.value ? 100 * imageDimensions.value.width / imageDimensions.value.height : 100}%`,
  transform: `translate(-50%, -50%) rotate(${rotation.value}deg)`,
}))
function imageLoaded(event: Event) {
  const image = event.target as HTMLImageElement
  imageDimensions.value = { width: Math.max(1, image.naturalWidth), height: Math.max(1, image.naturalHeight) }
}
const publicMode = computed(() => !!props.publicToken)
const savedSnapshot = ref('')
const expires = ref(''), linkUrl = ref(''), linkExpires = ref(''), copied = ref(false)
const imageView = ref<HTMLElement | null>(null), dragging = ref(false)
let drag: { pointerId: number; x: number; y: number; left: number; top: number } | null = null
function stopDrag() {
  if (drag && imageView.value?.hasPointerCapture(drag.pointerId)) imageView.value.releasePointerCapture(drag.pointerId)
  drag = null; dragging.value = false
}
function startDrag(event: PointerEvent) {
  const view = imageView.value
  if (!view || isPdf.value || !imageUrl.value || !event.isPrimary || event.button !== 0) return
  if (view.scrollWidth <= view.clientWidth && view.scrollHeight <= view.clientHeight) return
  event.preventDefault()
  view.focus({ preventScroll: true })
  drag = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, left: view.scrollLeft, top: view.scrollTop }
  view.setPointerCapture(event.pointerId)
  dragging.value = true
}
function moveImage(event: PointerEvent) {
  if (!drag || drag.pointerId !== event.pointerId || !imageView.value) return
  event.preventDefault()
  imageView.value.scrollLeft = drag.left - (event.clientX - drag.x)
  imageView.value.scrollTop = drag.top - (event.clientY - drag.y)
}
const form = reactive<AdmissaoDados>({ nome: '', cpf: '', rg: '', cnh: '', tituloEleitor: '', reservistaNumero: '', reservistaSerie: '', celular: '', dataNascimento: '', sexo: '', nacionalidade: '', nomeMae: '', nomePai: '', estadoCivil: '', grauInstrucao: '', raca: '', cidadeNascimento: '', ufNascimento: '', titularComprovante: '', logradouro: '', numero: '', complemento: '', bairro: '', cidade: '', uf: '', cep: '' })
const dependentes = ref<AdmissaoDependente[]>([]), possuiDependentes = ref<boolean | null>(null)
// Preserva o rascunho ao alternar as opções; só envia a lista quando a opção é "sim".
const dependentesSelecionados = computed(() => possuiDependentes.value === true ? dependentes.value : [])
const snapshot = () => JSON.stringify({ ...form, possuiDependentes: possuiDependentes.value, dependentes: dependentesSelecionados.value })
const estadosCivis = ['SOLTEIRO','CASADO','SEPARADO JUDICIALMENTE','DIVORCIADO','VIÚVO','UNIÃO ESTÁVEL','OUTRO']
const grausInstrucao = ['SEM INSTRUÇÃO','ENSINO FUNDAMENTAL INCOMPLETO','ENSINO FUNDAMENTAL COMPLETO','ENSINO MÉDIO INCOMPLETO','ENSINO MÉDIO COMPLETO','ENSINO SUPERIOR INCOMPLETO','ENSINO SUPERIOR COMPLETO','PÓS-GRADUAÇÃO','MESTRADO','DOUTORADO','OUTRO']
const racas = ['BRANCA','PRETA','PARDA','AMARELA','INDÍGENA','PREFIRO NÃO INFORMAR']
function adicionarDependente() {
  if (locked.value || busy.value || dependentes.value.length >= 50) return
  possuiDependentes.value = true
  dependentes.value.push({ nome: '', cpf: '', dataNascimento: '' })
}
const keys = Object.keys(form) as (keyof AdmissaoDados)[]
let request: AbortController | null = null, imageRequest: AbortController | null = null
let previousFocus: HTMLElement | null = null
const locked = computed(() => !!item.value && (item.value.integrado || item.value.status === 'conferido' || (!['aberto', 'aguardando_conferencia'].includes(item.value.processoStatus) && !(item.value.confirmadoUsuarioEm && item.value.processoStatus === 'concluido'))))
const canConfirm = computed(() => !locked.value && item.value?.status === 'aguardando_conferencia')
const camposComplementares = { dataNascimento: 'data de nascimento', estadoCivil: 'estado civil', sexo: 'sexo', nomePai: 'nome do pai (ou não informado)', nomeMae: 'nome da mãe', grauInstrucao: 'grau de instrução', raca: 'raça/cor', cidadeNascimento: 'cidade de nascimento', ufNascimento: 'UF de nascimento' } as const
const exigeComplementares = computed(() => !(item.value?.confirmadoUsuarioEm && !publicMode.value))
const obrigatorios = computed(() => {
  const campos = new Set<keyof AdmissaoDados>(['nome','cpf','rg','celular','logradouro','numero','bairro','cidade','uf','cep'])
  if (exigeComplementares.value) for (const key of Object.keys(camposComplementares) as (keyof typeof camposComplementares)[]) campos.add(key)
  if (exigeComplementares.value) {
    campos.add('tituloEleitor')
    if (form.sexo === 'MASCULINO') { campos.add('reservistaNumero'); campos.add('reservistaSerie') }
  }
  const tipos = new Set(item.value?.documentos.flatMap(d => d.tipos) ?? [])
  if (tipos.has('cnh') && !(tipos.has('rg') && tipos.has('cpf'))) campos.add('cnh')
  return campos
})
const vazio = (valor: string) => !valor.trim()
const campoPendente = (key: keyof AdmissaoDados) => !locked.value && obrigatorios.value.has(key) && vazio(form[key])
const atributosCampo = (key: keyof AdmissaoDados) => ({ 'aria-required': !locked.value && obrigatorios.value.has(key) || undefined, 'aria-invalid': campoPendente(key) || undefined })
const dependentePendente = (valor: string) => !locked.value && vazio(valor)
const atributosDependente = (valor: string) => ({ 'aria-required': !locked.value || undefined, 'aria-invalid': dependentePendente(valor) || undefined })
const declaracaoDependentesPendente = computed(() => !locked.value && exigeComplementares.value && (possuiDependentes.value === null || (possuiDependentes.value && !dependentes.value.length)))
const currentDoc = computed(() => item.value?.documentos.find(d => d.id === selectedDoc.value))
const isPdf = computed(() => currentDoc.value?.mimetype === 'application/pdf')
const textFields: { key: keyof AdmissaoDados; label: string; max: number; numeric?: boolean }[] = [
  { key: 'titularComprovante', label: 'Titular do comprovante', max: 200 }, { key: 'logradouro', label: 'Logradouro', max: 200 },
  { key: 'numero', label: 'Número', max: 200, numeric: true }, { key: 'complemento', label: 'Complemento', max: 200 },
  { key: 'bairro', label: 'Bairro', max: 200 }, { key: 'cidade', label: 'Cidade', max: 200 },
]
const ufs = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ')
async function load() {
  request?.abort(); const req = new AbortController(); request = req
  loading.value = true; error.value = ''
  try {
    const data = props.publicToken ? await consultarConferencia(props.publicToken, req.signal) : await consultarAdmissao(props.id, req.signal)
    if ('expiraEm' in data) expires.value = String(data.expiraEm)
    if (req.signal.aborted) return
    item.value = data
    for (const key of keys) form[key] = data[key] ?? ''
    form.sexo = form.sexo.toLocaleUpperCase('pt-BR')
    for (const key of ['estadoCivil','grauInstrucao','raca','ufNascimento'] as const) form[key] = form[key].toLocaleUpperCase('pt-BR')
    possuiDependentes.value = data.possuiDependentes ?? null
    dependentes.value = (data.dependentes ?? []).map(d => ({ nome: d.nome ?? '', cpf: d.cpf ?? '', dataNascimento: d.dataNascimento ?? '' }))
    form.celular = form.celular.startsWith('55') ? form.celular.slice(2) : form.celular
    checked.value = false
    savedSnapshot.value = snapshot()
    if (!data.documentos.some(d => d.id === selectedDoc.value)) selectedDoc.value = data.documentos[0]?.id ?? null
  } catch (e) { if (!req.signal.aborted) error.value = e instanceof Error ? e.message : 'Não foi possível carregar a solicitação.' }
  finally { if (!req.signal.aborted) loading.value = false }
}
watch(selectedDoc, async id => {
  stopDrag()
  if (imageView.value) { imageView.value.scrollLeft = 0; imageView.value.scrollTop = 0 }
  imageRequest?.abort(); if (imageUrl.value) URL.revokeObjectURL(imageUrl.value)
  imageUrl.value = ''; imageError.value = ''; zoom.value = 1; rotation.value = 0; imageLoading.value = false
  imageDimensions.value = { width: 1, height: 1 }
  if (id === null) return
  const req = new AbortController(); imageRequest = req; imageLoading.value = true
  try { const blob = props.publicToken ? await imagemConferencia(props.publicToken, id, req.signal) : await imagemAdmissao(props.id, id, req.signal); if (!req.signal.aborted) imageUrl.value = URL.createObjectURL(blob) }
  catch { if (!req.signal.aborted) imageError.value = 'Não foi possível abrir o documento. Selecione outro e tente novamente.' }
  finally { if (!req.signal.aborted) imageLoading.value = false }
})
watch([() => form, dependentes, possuiDependentes], () => { checked.value = false }, { deep: true })
async function save(confirmar: boolean) {
  if (publicMode.value) confirmar = true
  if (!item.value || locked.value || busy.value || (confirmar && !checked.value)) return
  busy.value = true; error.value = ''; notice.value = ''
  try {
    const phone = form.celular ? normalizarCelular(form.celular) : ''
    if (form.celular && !phone) throw new Error('Informe um celular válido com DDD.')
    if (confirmar && !(item.value.confirmadoUsuarioEm && !publicMode.value)) {
      if (!['MASCULINO','FEMININO'].includes(form.sexo)) throw new Error('Informe masculino ou feminino no campo sexo para verificar a exigência do certificado militar.')
      const faltantes = (Object.keys(camposComplementares) as (keyof typeof camposComplementares)[]).filter(key => campoPendente(key)).map(key => camposComplementares[key])
      if (faltantes.length) throw new Error('Preencha: ' + faltantes.join(', ') + '.')
      if (possuiDependentes.value === null) throw new Error('Informe se possui dependentes.')
      if (possuiDependentes.value && !dependentes.value.length) throw new Error('Adicione pelo menos um dependente ou marque que não possui dependentes.')
    }
    const dados = { ...form, celular: phone || '', possuiDependentes: possuiDependentes.value, dependentes: dependentesSelecionados.value, versao: item.value.versao }
    if (props.publicToken) await confirmarConferencia(props.publicToken, dados)
    else await salvarAdmissao(props.id, dados, confirmar)
    emit('saved', confirmar)
    if (confirmar) emit('close')
    else { await load(); notice.value = 'Correções salvas. A conferência ainda não foi confirmada.' }
  } catch (e) { error.value = e instanceof Error ? e.message : 'Não foi possível salvar os dados.' }
  finally { busy.value = false }
}
async function generateLink() {
  if (busy.value || !item.value || publicMode.value) return
  busy.value = true; error.value = ''; copied.value = false
  try { const result = await gerarLinkConferencia(props.id); linkUrl.value = result.url; linkExpires.value = result.expiraEm }
  catch (e) { error.value = e instanceof Error ? e.message : 'Não foi possível gerar o link.' }
  finally { busy.value = false }
}
async function copyLink() {
  try { await navigator.clipboard.writeText(linkUrl.value); copied.value = true }
  catch { error.value = 'Selecione e copie o link exibido abaixo.' }
}
function close() { if (!busy.value) emit('close') }
function keyboard(e: KeyboardEvent) {
  if (e.key === 'Escape') { e.preventDefault(); close() }
  if (e.key !== 'Tab') return
  const controls = modal.value?.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled),[tabindex="0"]')
  if (!controls?.length) return
  const first = controls[0], last = controls[controls.length - 1]
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus() }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus() }
}
onMounted(async () => { previousFocus = document.activeElement as HTMLElement; await nextTick(); modal.value?.focus(); void load() })
onBeforeUnmount(() => { stopDrag(); request?.abort(); imageRequest?.abort(); if (imageUrl.value) URL.revokeObjectURL(imageUrl.value); previousFocus?.focus() })
</script>

<template>
  <Teleport to="body"><div class="conference-backdrop" :class="{ 'public-conference': publicMode }" @click.self="close"><section ref="modal" class="conference" role="dialog" aria-modal="true" aria-labelledby="conference-title" tabindex="-1" @keydown="keyboard">
    <Transition name="conference-alert"><div v-if="error && item" class="conference-alert" role="alert" aria-atomic="true"><AlertCircle :size="21" class="alert-icon" aria-hidden="true" /><p>{{ error }}</p><button type="button" aria-label="Fechar aviso" @click="error = ''"><X :size="18" /></button></div></Transition>
    <header><div class="conference-heading"><span class="conference-icon"><ClipboardCheck :size="22" /></span><div><small>{{ publicMode ? 'SEUS DOCUMENTOS' : 'SOLICITAÇÃO #' + id }}</small><h2 id="conference-title">{{ publicMode ? 'Confira seus dados' : 'Conferência de admissão' }}</h2></div></div><button class="icon-button" aria-label="Fechar conferência" :disabled="busy" @click="close"><X :size="21" /></button></header>
    <div v-if="loading" class="state"><div class="spinner"></div><b>Carregando dados e documentos</b></div>
    <div v-else-if="!item" class="state" role="alert"><p>{{ error }}</p><button @click="load">Tentar novamente</button></div>
    <form v-else class="conference-form" @submit.prevent="save(false)">
      <div v-if="!publicMode" class="conference-info"><span>{{ item.nome || item.pessoaNome }}</span><b>{{ situacaoAdmissao(item) }}</b><small>Recebido {{ dataHoraBR(item.criadoEm) }}</small><small>Integrado: {{ item.integrado ? 'Sim' : 'Não' }}</small><small v-if="item.dataIntegrado">Integração: {{ dataHoraBR(item.dataIntegrado) }}</small><small v-if="item.conferidoEm">Conferido: {{ dataHoraBR(item.conferidoEm) }}</small></div>
      <div v-if="publicMode" class="candidate-info">Confira os dados preenchidos pelos documentos, complete os campos em branco e informe seus dependentes. Ao enviar, a equipe responsável fará a análise interna.<small v-if="expires">Link válido até {{ dataHoraBR(expires) }}. Não compartilhe este link.</small></div>
      <div class="conference-columns">
        <section class="document-pane" aria-label="Documentos recebidos"><div class="pane-title"><h3>Documentos recebidos</h3><small>{{ item.documentos.length }} arquivo(s)</small></div>
          <div class="document-tabs"><button v-for="doc in item.documentos" :key="doc.id" type="button" :class="{ selected: selectedDoc === doc.id }" :aria-pressed="selectedDoc === doc.id" @click="selectedDoc = doc.id">{{ doc.tipos.map(t => nomesDocumentos[t] || t).join(' + ') }} <small>#{{ doc.id }}</small></button></div>
          <div v-if="currentDoc" class="image-toolbar"><small>{{ dataHoraBR(currentDoc.criadoEm) }}</small><template v-if="!isPdf"><button type="button" class="icon-button" aria-label="Diminuir imagem" :disabled="zoom <= 0.5" @click="zoom = Math.max(0.5, zoom - 0.25)"><ZoomOut :size="17" /></button><span>{{ Math.round(zoom * 100) }}%</span><button type="button" class="icon-button" aria-label="Ampliar imagem" :disabled="zoom >= 3" @click="zoom = Math.min(3, zoom + 0.25)"><ZoomIn :size="17" /></button><button type="button" class="icon-button" aria-label="Girar imagem" @click="rotation = (rotation + 90) % 360"><RotateCw :size="17" /></button></template><a v-else-if="imageUrl" class="primary pdf-open-button" :href="imageUrl" target="_blank" rel="noopener noreferrer">Abrir PDF</a></div>
          <div ref="imageView" class="image-view" :class="{ 'has-image': !isPdf && !!imageUrl && !imageError, 'pdf-view': isPdf, dragging }" tabindex="0" role="region" :aria-label="isPdf ? 'PDF do documento selecionado' : 'Imagem do documento. Arraste para movimentar ou use as setas do teclado.'" @pointerdown="startDrag" @pointermove="moveImage" @pointerup="stopDrag" @pointercancel="stopDrag" @lostpointercapture="stopDrag"><p v-if="imageLoading" role="status">Carregando documento…</p><p v-else-if="imageError" role="alert">{{ imageError }}</p><iframe v-else-if="imageUrl && isPdf" :src="imageUrl" :title="currentDoc?.tipos.map(t => nomesDocumentos[t] || t).join(' e ') || 'Documento em PDF'" class="document-pdf"></iframe><div v-else-if="imageUrl" class="image-canvas" :style="imageCanvasStyle"><img :src="imageUrl" :draggable="false" :alt="'Documento ' + (currentDoc?.tipos.map(t => nomesDocumentos[t]).join(' e ') || '')" :style="imageStyle" @load="imageLoaded" @error="imageError = 'Não foi possível exibir esta imagem.'" /></div><p v-else>Nenhum documento recebido ainda.</p></div>
          <p class="document-hint">{{ isPdf ? 'Use “Abrir PDF” se o navegador não exibir o documento abaixo. O arquivo original é preservado.' : 'Arraste a imagem com o mouse ou pelo toque para movimentar. As imagens e a leitura original são preservadas.' }}</p>
        </section>
        <section class="data-pane" aria-label="Dados para conferência"><h3>Dados do titular</h3><p class="pane-description">{{ publicMode ? 'Confira com atenção e corrija os dados antes de enviar.' : 'Corrija a leitura antes de confirmar a conferência.' }}</p><p v-if="locked" class="locked-info">Solicitação encerrada ou integrada. Os dados estão disponíveis para consulta.</p>
          <fieldset :disabled="busy || locked"><legend class="sr-only">Dados do titular e endereço</legend>
            <label class="wide" :class="{ 'field-missing': campoPendente('nome') }">Nome completo<TextInput v-model="form.nome" v-bind="atributosCampo('nome')" maxlength="200" autocomplete="off" /></label>
            <label :class="{ 'field-missing': campoPendente('cpf') }">CPF<MaskedInput v-model="form.cpf" v-bind="atributosCampo('cpf')" mask="cpf" /></label><label :class="{ 'field-missing': campoPendente('rg') }">RG<TextInput v-model="form.rg" v-bind="atributosCampo('rg')" :uppercase="false" maxlength="30" /></label>
            <label :class="{ 'field-missing': campoPendente('cnh') }">Registro da CNH<TextInput v-model="form.cnh" v-bind="atributosCampo('cnh')" :uppercase="false" inputmode="numeric" maxlength="20" /></label><label :class="{ 'field-missing': campoPendente('celular') }">Celular<MaskedInput v-model="form.celular" v-bind="atributosCampo('celular')" mask="celular" /></label>
            <label class="wide" :class="{ 'field-missing': campoPendente('tituloEleitor') }">Inscrição do título de eleitor<TextInput v-model="form.tituloEleitor" v-bind="atributosCampo('tituloEleitor')" :uppercase="false" inputmode="numeric" maxlength="12" placeholder="12 dígitos, incluindo os zeros iniciais" /></label>
            <template v-if="form.sexo === 'MASCULINO' || form.reservistaNumero || form.reservistaSerie">
              <label :class="{ 'field-missing': campoPendente('reservistaNumero') }">Número do certificado militar<TextInput v-model="form.reservistaNumero" v-bind="atributosCampo('reservistaNumero')" :uppercase="false" inputmode="numeric" maxlength="30" /></label>
              <label :class="{ 'field-missing': campoPendente('reservistaSerie') }">Série do certificado militar<TextInput v-model="form.reservistaSerie" v-bind="atributosCampo('reservistaSerie')" maxlength="20" /></label>
            </template>
            <h3 class="wide">Dados pessoais complementares</h3>
            <p class="wide field-hint">Complete os dados não identificados nos documentos. Os campos abaixo são necessários para confirmar, exceto nacionalidade. A borda vermelha indica um campo obrigatório ainda vazio.</p>
            <label :class="{ 'field-missing': campoPendente('dataNascimento') }">Data de nascimento<input v-model="form.dataNascimento" v-bind="atributosCampo('dataNascimento')" type="date" min="1900-01-01" /></label>
            <label :class="{ 'field-missing': campoPendente('sexo') }">Sexo<select v-model="form.sexo" v-bind="atributosCampo('sexo')"><option value="">Selecione</option><option value="MASCULINO">Masculino</option><option value="FEMININO">Feminino</option><option v-if="!exigeComplementares || form.sexo === 'NÃO INFORMADO'" value="NÃO INFORMADO" :disabled="exigeComplementares">Não informado</option><option v-if="!exigeComplementares || form.sexo === 'NÃO ESPECIFICADO'" value="NÃO ESPECIFICADO" :disabled="exigeComplementares">Não especificado</option></select><small v-if="exigeComplementares">Informe masculino ou feminino para verificar a exigência do certificado militar.</small></label>
            <label class="wide">Nacionalidade<TextInput v-model="form.nacionalidade" maxlength="100" /></label>
            <label class="wide" :class="{ 'field-missing': campoPendente('nomeMae') }">Nome da mãe<TextInput v-model="form.nomeMae" v-bind="atributosCampo('nomeMae')" maxlength="200" /></label>
            <label class="wide" :class="{ 'field-missing': campoPendente('nomePai') }">Nome do pai<TextInput v-model="form.nomePai" v-bind="atributosCampo('nomePai')" maxlength="200" :readonly="form.nomePai === 'NÃO INFORMADO'" /><span><button type="button" class="field-action" @click="form.nomePai = form.nomePai === 'NÃO INFORMADO' ? '' : 'NÃO INFORMADO'">{{ form.nomePai === 'NÃO INFORMADO' ? 'Informar nome do pai' : 'Nome do pai não informado' }}</button></span></label>
            <label :class="{ 'field-missing': campoPendente('estadoCivil') }">Estado civil<select v-model="form.estadoCivil" v-bind="atributosCampo('estadoCivil')"><option value="">Selecione</option><option v-for="estado in estadosCivis" :key="estado" :value="estado">{{ estado }}</option></select></label>
            <label :class="{ 'field-missing': campoPendente('grauInstrucao') }">Grau de instrução<select v-model="form.grauInstrucao" v-bind="atributosCampo('grauInstrucao')"><option value="">Selecione</option><option v-for="grau in grausInstrucao" :key="grau" :value="grau">{{ grau }}</option></select></label>
            <label class="wide" :class="{ 'field-missing': campoPendente('raca') }">Raça/cor<select v-model="form.raca" v-bind="atributosCampo('raca')"><option value="">Selecione</option><option v-for="raca in racas" :key="raca" :value="raca">{{ raca }}</option></select><small>Confira sua autodeclaração ou escolha “prefiro não informar”.</small></label>
            <label :class="{ 'field-missing': campoPendente('cidadeNascimento') }">Cidade de nascimento<TextInput v-model="form.cidadeNascimento" v-bind="atributosCampo('cidadeNascimento')" maxlength="200" /></label>
            <label :class="{ 'field-missing': campoPendente('ufNascimento') }">UF de nascimento<select v-model="form.ufNascimento" v-bind="atributosCampo('ufNascimento')"><option value="">Selecione</option><option v-for="uf in ufs" :key="uf" :value="uf">{{ uf }}</option><option value="EX">EXTERIOR</option></select></label>
            <h3 class="wide">Comprovante de residência</h3>
            <label v-for="field in textFields" :key="field.key" :class="{ wide: ['titularComprovante','logradouro'].includes(field.key), 'field-missing': campoPendente(field.key) }">{{ field.label }}<TextInput v-model="form[field.key]" v-bind="atributosCampo(field.key)" :uppercase="!field.numeric" :maxlength="field.max" /></label>
            <label :class="{ 'field-missing': campoPendente('uf') }">UF<select v-model="form.uf" v-bind="atributosCampo('uf')"><option value="">Selecione</option><option v-for="uf in ufs" :key="uf" :value="uf">{{ uf }}</option></select></label><label :class="{ 'field-missing': campoPendente('cep') }">CEP<TextInput v-model="form.cep" v-bind="atributosCampo('cep')" :uppercase="false" inputmode="numeric" maxlength="8" placeholder="Somente números" /></label>
            <h3 class="wide">Dependentes</h3>
            <p class="wide field-hint">Informe nome, CPF e nascimento de cada dependente ou declare que não possui dependentes.</p>
            <div class="wide dependent-options" :class="{ 'declaration-missing': declaracaoDependentesPendente }" role="radiogroup" aria-label="Possui dependentes" :aria-invalid="declaracaoDependentesPendente || undefined" :aria-required="exigeComplementares && !locked || undefined"><label><input v-model="possuiDependentes" type="radio" name="possui-dependentes" :value="true" />Possuo dependentes</label><label><input v-model="possuiDependentes" type="radio" name="possui-dependentes" :value="false" />Não possuo dependentes</label><small v-if="declaracaoDependentesPendente" class="dependent-required">{{ possuiDependentes === true ? 'Adicione pelo menos um dependente.' : 'Informe se possui dependentes.' }}</small></div>
            <template v-if="possuiDependentes === true">
              <div v-for="(dep, index) in dependentes" :key="index" class="wide dependent-card"><div class="dependent-title"><b>Dependente {{ index + 1 }}</b><button type="button" class="icon-button" :aria-label="'Remover dependente ' + (index + 1)" @click="dependentes.splice(index, 1)"><Trash2 :size="17" /></button></div><label class="wide" :class="{ 'field-missing': dependentePendente(dep.nome) }">Nome completo<TextInput v-model="dep.nome" v-bind="atributosDependente(dep.nome)" maxlength="200" autocomplete="off" /></label><label :class="{ 'field-missing': dependentePendente(dep.cpf) }">CPF<MaskedInput v-model="dep.cpf" v-bind="atributosDependente(dep.cpf)" mask="cpf" /></label><label :class="{ 'field-missing': dependentePendente(dep.dataNascimento) }">Data de nascimento<input v-model="dep.dataNascimento" v-bind="atributosDependente(dep.dataNascimento)" type="date" min="1900-01-01" /></label></div>
              <button type="button" class="secondary add-dependent wide" :disabled="dependentes.length >= 50" @click="adicionarDependente"><Plus :size="16" />Adicionar dependente</button>
            </template>
          </fieldset>
          <p v-if="!locked && !canConfirm" class="locked-info">A coleta ainda está em andamento. Você pode salvar correções; a confirmação será liberada após receber CNH ou RG e CPF, comprovante de residência, Carteira de Trabalho Digital em PDF e título de eleitor. Para sexo masculino, também é necessário o certificado de reservista ou de dispensa, com número e série, solicitado por último. Se o sexo não estiver identificado, informe-o no atendimento para concluir essa verificação.</p>
          <p v-if="!publicMode && item.confirmadoUsuarioEm" class="locked-info">Dados confirmados pelo candidato em {{ dataHoraBR(item.confirmadoUsuarioEm) }}. A conferência interna ainda pode ser realizada.</p>
          <section v-if="!publicMode && canConfirm && !item.confirmadoUsuarioEm" class="candidate-link"><h3>Conferência pelo candidato</h3><p>Salve suas correções antes de gerar o link. O link vale por 48 horas e substitui o anterior.</p><button type="button" class="secondary" :disabled="busy || snapshot() !== savedSnapshot" @click="generateLink">{{ linkUrl ? 'Gerar novo link' : 'Gerar link de conferência' }}</button><template v-if="linkUrl"><label>Link individual<TextInput :model-value="linkUrl" :uppercase="false" readonly @focus="($event.target as HTMLInputElement).select()" /></label><small>Válido até {{ dataHoraBR(linkExpires) }}</small><button type="button" class="secondary" @click="copyLink">{{ copied ? 'Copiado' : 'Copiar link' }}</button></template></section>
          <label v-if="canConfirm" class="confirm-check"><input v-model="checked" type="checkbox" :disabled="busy" />{{ publicMode ? 'Conferi meus dados e desejo enviá-los para análise da equipe responsável.' : 'Conferi os dados com os documentos recebidos. Confirmar encerra a coleta, sem marcar como integrado.' }}</label>
          <p v-if="notice" class="form-success" role="status">{{ notice }}</p>
        </section>
      </div>
      <footer class="conference-footer"><button type="button" class="secondary" :disabled="busy" @click="close">{{ locked ? 'Fechar' : 'Cancelar' }}</button><button v-if="!locked && !publicMode" type="submit" class="secondary" :disabled="busy"><Save :size="15" />{{ busy ? 'Salvando…' : 'Salvar correções' }}</button><button v-if="canConfirm" type="button" class="primary" :disabled="busy || !checked" @click="save(true)"><Check :size="16" />{{ publicMode ? 'Confirmar e enviar meus dados' : 'Confirmar conferência' }}</button></footer>
    </form>
  </section></div></Teleport>
</template>

<style scoped>
.field-hint{font-size:11px;line-height:1.6;color:#718479;margin:0}.field-action{background:none;border:0;color:#28775e;text-decoration:underline;padding:3px 0;font-size:11px;text-align:left}.dependent-options{display:flex;gap:16px;flex-wrap:wrap}.data-pane .dependent-options label{display:flex;flex-direction:row;align-items:center}.dependent-options input[type=radio]{width:15px;height:15px;accent-color:#28775e}.dependent-card{display:grid;grid-template-columns:1fr 1fr;gap:12px;padding:14px;border:1px solid #dce7df;border-radius:8px;background:#f8fbf9}.dependent-title{grid-column:1/-1;display:flex;align-items:center;justify-content:space-between;font-size:12px;color:#41614d}.add-dependent{display:flex;align-items:center;justify-content:center;gap:7px;padding:10px;border-radius:7px;font-size:12px}
.image-view.pdf-view{padding:0;display:flex;min-height:260px}.document-pdf{border:0;width:100%;height:100%;min-height:260px;flex:1}.pdf-open-button{display:inline-flex;align-items:center;justify-content:center;padding:10px 14px;border-radius:7px;font-size:11px;text-decoration:none;font-weight:500}.pdf-open-button:hover{background:#20634e;border-color:#20634e}.pdf-open-button:focus-visible{outline:2px solid #28775e;outline-offset:3px}
.conference-alert{position:fixed;top:max(16px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);z-index:100;width:560px;max-width:calc(100% - 24px);display:flex;align-items:flex-start;gap:12px;padding:16px;background:#fff5f2;border:1px solid #edb9ad;border-radius:12px;box-shadow:0 8px 32px #4b211c26;color:#a43627}.conference-alert p{flex:1;min-width:0;margin:0;font-size:13px;line-height:1.6;overflow-wrap:anywhere}.alert-icon{flex-shrink:0;margin-top:2px}.conference-alert button{display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;width:30px;height:30px;margin:-4px -4px 0 0;background:transparent;border:0;border-radius:6px;color:inherit}.conference-alert button:hover{background:#a4362710}.conference-alert-enter-active,.conference-alert-leave-active{transition:transform .25s ease,opacity .25s ease}.conference-alert-enter-from,.conference-alert-leave-to{transform:translate(-50%,calc(-100% - 32px));opacity:0}@media(prefers-reduced-motion:reduce){.conference-alert-enter-active,.conference-alert-leave-active{transition:none}}
.conference-backdrop{position:fixed;inset:0;background:#122d2366;backdrop-filter:blur(3px);z-index:60;display:flex;align-items:center;justify-content:center;padding:22px}.conference{width:1180px;max-width:100%;height:min(880px,94dvh);background:#fff;border-radius:15px;box-shadow:0 25px 80px #14271e40;display:flex;flex-direction:column;overflow:hidden;outline:none}.conference>header{padding:19px 24px;border-bottom:1px solid #e7eee9;display:flex;align-items:center;justify-content:space-between;flex-shrink:0}.conference-heading{display:flex;align-items:center;gap:12px}.conference-heading small{font-size:9px;color:#8d9b92;letter-spacing:1px}.conference h2{font-size:19px;margin:4px 0;color:#2c493a}.conference-icon{display:grid;place-items:center;width:40px;height:40px;background:#eaf5ef;border-radius:10px;color:#28775e}.icon-button{display:inline-flex;align-items:center;justify-content:center;background:none;border:0;color:#647e6e;width:30px;height:30px;padding:4px;border-radius:5px}.icon-button:hover{background:#e6f0e9}.conference-form{display:flex;flex-direction:column;min-height:0;flex:1}.conference-info{display:flex;gap:14px;align-items:center;flex-wrap:wrap;padding:12px 24px;background:#f8faf9;font-size:11px;border-bottom:1px solid #eaf0ec}.conference-info b{color:#28775e;font-size:10px;background:#eaf4ee;padding:5px 8px;border-radius:10px}.conference-info small{color:#7e8d83}.conference-columns{display:grid;grid-template-columns:1fr 1fr;min-height:0;flex:1;overflow:hidden}.document-pane{display:flex;flex-direction:column;min-height:0;padding:20px;border-right:1px solid #e9eeeb;background:#fcfdfc}.data-pane{padding:22px;overflow:auto}.conference h3{font-size:13px;margin:0 0 13px;color:#41614d}.pane-title{display:flex;justify-content:space-between;gap:10px}.pane-title small{font-size:10px;color:#85968a}.document-tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}.document-tabs button{background:#fff;color:#6a7c70;border:1px solid #dfe8e1;border-radius:7px;padding:8px 10px;font-size:10px}.document-tabs button.selected{background:#e8f4ed;border-color:#82b39a;color:#28775e}.document-tabs small{opacity:.65;margin-left:4px}.image-toolbar{display:flex;align-items:center;gap:5px;font-size:10px;padding:4px 0 9px;color:#7f8e84}.image-toolbar small{margin-right:auto}.image-view{flex:1;min-height:220px;overflow:auto;background:#eef2ef;border:1px solid #e1e8e3;border-radius:8px;padding:16px;position:relative}.image-view>p{font-size:12px;color:#73857a;text-align:center;margin:65px 10px}.image-canvas{position:relative;min-width:0;margin:0 auto}.image-view img{position:absolute;left:50%;top:50%;display:block;max-width:none;height:auto;transform-origin:center}.document-hint{font-size:10px;line-height:1.6;color:#91a096;margin:10px 0 0}.pane-description{font-size:11px;color:#8a9a90;margin:0 0 18px}.data-pane fieldset{border:0;padding:0;margin:0;display:grid;grid-template-columns:1fr 1fr;gap:15px}.data-pane label{display:flex;flex-direction:column;gap:7px;font-size:11px;color:#546d5d}.data-pane input,.data-pane select{width:100%;min-width:0;border:1px solid #dce6df;background:#fff;border-radius:7px;padding:10px;color:#344c3e;font-size:12px}.data-pane input:focus,.data-pane select:focus{outline:2px solid #8cbea2;outline-offset:1px}.data-pane fieldset:disabled input,.data-pane fieldset:disabled select{background:#f4f7f5;color:#718479}.wide{grid-column:1/-1}.data-pane fieldset h3{margin:12px 0 0}.data-pane .confirm-check{flex-direction:row;align-items:flex-start;gap:9px;background:#eef7f1;padding:12px;border-radius:7px;margin-top:20px;line-height:1.6}.confirm-check input{width:15px;height:15px;flex-shrink:0;margin-top:3px;accent-color:#28775e}.locked-info{font-size:11px;line-height:1.7;padding:12px;background:#fff7e7;border-radius:7px;color:#8c6c38}.form-error,.form-success{font-size:12px;line-height:1.6;padding:12px;border-radius:7px}.form-error{background:#fff0ed;color:#b24031}.form-success{background:#edf7f0;color:#28775e}.conference-footer{position:static;left:auto;right:auto;bottom:auto;height:auto;display:flex;justify-content:flex-end;gap:9px;padding:16px 24px;border-top:1px solid #e5ece7;background:#fff;flex-shrink:0;z-index:auto}.conference-footer button{display:inline-flex;align-items:center;justify-content:center;gap:7px;border-radius:7px;padding:10px 14px;font-size:11px}.secondary{border:1px solid #dce7df;background:#fff;color:#597362}.primary{border:1px solid #28775e;background:#28775e;color:#fff}.conference button:disabled{opacity:.45;cursor:default}.conference button:focus-visible{outline:2px solid #28775e;outline-offset:2px}.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)}@media(max-width:800px){.conference-backdrop{padding:10px}.conference{height:96dvh}.conference-columns{display:block;overflow:auto}.document-pane{height:420px;border-right:0;border-bottom:1px solid #e9eeeb}.data-pane{overflow:visible}.conference-footer{flex-wrap:wrap;padding:12px}.conference-footer button{flex:1}.conference-info{padding:12px 18px;gap:8px}.conference h2{font-size:16px}.conference>header{padding:15px 18px}}@media(prefers-reduced-motion:reduce){.image-canvas,.image-view img{transition:none}}
.document-pane,.data-pane{min-width:0}.image-view{min-width:0;width:100%}.image-view.has-image{cursor:grab;touch-action:none;user-select:none;overscroll-behavior:contain;scroll-behavior:auto}.image-view.dragging{cursor:grabbing}.image-view img{user-select:none;-webkit-user-drag:none}.image-view:focus-visible{outline:2px solid #28775e;outline-offset:2px}
.candidate-info{padding:14px 24px;background:#edf7f0;color:#52765e;font-size:12px;line-height:1.7}.candidate-info small{display:block;margin-top:5px;color:#788d7c}.public-conference{background:#f2f7f4;backdrop-filter:none}.public-conference .conference{height:96dvh}.candidate-link{margin:18px 0;border:1px solid #d8e7dc;border-radius:8px;padding:14px;font-size:11px;line-height:1.6;background:#f8fbf9}.candidate-link p{color:#7c9081}.candidate-link button{padding:8px 12px;border-radius:6px;font-size:11px;margin:6px 0}.candidate-link label{margin-top:8px}.candidate-link small{display:block;color:#7c9081}
.data-pane label.field-missing{color:#b24031}.data-pane label.field-missing::after{content:'Preenchimento obrigatório';font-size:10px;line-height:1.4;font-weight:500;color:#b24031}.data-pane .field-missing :deep(input),.data-pane .field-missing select{border-color:#d96b5b;background:#fff8f6}.data-pane .field-missing :deep(input:focus),.data-pane .field-missing select:focus{outline-color:#d96b5b}.dependent-options.declaration-missing{padding:12px;border:1px solid #d96b5b;border-radius:7px;background:#fff8f6}.data-pane .declaration-missing label,.dependent-required{color:#b24031}.dependent-required{flex-basis:100%;font-size:10px;line-height:1.4}
</style>
