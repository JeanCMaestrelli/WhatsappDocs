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
  // Mantém imagem/base64 e os demais campos recebidos da Evolution.
  const data = { ...body.data, message: { ...body.data.message } };
  if (data.messageType === 'extendedTextMessage') {
    data.messageType = 'conversation';
    data.message.conversation = data.message.extendedTextMessage?.text ?? '';
  }
  return { ...item, pairedItem: { item: index }, json: {
    body: { ...body, data }, viaUra, celular: '55' + nacional, remoteJid,
    instancia: viaUra ? entrada.instancia : body.instance,
    processoId: viaUra ? entrada.processoId : null,
    pessoaId: viaUra ? entrada.pessoaId : null,
    etapa: viaUra ? entrada.etapa : null,
  } };
});
