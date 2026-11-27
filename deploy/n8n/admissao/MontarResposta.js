const estado = $input.first().json;
const entrada = $('Entrada da admissão').first().json;
const labels = {identificacao: 'CNH ou RG e CPF', rg_ou_cnh: 'RG ou CNH', cpf_ou_cnh: 'CPF ou CNH', cpf: 'CPF', rg: 'RG', comprovante_residencia: 'comprovante de residência', ctps_digital: 'Carteira de Trabalho Digital em PDF'};
const faltantes = Array.isArray(estado.faltantes) ? estado.faltantes : ['identificacao','comprovante_residencia','ctps_digital'];
const leitura = $('Preparar resultado da leitura').isExecuted
  ? $('Preparar resultado da leitura').first().json : null;
const contextoConversa = {
  mensagemUsuario: entrada.texto.replace(/(?:\d[.\- ]?){8,}/g, '[número omitido]').slice(0, 1800),
  tipoEntrada: entrada.tipoEntrada,
  status: estado.status,
  documentosPendentes: faltantes.map(tipo => labels[tipo]),
  resultadoLeitura: leitura?.resultado ?? null,
  orientacaoNecessaria: entrada.tipoEntrada === 'arquivo_invalido' ? entrada.motivo : leitura?.feedback ?? '',
  coletaCompleta: estado.status === 'aguardando_conferencia' && faltantes.length === 0,
};
let mensagemResposta = '';
if (estado.status === 'aguardando_conferencia' && faltantes.length === 0) {
  mensagemResposta = 'A identificação, o comprovante de residência e a Carteira de Trabalho Digital foram recebidos e estão aguardando conferência dos dados. A confirmação será feita na próxima etapa.';
} else {
  let feedback = '';
  if ($('Preparar resultado da leitura').isExecuted) feedback = $('Preparar resultado da leitura').first().json.feedback ?? '';
  if (entrada.tipoEntrada === 'arquivo_invalido') feedback = entrada.motivo;
  const aguardando = /\b(aguard|vou|envio|enviar|tirar|foto|procur|obrigad|beleza|certo|ok)\b/i.test(entrada.texto);
  if (entrada.tipoEntrada === 'texto' && aguardando) {
    mensagemResposta = 'Combinado! Fico aguardando. Ainda falta receber: ' + faltantes.map(tipo => labels[tipo]).join(', ') + '.';
  } else {
    mensagemResposta = (feedback ? feedback + '\n\n' : ['imagem','pdf'].includes(entrada.tipoEntrada) ? 'Documento recebido.\n\n' : 'Vamos reunir os documentos do titular para a admissão.\n\n')
      + 'Ainda falta: ' + faltantes.map(tipo => labels[tipo]).join(', ') + '. Envie uma foto por mensagem para identificação e comprovante. Para a Carteira de Trabalho Digital, envie o PDF exportado pelo aplicativo, incluindo os dados pessoais. Pode enviar em qualquer ordem.';
  }
}
return [{json: {instancia: entrada.instancia, remoteJid: entrada.remoteJid,
  processoId: entrada.processoId, faltantes, status: estado.status, mensagemResposta, contextoConversa}}];
