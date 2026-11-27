// Incorporado aos nós de interpretação pelo preparador; sem bibliotecas externas.
function extrairComplementares(doc) {
  const texto = (v, max = 200) => typeof v === 'string' && v.trim() && v.trim().length <= max
    && !/^(null|n\/a|não informado|nao informado|não encontrado|nao encontrado|ilegível|ilegivel)$/i.test(v.trim()) ? v.trim().toLocaleUpperCase('pt-BR') : null;
  const normal = v => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toUpperCase();
  const enumValor = (v, valores) => valores.find(x => normal(x) === normal(v)) ?? null;
  const data = texto(doc.data_nascimento, 10);
  const partes = data?.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  const iso = partes ? `${partes[3]}-${partes[2]}-${partes[1]}` : data;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(iso ?? '') ? new Date(iso + 'T00:00:00Z') : null;
  const dataValida = date && !Number.isNaN(date.getTime()) && date.toISOString().slice(0,10) === iso
    && iso >= '1900-01-01' && date.getTime() <= Date.now();
  const sexo = {M:'MASCULINO',F:'FEMININO',MASCULINO:'MASCULINO',FEMININO:'FEMININO'}[normal(doc.sexo)] ?? null;
  const estados = ['SOLTEIRO','CASADO','SEPARADO JUDICIALMENTE','DIVORCIADO','VIÚVO','UNIÃO ESTÁVEL','OUTRO'];
  let estado = texto(doc.estado_civil,40);
  if (['SOLTEIRA','CASADA','DIVORCIADA','VIUVA'].includes(normal(estado))) estado = estado.slice(0,-1) + 'O';
  const ufs = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO EX'.split(' ');
  return { data_nascimento: dataValida ? iso : null, sexo, nacionalidade: texto(doc.nacionalidade,100),
    nome_mae: texto(doc.nome_mae), nome_pai: texto(doc.nome_pai),
    estado_civil: enumValor(estado,estados),
    grau_instrucao: enumValor(doc.grau_instrucao,['SEM INSTRUÇÃO','ENSINO FUNDAMENTAL INCOMPLETO','ENSINO FUNDAMENTAL COMPLETO','ENSINO MÉDIO INCOMPLETO','ENSINO MÉDIO COMPLETO','ENSINO SUPERIOR INCOMPLETO','ENSINO SUPERIOR COMPLETO','PÓS-GRADUAÇÃO','MESTRADO','DOUTORADO','OUTRO']),
    // Recebe apenas autodeclaração explicitamente escrita; nunca classifica fotos.
    raca: enumValor(doc.raca,['BRANCA','PRETA','PARDA','AMARELA','INDÍGENA']),
    cidade_nascimento: texto(doc.cidade_nascimento), uf_nascimento: enumValor(doc.uf_nascimento,ufs) };
}

const retorno = $input.first().json;
const rejeitar = (resultado, feedback) => [{json: {dados: {}, identificados: [], completos: [], validado: false, resultado, feedback,
  releituraNecessaria: ['falha_leitura','nao_identificado','identificacao_incompleta','cpf_invalido','divergencia_cpf','cnh_incompleta'].includes(resultado)}}];
function textos(valor) {
  if (Array.isArray(valor)) return valor.flatMap(textos);
  if (!valor || typeof valor !== 'object') return [];
  if (typeof valor.text === 'string') return [valor.text];
  if (typeof valor.content === 'string') return [valor.content];
  if (Array.isArray(valor.content)) return textos(valor.content);
  if (Array.isArray(valor.output)) return textos(valor.output);
  if (Array.isArray(valor.choices)) return valor.choices.flatMap(item => textos(item.message));
  if (Object.keys(valor).length && Object.keys(valor).every(chave => /^\d+$/.test(chave))) return textos(Object.values(valor));
  return [];
}
let doc;
try { doc = JSON.parse(textos(retorno).join('\n').match(/\{[\s\S]*\}/)?.[0] ?? ''); }
catch { return rejeitar('falha_leitura', 'Não consegui ler os dados dessa foto. Envie outra imagem mais nítida, sem cortes.'); }
if (!doc || Array.isArray(doc) || typeof doc !== 'object') return rejeitar('falha_leitura', 'Não consegui ler os dados dessa foto. Envie outra imagem mais nítida.');
const clean = value => {
  if (typeof value !== 'string' || !value.trim()) return null;
  const text = value.trim().slice(0, 200);
  const normal = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return ['null','n/a','nao informado','nao encontrado','ilegivel','desconhecido'].includes(normal) ? null : text;
};
const digits = value => clean(value)?.replace(/\D/g, '') ?? null;
function cpfValido(cpf) {
  if (!/^\d{11}$/.test(cpf ?? '') || /^(\d)\1{10}$/.test(cpf)) return false;
  for (let tamanho = 9; tamanho <= 10; tamanho++) {
    let soma = 0;
    for (let i = 0; i < tamanho; i++) soma += Number(cpf[i]) * (tamanho + 1 - i);
    const digito = (soma * 10) % 11;
    if ((digito === 10 ? 0 : digito) !== Number(cpf[tamanho])) return false;
  }
  return true;
}
const cpf = digits(doc.cpf);
const addr = doc.endereco && typeof doc.endereco === 'object' ? doc.endereco : {};
const dados = {nome: clean(doc.nome), cpf: cpf?.length === 11 ? cpf : null, rg: clean(doc.rg)?.replace(/\s/g,'') ?? null,
  ...extrairComplementares(doc), cnh: digits(doc.cnh), titular_comprovante: clean(doc.titular_comprovante), endereco: {
    logradouro: clean(addr.logradouro), numero: clean(addr.numero), complemento: clean(addr.complemento),
    bairro: clean(addr.bairro), cidade: clean(addr.cidade), uf: clean(addr.uf)?.toUpperCase() ?? null,
    cep: digits(addr.cep)?.length === 8 ? digits(addr.cep) : null}};
const identificados = Array.isArray(doc.tipos) ? [...new Set(doc.tipos.filter(t => ['cpf','rg','cnh','comprovante_residencia'].includes(t)))] : [];
if (identificados.includes('cnh')) {
  identificados.splice(0, identificados.length, 'cnh', ...identificados.filter(tipo => tipo === 'comprovante_residencia'));
}
const cpfCadastro = String($('Consultar solicitação').first().json.cpf_cadastro ?? '').replace(/\D/g, '');
const identidade = identificados.some(tipo => ['cpf','rg','cnh'].includes(tipo));
if (identidade && !dados.nome) {
  return rejeitar('identificacao_incompleta', 'Não consegui ler o nome do titular com segurança. Envie uma foto mais nítida, mostrando o documento inteiro e o campo NOME.');
}
if (cpf && cpf.length !== 11) return rejeitar('cpf_invalido', 'Não consegui ler todos os números do CPF com segurança. Envie uma foto mais nítida do campo CPF.');
if (dados.cpf && cpfCadastro.length === 11 && dados.cpf !== cpfCadastro) {
  return rejeitar('divergencia_cpf', 'O CPF que consegui ler não corresponde ao cadastro. Confira se enviou o documento correto ou fale com o responsável pelo seu cadastro.');
}
if (dados.cpf && !cpfValido(dados.cpf)) return rejeitar('cpf_invalido', 'Não consegui confirmar o CPF lido no documento. Envie uma foto mais nítida para conferir os números.');
const completos = [];
const rgLegivel = !!dados.rg && /^[A-Za-z0-9.\/-]{3,30}$/.test(dados.rg);
if (identificados.includes('cnh') && !(dados.nome && cpfValido(dados.cpf) && rgLegivel && /^\d{5,20}$/.test(dados.cnh ?? ''))) {
  return rejeitar('cnh_incompleta', 'Para aceitar a CNH, preciso ler nome, CPF, RG (DOC. IDENTIDADE) e número de registro. Envie uma nova foto mostrando os quatro campos com nitidez.');
}
if (identificados.includes('cpf') && dados.nome && cpfValido(dados.cpf)) completos.push('cpf');
if (identificados.includes('rg') && dados.nome && rgLegivel) completos.push('rg');
if (identificados.includes('cnh') && dados.nome && cpfValido(dados.cpf) && rgLegivel && /^\d{5,20}$/.test(dados.cnh ?? '')) completos.push('cnh');
const ufs = ['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'];
if (identificados.includes('comprovante_residencia') && dados.endereco.logradouro && dados.endereco.numero
    && dados.endereco.bairro && dados.endereco.cidade && ufs.includes(dados.endereco.uf) && dados.endereco.cep) completos.push('comprovante_residencia');
if (!identificados.length) return rejeitar('nao_identificado', 'Não identifiquei RG, CPF, CNH ou comprovante de residência nessa imagem. Envie uma foto legível de um desses documentos.');
if (!completos.length) return rejeitar('parcial', 'Há dados obrigatórios que não consegui ler. Envie uma foto mais nítida, mostrando nome e números do documento; no RG, envie o lado em que esses dados aparecem.');
return [{json: {dados, identificados, completos, validado: true, resultado: 'validado', feedback: '',
  releituraNecessaria: identidade && !dados.cpf}}];
