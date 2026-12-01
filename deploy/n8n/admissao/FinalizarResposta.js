const base = $('Montar resposta').first().json;
const retorno = $input.first().json;
const contexto = base.contextoConversa;
const proximo = {identificacao: 'documento de identificação (CNH ou RG e CPF)', rg_ou_cnh: 'RG ou da CNH', cpf_ou_cnh: 'CPF ou da CNH', cpf: 'CPF', rg: 'RG', comprovante_residencia: 'comprovante de residência', ctps_digital: 'Carteira de Trabalho Digital em PDF', titulo_eleitor: 'título de eleitor', reservista: 'certificado de reservista ou de dispensa de incorporação'}[base.faltantes[0]];
// Avisos técnicos têm uma única fonte. Não concatenar a reescrita da IA ao aviso.
if (!contexto.coletaCompleta && contexto.orientacaoNecessaria?.trim()) {
  let mensagemResposta = contexto.orientacaoNecessaria.trim();
  if (['titulo_invalido','titulo_incompleto','reservista_incompleto','documento_incompleto','divergencia_titular'].includes(contexto.resultadoLeitura)) return [{json: {...base, mensagemResposta, respostaHumanizada: false}}];
  if (proximo && base.faltantes[0] !== 'ctps_digital' && contexto.resultadoLeitura === 'falha_leitura' && !/instantes|agora|temporar/i.test(mensagemResposta)) {
    mensagemResposta = 'Não consegui ler os dados dessa foto. Pode enviar uma nova foto do ' + proximo + ', mais nítida e sem cortes?';
  } else if (proximo && base.faltantes[0] !== 'ctps_digital' && contexto.resultadoLeitura === 'parcial') {
    mensagemResposta = 'Consegui ler parte dos dados, mas a leitura ainda está incompleta. Para continuar, envie uma foto nítida do ' + proximo + ', mostrando o documento inteiro.';
  } else if (proximo && base.faltantes[0] !== 'ctps_digital' && contexto.resultadoLeitura === 'nao_identificado') {
    mensagemResposta = 'Não identifiquei um documento de cadastro nessa imagem. Pode enviar uma foto legível do ' + proximo + '?';
  } else if (proximo && !['divergencia_cpf','cnh_incompleta'].includes(contexto.resultadoLeitura)) {
    mensagemResposta += '\n\nDocumento pendente: ' + proximo + '.';
  }
  return [{json: {...base, mensagemResposta, respostaHumanizada: false}}];
}
let acolhimento = '';
try {
  const output = retorno.output;
  const resposta = typeof output === 'string'
    ? JSON.parse(output.match(/\{[\s\S]*\}/)?.[0] ?? '') : output;
  if (typeof resposta?.acolhimento === 'string') acolhimento = resposta.acolhimento.trim();
} catch { /* Resposta inválida ou falha da IA mantém a mensagem determinística. */ }
const inseguro = /https?:|www\.|wa\.me|[<>{}]|\d{5,}|\b(aprovad|admitid|contratad|finalizad|validad|conclu[ií]d|protocolo|senha|link)/i;
// O sistema dá a instrução de envio. Não repetir uma instrução já escrita pela IA.
const repeteOrientacao = /\b(envie|enviar|mande|mandar|falta|faltam|pendentes?)\b/i;
const mencionaPendente = {
  identificacao: /\b(cnh|rg|cpf|identifica[çc][ãa]o)\b/i,
  rg_ou_cnh: /\b(rg|cnh)\b/i, cpf_ou_cnh: /\b(cpf|cnh)\b/i,
  cpf: /\bcpf\b/i, rg: /\brg\b/i,
  ctps_digital: /\b(ctps|carteira)\b/i,
  comprovante_residencia: /\b(comprovante|resid[êe]ncia)\b/i,
  titulo_eleitor: /\b(t[íi]tulo|eleitor)\b/i,
  reservista: /\b(reservista|certificado|dispensa)\b/i,
};
const afirmaRecebimento = /\b(recebi|recebemos|recebid[oa]s?|salv[oa]s?|guardad[oa]s?|analisad[oa]s?)\b/i;
let respostaHumanizada = !!acolhimento && acolhimento.length <= 350
  && !inseguro.test(acolhimento) && !repeteOrientacao.test(acolhimento)
  && !afirmaRecebimento.test(acolhimento)
  && !base.faltantes.some(tipo => mencionaPendente[tipo]?.test(acolhimento));
// Confirmações factuais são montadas com o que foi efetivamente salvo/consultado.
if (contexto.confirmacaoRecebimento) {
  acolhimento = contexto.confirmacaoRecebimento;
  respostaHumanizada = false;
} else if (!respostaHumanizada) {
  acolhimento = contexto.apenasAguardar ? 'Combinado! Fico aguardando.'
    : contexto.coletaCompleta ? 'Obrigado pelo envio.' : 'Vamos continuar com seu cadastro.';
}
if (contexto.apenasAguardar && !contexto.coletaCompleta) {
  return [{json: {...base, mensagemResposta: acolhimento, respostaHumanizada}}];
}
let orientacao;
if (contexto.coletaCompleta) {
  orientacao = 'Os documentos necessários estão guardados. Seu cadastro está aguardando conferência dos dados; a confirmação será feita na próxima etapa.';
} else {
  if (!proximo) return [{json: {...base, mensagemResposta: acolhimento, respostaHumanizada}}];
  orientacao = base.faltantes[0] === 'identificacao'
    ? 'Para a identificação, envie sua CNH ou o RG e o CPF, uma foto por mensagem.'
    : base.faltantes[0] === 'ctps_digital' ? 'Para continuar, envie a Carteira de Trabalho Digital em PDF, exportada pelo aplicativo e incluindo os dados pessoais.'
    : base.faltantes[0] === 'titulo_eleitor' ? 'Para continuar, envie uma foto legível do título de eleitor ou o PDF exportado pelo e-Título, mostrando nome e inscrição eleitoral.'
    : base.faltantes[0] === 'reservista' ? 'Falta a última etapa: envie uma foto legível do certificado de reservista ou de dispensa de incorporação, mostrando seu nome, o número do certificado e a série.'
    : 'Para continuar, envie uma foto legível do ' + proximo + '.';
}
// Destinatário, pendências e status continuam vindo do banco, nunca da IA.
return [{json: {...base, mensagemResposta: acolhimento + '\n\n' + orientacao, respostaHumanizada}}];
