const mensagem = $('Normalizar mensagem').first().json;
return [{ json: {
  destino: 'menu', instancia: mensagem.instancia, remoteJid: mensagem.remoteJid, celular: mensagem.celular,
  mensagemResposta: 'Encerrei o atendimento em aberto. Para iniciar outro, digite o número da opção desejada:\n\n'
    + '1 - Atestados\n2 - Admissão digital'
} }];
