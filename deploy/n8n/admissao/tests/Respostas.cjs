// Simulação dos Code nodes: não acessa rede, IA, banco nem WhatsApp.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const source = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const montar = new Function('$input', '$', source('MontarResposta.js'));
const finalizar = new Function('$input', '$', source('FinalizarResposta.js'));
let total = 0;
function scenario(options = {}) {
  const recebidos = options.recebidos ?? ['cnh', 'comprovante_residencia'];
  const nodes = {
    'Entrada da admissão': [{json: {texto: options.texto ?? '', tipoEntrada: options.tipo ?? 'texto',
      instancia: 'teste', remoteJid: '5541999990000@s.whatsapp.net', processoId: '123'}}],
    'Consultar solicitação': [{json: {dados_extraidos: Object.fromEntries(recebidos.map(tipo => [tipo, {}]))}}],
  };
  if (options.leitura) nodes['Preparar resultado da leitura'] = [{json: options.leitura}];
  if (options.salvo) nodes['Guardar imagem e dados'] = [{json: {arquivo_id: '456', solicitacao_id: '789'}}];
  const lookup = name => ({isExecuted: !!nodes[name], first: () => {
    assert(nodes[name]?.length, 'Nó não executado: '+name); return nodes[name][0];
  }, all: () => { assert(nodes[name], 'Nó não executado: '+name); return nodes[name]; }});
  const base = montar({first: () => ({json: {status: options.status ?? 'aguardando_documentos',
    faltantes: options.faltantes ?? ['titulo_eleitor']}})}, lookup)[0].json;
  nodes['Montar resposta'] = [{json: base}];
  const result = finalizar({first: () => ({json: options.erroIA ? {} : {output: JSON.stringify({
    acolhimento: options.acolhimento ?? 'Sem problema! Quando estiver pronto, pode enviar o título de eleitor para continuarmos.'})}})}, lookup)[0].json;
  assert.equal(result.remoteJid, nodes['Entrada da admissão'][0].json.remoteJid);
  assert.deepEqual(result.faltantes, base.faltantes);
  total++;
  return {base, result, message: result.mensagemResposta};
}
const ctps = {resultado: 'validado', validado: true, completos: ['ctps_digital'], feedback: ''};
let s = scenario({tipo: 'pdf', leitura: ctps, salvo: true});
assert(s.message.startsWith('Recebi a CTPS Digital e salvei para conferência.'));
assert.equal((s.message.match(/título de eleitor/g) ?? []).length, 1);
assert(!s.message.includes('Quando estiver pronto'));
assert(s.base.contextoConversa.documentosRecebidos.includes('CTPS Digital'));
s = scenario({texto: 'deu certo a ctps?', recebidos: ['cnh', 'ctps_digital', 'comprovante_residencia']});
assert(s.message.startsWith('Sim, já recebi a CTPS Digital e salvei para conferência.'));
assert.equal((s.message.match(/título de eleitor/g) ?? []).length, 1);
s = scenario({texto: 'deu certo a ctps?', faltantes: ['ctps_digital', 'titulo_eleitor']});
assert(s.message.startsWith('Ainda não consta o recebimento da CTPS Digital'));
s = scenario({tipo: 'pdf', leitura: ctps, salvo: false, acolhimento: 'Recebi a CTPS Digital.'});
assert.equal(s.base.contextoConversa.documentosRecebidosNestaMensagem.length, 0);
assert(!/^Recebi|^Sim, já recebi/.test(s.message));
s = scenario({tipo: 'imagem', leitura: {validado: false, completos: [], resultado: 'falha_leitura',
  feedback: 'Não consegui ler os dados dessa foto.'}});
assert(s.message.startsWith('Não consegui ler'));
assert(!s.message.includes('salvei'));
s = scenario({texto: 'legal vou tirar uma foto e já te envio', acolhimento: 'Claro! Fico aguardando.'});
assert.equal(s.message, 'Claro! Fico aguardando.');
s = scenario({texto: 'obrigado', acolhimento: 'Por nada! Estou por aqui.'});
assert.equal(s.message, 'Por nada! Estou por aqui.');
s = scenario({texto: 'recebeu meu CPF?', recebidos: ['cnh']});
assert(s.message.startsWith('Os dados do CPF já constam na CNH recebida.'));
s = scenario({tipo: 'imagem', leitura: {resultado: 'validado', validado: true, completos: ['rg','cpf'], feedback: ''},
  salvo: true, recebidos: [], faltantes: ['comprovante_residencia','ctps_digital','titulo_eleitor']});
assert(s.message.startsWith('Recebi e salvei para conferência: RG e CPF.'));
s = scenario({tipo: 'imagem', leitura: {resultado: 'validado', validado: true, completos: ['titulo_eleitor'], feedback: ''},
  salvo: true, faltantes: ['sexo_reservista']});
assert(s.base.mensagemResposta.startsWith('Recebi o título de eleitor e salvei para conferência.'));
assert(s.base.mensagemResposta.endsWith('1 - Masculino\n2 - Feminino'));
s = scenario({tipo: 'imagem', leitura: {resultado: 'validado', validado: true, completos: ['reservista'], feedback: ''},
  salvo: true, recebidos: ['ctps_digital','cnh','comprovante_residencia','titulo_eleitor'], faltantes: [], status: 'aguardando_conferencia'});
assert(s.message.startsWith('Recebi o certificado militar e salvei para conferência.'));
assert(s.message.includes('aguardando conferência'));
assert(!s.message.includes('envie'));
s = scenario({texto: 'bom dia', acolhimento: 'Bom dia! Estou aqui para ajudar.'});
assert(s.message.startsWith('Bom dia! Estou aqui para ajudar.'));
s = scenario({tipo: 'pdf', leitura: ctps, salvo: true, erroIA: true});
assert(s.message.startsWith('Recebi a CTPS Digital'));
assert.equal((s.message.match(/título de eleitor/g) ?? []).length, 1);
console.log(`${total} cenários passaram: recebimento salvo, consulta de status, ausência/rejeição, aguardo, CNH, sexo e conclusão. Sem rede ou envio de mensagens.`);
