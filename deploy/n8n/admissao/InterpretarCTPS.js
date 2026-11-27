// O nó Extract From File lê somente a primeira página. Nunca usar o nome do
// arquivo, metadados, cadastro ou endereço do empregador para completar campos.
const rejeitar = (resultado, feedback) => [{json: {dados: {}, identificados: [], completos: [],
  validado: false, resultado, feedback, releituraNecessaria: false}}];
const leitura = $input.first().json;
if (leitura.error) return rejeitar('ctps_invalida', 'Não consegui abrir esse PDF. Envie novamente a Carteira de Trabalho Digital exportada pelo aplicativo, sem senha.');
const texto = (Array.isArray(leitura.text) ? leitura.text[0] : leitura.text) ?? '';
if (typeof texto !== 'string' || texto.length > 200000 || !/Carteira\s+de\s+Trabalho\s+Digital/i.test(texto)) {
  return rejeitar('ctps_invalida', 'Não identifiquei a Carteira de Trabalho Digital nesse PDF. Envie o PDF original exportado pelo aplicativo, e não uma foto ou digitalização.');
}
const normal = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
const bloco = texto.split(/Dados\s+Pessoais/i)[1]?.split(/Contratos\s+de\s+trabalho|\bEmpregador\b|\d{2}\/\d{2}\/\d{4}\s*[-–]\s*(?:\d{2}\/\d{2}\/\d{4}|Aberto)/i)[0];
if (!bloco) return rejeitar('ctps_incompleta', 'Não encontrei a seção de dados pessoais. Exporte novamente a Carteira de Trabalho Digital incluindo essa seção e envie o PDF.');
const linhas = bloco.split(/\r?\n/).map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
const labels = ['nome civil','cpf','data de nascimento','nacionalidade','sexo','nome da mae'];
const indices = Object.fromEntries(labels.map(label => [label, linhas.findIndex(s => normal(s) === label)]));
// Layouts conhecidos: rótulos antes dos valores; o nome da mãe também pode
// estar imediatamente antes de seu rótulo. Ambiguidade implica reenvio.
function depois(label) {
  const i = indices[label];
  if (i < 0) return null;
  for (let j = i + 1; j < Math.min(linhas.length, i + 4); j++) {
    if (labels.includes(normal(linhas[j]))) continue;
    return linhas[j];
  }
  return null;
}
const nome = depois('nome civil');
const cpfs = [...new Set(bloco.match(/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b|\b\d{11}\b/g)?.map(s => s.replace(/\D/g, '')) ?? [])];
const cpf = cpfs.length === 1 ? cpfs[0] : null;
const nascimento = depois('data de nascimento');
const nacionalidade = depois('nacionalidade');
const sexo = depois('sexo');
const maeIndex = indices['nome da mae'];
const nomeLegivel = s => typeof s === 'string' && s.length <= 200 && /^[\p{L}][\p{L} '\-.]+$/u.test(s)
  && s.split(/\s+/).length >= 2 && !labels.includes(normal(s));
let nomeMae = maeIndex >= 0 && nomeLegivel(linhas[maeIndex + 1]) ? linhas[maeIndex + 1] : null;
if (!nomeMae && maeIndex > 0 && nomeLegivel(linhas[maeIndex - 1]) && normal(linhas[maeIndex - 1]) !== normal(sexo ?? '')) nomeMae = linhas[maeIndex - 1];
function cpfValido(c) {
  if (!/^\d{11}$/.test(c ?? '') || /^(\d)\1{10}$/.test(c)) return false;
  for (let n = 9; n <= 10; n++) {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(c[i]) * (n + 1 - i);
    const d = soma * 10 % 11;
    if ((d === 10 ? 0 : d) !== Number(c[n])) return false;
  }
  return true;
}
const partes = nascimento?.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
const iso = partes ? `${partes[3]}-${partes[2]}-${partes[1]}` : null;
const data = iso ? new Date(iso + 'T00:00:00Z') : null;
const dataValida = data && !Number.isNaN(data.getTime()) && data.toISOString().slice(0,10) === iso
  && iso >= '1900-01-01' && data.getTime() <= Date.now();
if (!nomeLegivel(nome) || !cpfValido(cpf)) {
  return rejeitar('ctps_incompleta', 'Não consegui identificar o nome e o CPF da carteira com segurança. Envie novamente o PDF original com a seção Dados Pessoais.');
}
// Os demais campos ausentes ficam para o formulário, sem bloquear a coleta.
const sexoAceito = ['masculino','feminino','nao informado','nao especificado'].includes(normal(sexo ?? ''));
const nacionalidadeAceita = nacionalidade && nacionalidade.length <= 100 && /^[\p{L} '\-.]+$/u.test(nacionalidade);
const cadastro = String($('Consultar solicitação').first().json.cpf_cadastro ?? '').replace(/\D/g,'');
if (!cpfValido(cadastro)) return rejeitar('cadastro_cpf_invalido', 'O CPF do cadastro precisa ser conferido pelo responsável antes de receber a carteira de trabalho. Entre em contato com o atendimento.');
if (cpf !== cadastro) return rejeitar('divergencia_cpf', 'O CPF da carteira de trabalho não corresponde ao cadastro. Confira se enviou o documento correto ou fale com o responsável pelo cadastro.');
return [{json: {dados: {nome, cpf, data_nascimento: dataValida ? iso : null, sexo: sexoAceito ? sexo.toLocaleUpperCase('pt-BR') : null, nacionalidade: nacionalidadeAceita ? nacionalidade : null, nome_mae: nomeLegivel(nomeMae) ? nomeMae : null},
  identificados: ['ctps_digital'], completos: ['ctps_digital'], validado: true,
  resultado: 'validado', feedback: '', releituraNecessaria: false}}];
