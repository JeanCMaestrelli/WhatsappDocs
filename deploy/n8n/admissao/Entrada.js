const entrada = $input.first().json;
if (entrada.destino !== 'documentos' || !/^\d+$/.test(String(entrada.processoId))
    || !Number.isInteger(entrada.pessoaId) || entrada.pessoaId <= 0
    || !entrada.instancia || !entrada.mensagemId || !entrada.remoteJid?.endsWith('@s.whatsapp.net')) {
  throw new Error('Encaminhamento de admissão inválido. Use a entrada da URA.');
}
const body = entrada.eventoOriginal;
let message = body?.data?.message ?? {};
for (let i = 0; i < 3; i++) {
  const inner = message.documentWithCaptionMessage?.message ?? message.ephemeralMessage?.message ?? message.viewOnceMessage?.message;
  if (!inner) break;
  message = inner;
}
const tipoBloqueado = ['albumMessage','audioMessage','videoMessage'].find(tipo =>
  body?.data?.messageType === tipo || message[tipo] != null) ?? null;
const media = message.imageMessage ?? message.documentMessage;
const mime = String(media?.mimetype ?? '').split(';')[0].toLowerCase();
let base64 = typeof message.base64 === 'string' ? message.base64
  : typeof body?.data?.message?.base64 === 'string' ? body.data.message.base64 : '';
base64 = base64.replace(/^data:[^;,]+;base64,/, '').replace(/\s/g, '');
let tipoEntrada = tipoBloqueado || media ? 'arquivo_invalido' : 'texto';
let motivo = 'Envie fotos em JPG, PNG ou WebP. Para CTPS Digital ou título de eleitor, envie o PDF exportado pelo aplicativo correspondente. Limite de 10 MB por arquivo.';
if (!tipoBloqueado && media && ['image/jpeg','image/png','image/webp','application/pdf'].includes(mime)) {
  if (!base64) motivo = 'Não consegui acessar o arquivo. Pode enviá-lo novamente?';
  else if (base64.length > 13981016) motivo = 'O arquivo ultrapassa 10 MB. Envie um arquivo menor, mantendo os dados legíveis.';
  else if (base64.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(base64)) motivo = 'Não consegui abrir essa imagem. Envie a foto novamente.';
  else {
    const bytes = Buffer.from(base64, 'base64');
    const signatureOk = mime === 'image/jpeg' ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
      : mime === 'image/png' ? bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a'
      : mime === 'application/pdf' ? bytes.subarray(0, 5).toString() === '%PDF-'
      : bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP';
    if (signatureOk && bytes.length > 0 && bytes.length <= 10485760) tipoEntrada = mime === 'application/pdf' ? 'pdf' : 'imagem';
    else motivo = 'Não consegui abrir o arquivo. Envie novamente a foto ou o PDF original da CTPS Digital ou do e-Título, com até 10 MB.';
  }
}
return [{json: {processoId: entrada.processoId, pessoaId: entrada.pessoaId,
  instancia: entrada.instancia, remoteJid: entrada.remoteJid, celular: entrada.celular,
  mensagemId: entrada.mensagemId, texto: String(entrada.texto ?? '').slice(0, 4000),
  tipoEntrada, tipoBloqueado, motivo, imagem: ['imagem','pdf'].includes(tipoEntrada) ? base64 : '', mimetype: mime}}];
