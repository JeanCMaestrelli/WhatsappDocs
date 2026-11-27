<script setup lang="ts">
import { ref } from 'vue'
import { Clock3 } from 'lucide-vue-next'
import { atestadosRefreshSeconds, refreshOptions, saveRefreshInterval } from '../settings'

const feedback = ref('')
const failed = ref(false)
function changeInterval(event: Event) {
  const input = event.target as HTMLSelectElement
  failed.value = !saveRefreshInterval(Number(input.value))
  feedback.value = failed.value
    ? 'Não foi possível salvar. Verifique se o navegador permite o armazenamento de dados deste site.'
    : 'Preferência salva neste navegador.'
  if (failed.value) input.value = String(atestadosRefreshSeconds.value)
}
</script>

<template>
  <main id="configuracoes" class="content settings-content">
    <div class="page-title"><div><div class="overline"><i></i>PREFERÊNCIAS</div><h1>Configurações</h1><p>Personalize sua experiência neste navegador.</p></div></div>
    <section class="settings-card" aria-labelledby="refresh-settings-title">
      <div class="settings-heading"><div class="sum-icon"><Clock3 :size="20" /></div><div><h2 id="refresh-settings-title">Atualização dos atestados</h2><p>Escolha com que frequência a lista consulta novos documentos.</p></div></div>
      <label for="atestados-refresh">Intervalo de atualização automática</label>
      <select id="atestados-refresh" :value="atestadosRefreshSeconds" aria-describedby="refresh-help" @change="changeInterval"><option v-for="option in refreshOptions" :key="option.value" :value="option.value">{{ option.label }}</option></select>
      <p id="refresh-help" class="settings-help">A consulta automática funciona enquanto a tela de atestados estiver visível. Ao desativá-la, a lista será carregada ao entrar na tela; para atualizar novamente, recarregue a página.</p>
      <p class="settings-local-note">Esta preferência é salva somente neste navegador e não altera a configuração de outras pessoas.</p>
      <p v-if="feedback" class="settings-feedback" :class="{ 'settings-feedback-error': failed }" role="status">{{ feedback }}</p>
    </section>
  </main>
</template>

<style scoped>
.settings-content{overflow:auto;justify-content:flex-start}
.settings-card{background:#fff;border:1px solid var(--line);border-radius:10px;padding:24px;max-width:720px;flex-shrink:0}
.settings-heading{display:flex;align-items:center;gap:12px;margin-bottom:26px}
.settings-heading h2{font-size:15px;margin:0 0 5px}.settings-heading p{font-size:12px;color:#758179;margin:0;line-height:1.6}
.settings-card label{display:block;font-size:12px;font-weight:600;margin-bottom:9px}
.settings-card select{font:inherit;font-size:13px;width:100%;max-width:320px;border:1px solid #dce5df;background:white;border-radius:7px;padding:11px;color:#354a3f;cursor:pointer}
.settings-card select:focus-visible{outline:2px solid var(--green);outline-offset:2px}
.settings-help,.settings-local-note{font-size:12px;line-height:1.7;color:#758179;margin:12px 0 0}
.settings-local-note{border-top:1px solid var(--line);padding-top:16px;margin-top:20px}
.settings-feedback{font-size:12px;line-height:1.6;background:#eaf4ef;color:#286d56;padding:11px;border-radius:7px;margin:16px 0 0}
.settings-feedback-error{background:#fbefec;color:#9d3e2b}
@media(max-width:600px){.settings-card{padding:18px}.settings-card select{max-width:none}.settings-heading{align-items:flex-start}}
</style>
