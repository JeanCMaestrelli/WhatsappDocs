const body = $input.first().json.body;
if (!body || typeof body !== 'object') throw new Error('Mensagem recebida fora do formato esperado.');
const data = body.data;
const key = data?.key;
if (!key || key.fromMe === true || key.fromMe === 'true') return [];
if (body.event && String(body.event).replace(/[._]/g, '').toLowerCase() !== 'messagesupsert') return [];
const jids = [key.remoteJid, key.remoteJidAlt].filter(jid => typeof jid === 'string');
const jid = jids.find(value => value.endsWith('@s.whatsapp.net'));
if (!jid) return []; // Ignora grupos, status, broadcasts e LIDs sem telefone identificado.
const telefoneRecebido = jid.split('@')[0].replace(/\D/g, '');
let nacional = telefoneRecebido;
if (nacional.startsWith('55') && [12, 13].includes(nacional.length)) nacional = nacional.slice(2);
if (nacional.length === 10) nacional = nacional.slice(0, 2) + '9' + nacional.slice(2);
if (!/^[1-9]{2}9\d{8}$/.test(nacional)) return [];
const celular = '55' + nacional;
const instancia = String(body.instance ?? '').trim();
const mensagemId = String(key.id ?? '').trim();
if (!instancia || !mensagemId) throw new Error('Instancia ou identificador da mensagem ausente.');
// Consulta também os registros legados sem nono dígito ou sem DDI.
const alternativas = [celular, celular.slice(0, 4) + celular.slice(5), nacional];
// Desembrulha apenas para leitura; o evento original enviado aos subfluxos é mantido.
let message = data.message ?? {};
for (let depth = 0; depth < 5; depth++) {
  const wrapped = message.documentWithCaptionMessage?.message
    ?? message.ephemeralMessage?.message
    ?? message.viewOnceMessage?.message
    ?? message.viewOnceMessageV2?.message;
  if (!wrapped || typeof wrapped !== 'object') break;
  message = wrapped;
}
const bloqueados = ['albumMessage', 'audioMessage', 'videoMessage'];
let tipoMensagem = data.messageType ?? 'desconhecido';
if (bloqueados.includes(data.messageType)) {
  tipoMensagem = data.messageType;
} else if (message.albumMessage) {
  tipoMensagem = 'albumMessage';
} else if (message.audioMessage) {
  tipoMensagem = 'audioMessage';
} else if (message.videoMessage) {
  tipoMensagem = 'videoMessage';
} else if (message.imageMessage) {
  tipoMensagem = 'imageMessage';
} else if (message.documentMessage) {
  tipoMensagem = 'documentMessage';
} else if (message.stickerMessage) {
  tipoMensagem = 'stickerMessage';
} else if (typeof message.conversation === 'string' || typeof message.extendedTextMessage?.text === 'string') {
  tipoMensagem = 'conversation';
}
const texto = String(message.conversation ?? message.extendedTextMessage?.text
  ?? message.imageMessage?.caption ?? message.documentMessage?.caption ?? '').trim();
const comando = texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
return [{ json: {
  instancia, celular, remoteJid: jid, mensagemId,
  celularesConsulta: [alternativas[0], alternativas[1] ?? alternativas[0], alternativas[2] ?? alternativas[0]],
  texto, tipoMensagem,
  comandoMenu: tipoMensagem === 'conversation' && ['cancelar', 'sair', 'menu', 'inicio', 'voltar'].includes(comando),
  eventoOriginal: body
} }];
