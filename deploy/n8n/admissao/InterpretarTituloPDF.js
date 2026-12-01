// Texto da primeira página do PDF do e-Título. Não usa nome de arquivo,
// código de validação, QR Code ou dados do cadastro para preencher a extração.
const rejeitar = (resultado, feedback) => [{json: {dados: {}, identificados: [], completos: [], validado: false, resultado, feedback, releituraNecessaria: false}}];
const leitura = $input.first().json;
const texto = (Array.isArray(leitura.text) ? leitura.text[0] : leitura.text) ?? '';
if (typeof texto !== 'string' || texto.length > 200000 || !/T[IÍ]TULO\s+ELEITORAL/i.test(texto) || !/JUSTI[CÇ]A\s+ELEITORAL/i.test(texto)) {
  return rejeitar('titulo_invalido', 'Não identifiquei um título eleitoral nesse PDF. Envie o PDF exportado pelo e-Título ou uma foto nítida do título físico.');
}
const normal = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();
const linhas = texto.split(/\r?\n/).map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
const rotulos = /^(NOME D[OA] ELEITOR(?:A)?|INSCRICAO|N[º°O]?\s*INSCRICAO|DATA DE NASCIMENTO|FILIACAO|ZONA|SECAO|DATA DE EMISSAO|MUNICIPIO\s*\/\s*UF|CODIGO DE VALIDACAO|TITULO ELEITORAL|JUSTICA ELEITORAL|REPUBLICA FEDERATIVA DO BRASIL)$/;
function campo(rotulo, validar) {
  const encontrados = new Set();
  for (let i = 0; i < linhas.length; i++) {
    const linha = normal(linhas[i]);
    if (!rotulo.test(linha)) continue;
    // Há versões com valor antes do rótulo e outras com valor depois.
    for (const j of [i - 1, i + 1]) {
      const valor = linhas[j];
      if (valor && !rotulos.test(normal(valor)) && validar(valor)) encontrados.add(valor);
    }
  }
  return encontrados.size === 1 ? [...encontrados][0] : null;
}
const nome = campo(/^NOME D[OA] ELEITOR(?:A)?$/, s => /^[\p{L}][\p{L} '\-.]{2,199}$/u.test(s) && s.trim().split(/\s+/).length >= 2);
const inscricao = campo(/^(?:N[º°O]?\s*)?INSCRICAO$/, s => /^[0-9 .-]+$/.test(s) && s.replace(/\D/g, '').length === 12);
const dados = {nome, titulo_eleitor: inscricao?.replace(/\D/g, '') ?? null};
const erro = validarDocumentoAdicional(dados, 'titulo_eleitor');
if (erro) return rejeitar(...erro);
return [{json: {dados, identificados: ['titulo_eleitor'], completos: ['titulo_eleitor'], validado: true, resultado: 'validado', feedback: '', releituraNecessaria: false}}];
