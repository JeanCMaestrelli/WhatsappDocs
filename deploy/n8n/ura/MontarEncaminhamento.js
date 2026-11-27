const processo = $input.first().json;
const mensagem = $('Normalizar mensagem').first().json;
const pessoa = $('Verificar cadastro').first().json;
const primeiroNome = String(pessoa.nome ?? '').trim().split(/\s+/)[0];
const destino = processo.tipo === 'atestados' ? 'atestados'
  : processo.tipo === 'documentos' ? 'documentos' : 'triagem';
let mensagemResposta = '';
if (destino === 'triagem') {
  mensagemResposta = `Olá${primeiroNome ? ', ' + primeiroNome : ''}! Para continuar, digite o número da opção desejada:`
    + '\n\n1 - Atestados\n2 - Admissão digital'
    + '\n\nPara voltar a este menu durante um atendimento, envie cancelar, sair, início ou voltar.';
}
return [{ json: {
  processoId: String(processo.id), pessoaId: pessoa.id,
  instancia: mensagem.instancia, celular: mensagem.celular,
  remoteJid: mensagem.remoteJid, mensagemId: mensagem.mensagemId,
  destino, etapa: processo.etapa, status: processo.status,
  mensagemResposta, texto: mensagem.texto, eventoOriginal: mensagem.eventoOriginal,
  integracaoPendente: destino !== 'triagem'
} }];
