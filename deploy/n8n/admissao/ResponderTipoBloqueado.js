const entrada = $('Entrada da admissão').first().json;
const estado = $('Consultar solicitação').first().json;
const avisos = {
  albumMessage: 'Recebi várias fotos juntas. Para continuar, envie uma foto por mensagem e aguarde minha confirmação antes de enviar a próxima.',
  audioMessage: 'Para este cadastro, preciso dos documentos do cadastro, enviados como uma foto por mensagem; CTPS Digital e título de eleitor também podem ser enviados no PDF do aplicativo. Áudios não são aceitos. Envie uma foto por mensagem e aguarde minha confirmação antes de enviar a próxima.',
  videoMessage: 'Para este cadastro, preciso dos documentos do cadastro, enviados como uma foto por mensagem; CTPS Digital e título de eleitor também podem ser enviados no PDF do aplicativo. Vídeos não são aceitos. Envie uma foto por mensagem e aguarde minha confirmação antes de enviar a próxima.',
};
const mensagemResposta = avisos[entrada.tipoBloqueado];
if (!mensagemResposta) throw new Error('Tipo de mensagem não bloqueado.');
return [{json: {instancia: entrada.instancia, remoteJid: entrada.remoteJid,
  processoId: entrada.processoId, status: estado.status, faltantes: estado.faltantes,
  mensagemResposta, respostaHumanizada: false, tipoBloqueado: entrada.tipoBloqueado}}];
