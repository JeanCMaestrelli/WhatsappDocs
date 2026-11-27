const base = $('Montar resposta').first().json;
const retorno = $input.first().json;
const contexto = base.contextoConversa;
const proximo = {identificacao: 'documento de identificação (CNH ou RG e CPF)', rg_ou_cnh: 'RG ou da CNH', cpf_ou_cnh: 'CPF ou da CNH', cpf: 'CPF', rg: 'RG', comprovante_residencia: 'comprovante de residência', ctps_digital: 'Carteira de Trabalho Digital em PDF'}[base.faltantes[0]];
// Avisos técnicos têm uma única fonte. Não concatenar a reescrita da IA ao aviso.
if (!contexto.coletaCompleta && contexto.orientacaoNecessaria?.trim()) {
  let mensagemResposta = contexto.orientacaoNecessaria.trim();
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
if (!acolhimento || acolhimento.length > 350 || inseguro.test(acolhimento)) {
  return [{json: {...base, respostaHumanizada: false}}];
}
let orientacao;
if (contexto.coletaCompleta) {
  orientacao = 'A identificação, o comprovante de residência e a Carteira de Trabalho Digital estão guardados. Seu cadastro está aguardando conferência dos dados; a confirmação será feita na próxima etapa.';
} else {
  if (!proximo) return [{json: {...base, respostaHumanizada: false}}];
  orientacao = base.faltantes[0] === 'identificacao'
    ? 'Para a identificação, envie sua CNH ou o RG e o CPF, uma foto por mensagem.'
    : base.faltantes[0] === 'ctps_digital' ? 'Para continuar, envie a Carteira de Trabalho Digital em PDF, exportada pelo aplicativo e incluindo os dados pessoais.'
    : 'Para continuar, envie uma foto legível do ' + proximo + '.';
}
// Destinatário, pendências e status continuam vindo do banco, nunca da IA.
return [{json: {...base, mensagemResposta: acolhimento + '\n\n' + orientacao, respostaHumanizada: true}}];
