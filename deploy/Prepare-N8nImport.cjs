// Executar com Node.js, depois de exportar a matriz para deploy/private/import.
// Não executa workflows nem chama serviços externos.
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

const directory = path.resolve(process.argv[3] || path.join(__dirname, 'private', 'import'));
const envPath = path.resolve(process.argv[2] || path.join(__dirname, '.env.whatsappdocs-teste'));
const config = Object.fromEntries(fs.readFileSync(envPath, 'utf8').split(/\r?\n/)
  .filter(line => line && !line.startsWith('#')).map(line => {
    const i = line.indexOf('=');
    return [line.slice(0, i), line.slice(i + 1)];
  }));
for (const name of ['APP_DB_PASSWORD', 'EVOLUTION_API_KEY', 'EVOLUTION_INSTANCE']) {
  if (!config[name]) throw new Error(`Configuração obrigatória ausente: ${name}`);
}
const source = JSON.parse(fs.readFileSync(path.join(directory, 'workflows-source.json'), 'utf8'));
const selected = ['Atestados Whatsapp', 'VerificarDocs'].map(name => {
  const workflow = source.find(item => item.name === name);
  if (!workflow) throw new Error(`Workflow não encontrado: ${name}`);
  return workflow;
});
const selectedIds = new Set(selected.map(workflow => workflow.id));
const credentialIds = new Set();
let replacements = 0;

function rewrite(value) {
  if (typeof value === 'string') {
    return value.replace(/http:\/\/(?:host\.docker\.internal|localhost|127\.0\.0\.1):5123/g, () => {
      replacements++;
      return 'http://backend:8080';
    });
  }
  if (Array.isArray(value)) return value.map(rewrite);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, rewrite(child)]));
  return value;
}

const workflows = selected.map(sourceWorkflow => {
  const nodes = sourceWorkflow.nodes.map(sourceNode => {
    const node = structuredClone(sourceNode);
    node.parameters = rewrite(node.parameters);
    if (node.type === 'n8n-nodes-evolution-api.evolutionApi') node.parameters.instanceName = config.EVOLUTION_INSTANCE;
    if (node.type === 'n8n-nodes-base.postgres' && typeof node.parameters.query === 'string') {
      node.parameters.query = node.parameters.query.replace(/\batestados_medicos\b/g, 'atestadosmedicos');
    }
    if (node.parameters.workflowId) {
      const target = typeof node.parameters.workflowId === 'string' ? node.parameters.workflowId : node.parameters.workflowId.value;
      if (!selectedIds.has(target)) throw new Error(`Subworkflow fora da seleção: ${node.name}`);
    }
    for (const credential of Object.values(node.credentials || {})) credentialIds.add(credential.id);
    return node;
  });
  // Não importar pinData, staticData, usuários, projetos, históricos ou dados da matriz.
  return {
    id: sourceWorkflow.id, name: sourceWorkflow.name, nodes,
    connections: sourceWorkflow.connections, settings: sourceWorkflow.settings,
    active: false, activeVersionId: null, versionId: randomUUID(), staticData: null, pinData: {},
  };
});

const credentials = [...credentialIds].map(id => {
  const input = path.join(directory, `credential-${id}.json`);
  if (!fs.existsSync(input)) throw new Error(`Credencial necessária não exportada: ${id}`);
  const [credential] = JSON.parse(fs.readFileSync(input, 'utf8'));
  let data = credential.data;
  if (!data || typeof data !== 'object') throw new Error(`Credencial não descriptografada: ${credential.name}`);
  if (credential.type === 'postgres') {
    data = { host: 'postgres-app', database: 'whatsappdocs', user: 'whatsappdocs', password: config.APP_DB_PASSWORD, port: 5432 };
  } else if (credential.type === 'evolutionApi') {
    data = { 'server-url': 'http://evolution:8080', apikey: config.EVOLUTION_API_KEY };
  } else if (credential.type !== 'openAiApi') {
    throw new Error(`Tipo de credencial não previsto nesta importação: ${credential.type}`);
  }
  return { id: credential.id, name: credential.name, type: credential.type, data };
});

const webhook = workflows.find(workflow => workflow.name === 'Atestados Whatsapp').nodes.find(node => node.type === 'n8n-nodes-base.webhook');
if (!webhook?.parameters.path) throw new Error('Webhook de atestados não encontrado.');
const writePrivate = (name, value) => fs.writeFileSync(path.join(directory, name), JSON.stringify(value, null, 2), { mode: 0o600 });
writePrivate('workflows-target.json', workflows);
writePrivate('credentials-target.json', credentials);
writePrivate('integration-target.json', {
  instanceName: config.EVOLUTION_INSTANCE,
  webhookUrl: `http://n8n:5678/webhook/${webhook.parameters.path}`,
  workflowIds: workflows.map(({ id, name }) => ({ id, name })),
});
console.log(`Preparados ${workflows.length} workflows inativos e ${credentials.length} credenciais. Endereços da API adaptados: ${replacements}.`);
console.log('Arquivos privados gerados; nenhuma chave foi exibida.');
