// Incorporado aos interpretadores. O cadastro é usado apenas para comparação,
// nunca para completar a leitura de um nome ou número ilegível.
function validarDocumentoAdicional(dados, tipo) {
  const consulta = $('Consultar solicitação').first().json;
  const normal = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
  const nome = normal(dados.nome);
  if (!nome || nome.split(' ').length < 2) return ['documento_incompleto', 'Não consegui ler o nome do titular. Envie outra foto mostrando o documento inteiro e o nome com nitidez.'];
  const extraidos = consulta.dados_extraidos ?? {};
  const nomeReferencia = extraidos.ctps_digital?.nome ?? extraidos.cnh?.nome ?? extraidos.rg?.nome ?? extraidos.cpf?.nome ?? consulta.nome_cadastro;
  if (!normal(nomeReferencia) || nome !== normal(nomeReferencia)) return ['divergencia_titular', 'O nome lido no documento não corresponde ao titular do cadastro. Confira se enviou o documento correto; se o nome do cadastro estiver diferente, peça a conferência ao responsável.'];
  if (tipo === 'titulo_eleitor' && (!/^\d{12}$/.test(dados.titulo_eleitor ?? '') || /^(\d)\1{11}$/.test(dados.titulo_eleitor))) {
    return ['titulo_incompleto', 'Não consegui ler a inscrição eleitoral completa. Envie uma foto nítida do título físico ou o PDF exportado pelo e-Título, mostrando o nome e a inscrição.'];
  }
  if (tipo === 'reservista' && (!/^\d{1,30}$/.test(dados.reservista_numero ?? '') || !/^[A-Z0-9][A-Z0-9 ./-]{0,19}$/.test(dados.reservista_serie ?? ''))) {
    return ['reservista_incompleto', 'Para receber o documento militar, preciso ler o nome, o número do certificado e a série. Envie uma foto mais nítida desses campos, mostrando o documento inteiro.'];
  }
  return null;
}
