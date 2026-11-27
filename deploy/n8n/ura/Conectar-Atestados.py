"""Prepara a ligação local URA -> Atestados, sem executar mensagens."""
import copy
import json
import sys
import uuid
from pathlib import Path

source, target = map(Path, sys.argv[1:3])
flows = json.loads(source.read_text(encoding='utf-8-sig'))
ura = next(flow for flow in flows if flow['id'] == 'WugBXVSbxMbSkRGt')
att = next(flow for flow in flows if flow['id'] == 'kwTHHp_JE4p4d9w0ps1Xi')
assert not ura['active'], 'URA deve estar em rascunho.'
folder = Path(__file__).resolve().parent
att_nodes = {node['name']: node for node in att['nodes']}
ura_nodes = {node['name']: node for node in ura['nodes']}
assert 'Receber da URA' not in att_nodes and 'Executar Atestados Whatsapp' not in ura_nodes, 'Ligação já existente.'

def edge(name):
    return {'node': name, 'type': 'main', 'index': 0}

def link(flow, before, after):
    flow['connections'][before] = {'main': [[edge(after)]]}

def make(name, kind, version, params, xy):
    return dict(id=str(uuid.uuid4()), name=name, type=kind, typeVersion=version,
                parameters=params, position=xy)

# Os nós antigos precisam apontar para uma entrada que execute nas duas origens.
phone_expr = next(field['value'] for field in att_nodes['Imagem']['parameters']['assignments']['assignments']
                  if field['name'] == 'celular')[4:-3]

def adapt(value):
    if isinstance(value, str):
        return (value.replace(phone_expr, "$('Entrada da mensagem').item.json.celular")
            .replace("$('Webhook')", "$('Entrada da mensagem')"))
    if isinstance(value, list):
        return [adapt(item) for item in value]
    if isinstance(value, dict):
        return {key: adapt(item) for key, item in value.items()}
    return value

for node in att['nodes']:
    node['parameters'] = adapt(node['parameters'])
    if node['type'] == 'n8n-nodes-evolution-api.evolutionApi':
        node['parameters']['remoteJid'] = "={{ $('Entrada da mensagem').item.json.remoteJid }}"
        node['parameters']['instanceName'] = "={{ $('Entrada da mensagem').item.json.instancia }}"

hook = att_nodes['Webhook']
x, y = hook['position']
trigger = make('Receber da URA', 'n8n-nodes-base.executeWorkflowTrigger', 1.1,
               {'inputSource': 'passthrough'}, [x, y + 240])
entry = make('Entrada da mensagem', 'n8n-nodes-base.code', 2,
             {'jsCode': (folder / 'EntradaAtestados.js').read_text(encoding='utf-8')}, [x + 260, y + 120])
route = copy.deepcopy(ura_nodes['Assunto já definido?'])
route.update(id=str(uuid.uuid4()), name='Mensagem veio da URA?', position=[x + 900, y + 180])
route['parameters']['conditions']['conditions'][0].update(
    id=str(uuid.uuid4()), leftValue="={{ $('Entrada da mensagem').first().json.viaUra }}")
att['nodes'].extend([trigger, entry, route])
link(att, 'Webhook', entry['name'])
link(att, trigger['name'], entry['name'])
link(att, entry['name'], 'VerificarCadastro')
att['connections']['If1']['main'][0] = [edge(route['name'])]
att['connections'][route['name']] = {'main': [[edge('TipoMensagem')], [edge('VerificarProcesso')]]}

# Concluir somente depois de gravar o atestado e criar o vínculo pela API.
finish = copy.deepcopy(ura_nodes['Salvar assunto e etapa'])
finish.update(id=str(uuid.uuid4()), name='Concluir processo da URA', position=[x + 2400, y - 600])
finish['parameters']['query'] = """UPDATE uraprocesso
SET status = 'concluido', etapa = 'concluido', atualizado_em = CURRENT_TIMESTAMP,
    contexto = contexto || jsonb_build_object('atestado_id', $4::integer)
WHERE id = $1::bigint AND pessoaid = $2::integer AND instancia = $3::text
  AND tipo = 'atestados' AND status = 'aberto' AND $5::boolean = true
RETURNING id::text AS processo_id, status;"""
finish['parameters']['options']['queryReplacement'] = "={{ [ $('Entrada da mensagem').first().json.processoId, $('Entrada da mensagem').first().json.pessoaId, $('Entrada da mensagem').first().json.instancia, $('If2').first().json.atestadoid, $json.isOk === true ] }}"
att['nodes'].append(finish)
link(att, 'Criar Relacionamento', finish['name'])
att['settings']['callerPolicy'] = 'workflowsFromAList'
att['settings']['callerIds'] = ura['id']

call = make('Executar Atestados Whatsapp', 'n8n-nodes-base.executeWorkflow', 1.3,
    {'source': 'database', 'workflowId': {'__rl': True, 'value': att['id'], 'mode': 'id'},
     'mode': 'each', 'options': {'waitForSubWorkflow': True}},
    [ura_nodes['Saída - Atestados']['position'][0] + 280, ura_nodes['Saída - Atestados']['position'][1]])
ura['nodes'].append(call)
link(ura, 'Saída - Atestados', call['name'])
for flow in [ura, att]:
    flow['versionId'] = str(uuid.uuid4())
    flow['active'] = False  # CLI importa rascunhos; publicar somente o filho após a importação.
target.write_text(json.dumps([ura, att], ensure_ascii=False, indent=2), encoding='utf-8')
print('Ligação preparada; URA permanece rascunho. Republicar somente Atestados Whatsapp.')
