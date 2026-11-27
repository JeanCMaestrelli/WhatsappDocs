<script setup lang="ts">
import { ref } from 'vue'
import { Activity, CheckCircle2, LockKeyhole } from 'lucide-vue-next'
import AdmissaoConferencia from './AdmissaoConferencia.vue'
const props = defineProps<{ token: string }>()
const submitted = ref(false), closed = ref(false)
</script>
<template>
  <main class="candidate-page">
    <div class="candidate-brand"><Activity :size="23" /><b>whatsdocs</b></div>
    <section v-if="submitted" class="candidate-message" role="status"><CheckCircle2 :size="42" /><h1>Dados enviados para conferência</h1><p>Obrigado! Suas informações foram recebidas e serão analisadas pela equipe responsável.</p><p>Você pode fechar esta página. Este link já foi utilizado e não permite novas alterações.</p></section>
    <section v-else-if="closed" class="candidate-message"><LockKeyhole :size="35" /><h1>Conferência dos seus dados</h1><p>Se ainda não enviou a confirmação, você pode continuar enquanto o link estiver válido.</p><button @click="closed = false">Continuar conferência</button></section>
    <section v-else-if="!/^[a-f0-9]{64}$/.test(props.token)" class="candidate-message" role="alert"><LockKeyhole :size="35" /><h1>Link indisponível</h1><p>Abra o link completo recebido no WhatsApp ou peça um novo link ao atendimento.</p></section>
    <AdmissaoConferencia v-else :id="0" :public-token="props.token" @close="closed = true" @saved="submitted = true" />
  </main>
</template>
<style scoped>
.candidate-page{height:100dvh;overflow:auto;background:#f2f7f4;padding:28px 20px;color:#345541}.candidate-brand{display:flex;align-items:center;justify-content:center;gap:8px;color:#28775e;font-size:21px}.candidate-message{max-width:520px;margin:12vh auto 0;text-align:center;background:#fff;border:1px solid #dfebe3;padding:42px 30px;border-radius:16px;box-shadow:0 14px 60px #264e3810}.candidate-message>svg{color:#28775e}.candidate-message h1{font-size:23px;margin:22px 0 16px}.candidate-message p{font-size:14px;line-height:1.8;color:#73877a}.candidate-message button{background:#28775e;border:0;border-radius:8px;color:white;padding:12px 20px;font-size:14px}
</style>
