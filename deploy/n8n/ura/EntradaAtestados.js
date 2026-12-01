return $input.all().map((item, index) => {
  const entrada = item.json;
  const viaUra = entrada.destino === 'atestados' && !!entrada.processoId;
  const body = viaUra ? entrada.eventoOriginal : entrada.body;
  if (!body?.data?.key || !body?.data?.message) throw new Error('Mensagem de atestado fora do formato esperado.');
  const key = body.data.key;
  const remoteJid = viaUra ? entrada.remoteJid : [key.remoteJid, key.remoteJidAlt]
    .find(jid => typeof jid === 'string' && jid.endsWith('@s.whatsapp.net'));
  if (!remoteJid?.endsWith('@s.whatsapp.net')) throw new Error('Telefone do remetente não identificado.');
  let nacional = String(viaUra ? entrada.celular : remoteJid.split('@')[0]).replace(/\D/g, '');
  if (nacional.startsWith('55') && [12, 13].includes(nacional.length)) nacional = nacional.slice(2);
  if (nacional.length === 10) nacional = nacional.slice(0, 2) + '9' + nacional.slice(2);
  if (!/^[1-9]{2}9\d{8}$/.test(nacional)) throw new Error('Celular brasileiro inválido.');
  // A mídia pode vir como imagem ou como arquivo de imagem, inclusive envelopada.
  // Preserva o evento e centraliza os campos usados após a consulta de cadastro.
  let message = body.data.message;
  for (let depth = 0; depth < 5; depth++) {
    const wrapped = message.documentWithCaptionMessage?.message
      ?? message.ephemeralMessage?.message
      ?? message.viewOnceMessage?.message
      ?? message.viewOnceMessageV2?.message;
    if (!wrapped || typeof wrapped !== 'object') break;
    message = wrapped;
  }
  const data = { ...body.data, message: { ...message } };
  // O evento de álbum pode conter imageMessage representando uma de suas fotos.
  // A indicação explícita de mídia bloqueada tem prioridade sobre esse conteúdo.
  const bloqueados = ['albumMessage', 'audioMessage', 'videoMessage'];
  if (bloqueados.includes(body.data.messageType)) {
    data.messageType = body.data.messageType;
  } else if (data.message.albumMessage) {
    data.messageType = 'albumMessage';
  } else if (data.message.audioMessage) {
    data.messageType = 'audioMessage';
  } else if (data.message.videoMessage) {
    data.messageType = 'videoMessage';
  } else if (data.message.extendedTextMessage) {
    data.messageType = 'conversation';
    data.message.conversation = data.message.extendedTextMessage?.text ?? '';
  } else if (typeof data.message.conversation === 'string') {
    data.messageType = 'conversation';
  } else if (data.message.imageMessage) {
    data.messageType = 'imageMessage';
  } else if (data.message.documentMessage) {
    data.messageType = 'documentMessage';
  }
  const media = data.message.imageMessage ?? data.message.documentMessage;
  const midia = {
    mimetype: String(media?.mimetype ?? '').trim().toLowerCase(),
    imagem: data.message.base64 ?? body.data.message.base64 ?? body.data.base64 ?? media?.base64 ?? null,
  };
  return { ...item, pairedItem: { item: index }, json: {
    body: { ...body, data }, viaUra, celular: '55' + nacional, remoteJid,
    instancia: viaUra ? entrada.instancia : body.instance,
    processoId: viaUra ? entrada.processoId : null,
    pessoaId: viaUra ? entrada.pessoaId : null,
    etapa: viaUra ? entrada.etapa : null, midia,
  } };
});
