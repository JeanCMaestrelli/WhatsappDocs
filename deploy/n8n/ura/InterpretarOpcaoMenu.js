const mensagem = $('Normalizar mensagem').first().json;
const conteudo = mensagem.eventoOriginal?.data?.message ?? {};
// A escolha deve ser enviada como mensagem de texto, não como legenda de arquivo.
const temArquivo = mensagem.tipoMensagem !== 'conversation' || ['imageMessage','documentMessage','audioMessage','videoMessage','stickerMessage']
  .some(tipo => conteudo[tipo]);
const opcao = temArquivo ? '' : String(mensagem.texto ?? '').trim();
const destinos = { '1': 'atestados', '2': 'documentos' };
return [{ json: { intencao: destinos[opcao] ?? 'triagem', respostaTriagem: '' } }];
