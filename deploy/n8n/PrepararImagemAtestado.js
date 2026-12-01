// Somente imagens são aceitas pelo OCR de atestados. PDFs recebem orientação,
// sem enviar bytes de PDF ao recurso Analyze image.
const entrada = $('Entrada da mensagem').first().json;
const imagem = entrada.midia?.imagem;
const mimetype = entrada.midia?.mimetype;
const midiaAceita = ['imageMessage', 'documentMessage'].includes(entrada.body?.data?.messageType)
  && ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(mimetype)
  && typeof imagem === 'string' && imagem.trim().length > 0;
return [{ json: {
  celular: entrada.celular, mimetype, imagem, midiaAceita,
  mensagemResposta: midiaAceita ? ''
    : 'Para enviar seu atestado, envie uma foto legível do documento, uma por vez. Neste atendimento não consigo analisar PDF ou outros tipos de arquivo.',
} }];
