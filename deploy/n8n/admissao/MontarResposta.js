const estado = $input.first().json;
const entrada = $('Entrada da admissão').first().json;
const labels = {identificacao: 'CNH ou RG e CPF', rg_ou_cnh: 'RG ou CNH', cpf_ou_cnh: 'CPF ou CNH', cpf: 'CPF', rg: 'RG', comprovante_residencia: 'comprovante de residência', ctps_digital: 'Carteira de Trabalho Digital em PDF', titulo_eleitor: 'título de eleitor (foto ou PDF do e-Título)', reservista: 'certificado de reservista ou de dispensa de incorporação, com número e série', sexo_reservista: 'informar o sexo para definir o documento militar'};
const faltantes = Array.isArray(estado.faltantes) ? estado.faltantes : ['identificacao','comprovante_residencia','ctps_digital','titulo_eleitor'];
const leitura = $('Preparar resultado da leitura').isExecuted
  ? $('Preparar resultado da leitura').first().json : null;
const documentos = {
  cpf: {nome: 'CPF', artigo: 'o'}, rg: {nome: 'RG', artigo: 'o'},
  cnh: {nome: 'CNH', artigo: 'a'},
  comprovante_residencia: {nome: 'comprovante de residência', artigo: 'o'},
  ctps_digital: {nome: 'CTPS Digital', artigo: 'a'},
  titulo_eleitor: {nome: 'título de eleitor', artigo: 'o'},
  reservista: {nome: 'certificado militar', artigo: 'o'},
};
const consulta = $('Consultar solicitação').first().json;
const recebidosAntes = Object.keys(consulta.dados_extraidos ?? {}).filter(tipo => documentos[tipo]);
// Leitura bem-sucedida só pode ser confirmada depois da persistência do arquivo.
const arquivoSalvo = $('Guardar imagem e dados').isExecuted
  && $('Guardar imagem e dados').all().some(item => /^\d+$/.test(String(item.json.arquivo_id ?? '')));
const recebidosAgora = arquivoSalvo && leitura?.validado === true && Array.isArray(leitura.completos)
  ? [...new Set(leitura.completos.filter(tipo => documentos[tipo]))] : [];
const recebidos = [...new Set([...recebidosAntes, ...recebidosAgora])];
const normal = entrada.texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const perguntaRecebimento = entrada.tipoEntrada === 'texto'
  && /\b(deu (?:tudo )?certo|chegou|chegaram|recebeu|receberam|recebid[oa]s?|conseguiu (?:ler|receber|abrir)|foi salv[oa]|esta (?:tudo )?certo|ta (?:tudo )?certo|(?:esta|ta) ok|validou|foi aceito|foi aceita)\b/.test(normal);
const aliases = {
  ctps_digital: /\b(ctps|carteira (?:de )?trabalho)\b/,
  cnh: /\b(cnh|habilitacao)\b/, cpf: /\bcpf\b/, rg: /\brg\b/,
  comprovante_residencia: /\b(comprovante|residencia)\b/,
  titulo_eleitor: /\b(titulo|e-titulo)\b/,
  reservista: /\b(reservista|certificado militar|dispensa)\b/,
};
const consultados = perguntaRecebimento ? Object.keys(aliases).filter(tipo => aliases[tipo].test(normal)) : [];
const juntar = valores => valores.length < 2 ? valores[0] ?? ''
  : valores.slice(0, -1).join(', ') + ' e ' + valores.at(-1);
let confirmacaoRecebimento = '';
if (recebidosAgora.length) {
  confirmacaoRecebimento = recebidosAgora.length === 1
    ? `Recebi ${documentos[recebidosAgora[0]].artigo} ${documentos[recebidosAgora[0]].nome} e salvei para conferência.`
    : 'Recebi e salvei para conferência: ' + juntar(recebidosAgora.map(tipo => documentos[tipo].nome)) + '.';
} else if (consultados.length) {
  confirmacaoRecebimento = consultados.map(tipo => {
    const doc = documentos[tipo];
    if (recebidos.includes(tipo)) return `Sim, já recebi ${doc.artigo} ${doc.nome} e salvei para conferência.`;
    if (['rg','cpf'].includes(tipo) && recebidos.includes('cnh')) return `Os dados do ${doc.nome} já constam na CNH recebida.`;
    return `Ainda não consta o recebimento ${doc.artigo === 'a' ? 'da' : 'do'} ${doc.nome} neste atendimento.`;
  }).join(' ');
}
const apenasAguardar = entrada.tipoEntrada === 'texto' && !perguntaRecebimento
  && /\b(vou (?:tirar|enviar|procurar|pegar|buscar|separar)|ja (?:te )?(?:envio|mando)|aguarde|espere|obrigad[oa]|valeu)\b/.test(normal);
const contextoConversa = {
  mensagemUsuario: entrada.texto.replace(/(?:\d[.\- ]?){8,}/g, '[número omitido]').slice(0, 1800),
  tipoEntrada: entrada.tipoEntrada,
  status: estado.status,
  documentosPendentes: faltantes.map(tipo => labels[tipo]),
  documentosRecebidos: recebidos.map(tipo => documentos[tipo].nome),
  documentosRecebidosNestaMensagem: recebidosAgora.map(tipo => documentos[tipo].nome),
  confirmacaoRecebimento,
  apenasAguardar,
  resultadoLeitura: leitura?.resultado ?? null,
  orientacaoNecessaria: entrada.tipoEntrada === 'arquivo_invalido' ? entrada.motivo : leitura?.feedback ?? '',
  coletaCompleta: estado.status === 'aguardando_conferencia' && faltantes.length === 0,
  sexoInformado: $('Interpretar resposta sobre sexo').isExecuted && !!$('Interpretar resposta sobre sexo').first().json.sexoInformado,
};
let mensagemResposta = '';
if (faltantes.length === 1 && faltantes[0] === 'sexo_reservista') {
  mensagemResposta = (confirmacaoRecebimento || 'Recebi os documentos desta etapa.')
    + ' Para verificar se precisamos solicitar o certificado militar, informe o sexo conforme seus dados pessoais:\n\n1 - Masculino\n2 - Feminino';
} else if (estado.status === 'aguardando_conferencia' && faltantes.length === 0) {
  mensagemResposta = 'Os documentos necessários foram recebidos e estão aguardando conferência dos dados. A confirmação será feita na próxima etapa.';
} else {
  let feedback = '';
  if ($('Preparar resultado da leitura').isExecuted) feedback = $('Preparar resultado da leitura').first().json.feedback ?? '';
  if (entrada.tipoEntrada === 'arquivo_invalido') feedback = entrada.motivo;
  if (apenasAguardar) {
    mensagemResposta = 'Combinado! Fico aguardando.';
  } else {
    mensagemResposta = (feedback ? feedback + '\n\n' : confirmacaoRecebimento ? confirmacaoRecebimento + '\n\n' : 'Vamos reunir os documentos do titular para a admissão.\n\n')
      + 'Ainda falta: ' + faltantes.map(tipo => labels[tipo]).join(', ') + '. Envie uma foto por mensagem. Para a CTPS Digital, envie o PDF do aplicativo com os dados pessoais; para o título de eleitor, pode enviar uma foto ou o PDF do e-Título.';
  }
}
return [{json: {instancia: entrada.instancia, remoteJid: entrada.remoteJid,
  processoId: entrada.processoId, faltantes, status: estado.status, mensagemResposta, contextoConversa}}];
