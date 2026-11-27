"""Adiciona aviso apenas na transição de triagem para um assunto definido."""
import copy
import json
import sys
import uuid
from pathlib import Path

source, target = map(Path, sys.argv[1:3])
flows = json.loads(source.read_text(encoding='utf-8-sig'))
flow = flows[0]
assert flow['name'] == 'UraIA' and not flow['active'], 'Use o rascunho local UraIA.'
folder = Path(__file__).resolve().parent
nodes = {node['name']: node for node in flow['nodes']}
assert 'Avisar como cancelar?' not in nodes, 'Aviso já configurado.'
nodes['Salvar assunto e etapa']['parameters']['query'] = (folder / 'SalvarAssuntoComAviso.sql').read_text(encoding='utf-8')
nodes['Salvar assunto e etapa']['parameters']['options']['queryReplacement'] = "={{ [ $('Registrar mensagem').first().json.id, $json.intencao, $json.respostaTriagem || '' ] }}"

condition = copy.deepcopy(nodes['Assunto já definido?'])
condition.update(id=str(uuid.uuid4()), name='Avisar como cancelar?', position=[3072, -64])
condition['parameters']['conditions']['conditions'][0].update(
    id=str(uuid.uuid4()), leftValue='={{ $json.avisar_cancelamento === true }}')
prepare = dict(id=str(uuid.uuid4()), name='Preparar aviso de cancelamento',
    type='n8n-nodes-base.code', typeVersion=2, position=[3312, 16], parameters={'jsCode': """const processo = $input.first().json;
const mensagem = $('Normalizar mensagem').first().json;
const assunto = processo.tipo === 'atestados' ? 'atestado' : 'documentos de cadastro';
return [{json: { ...processo, instancia: mensagem.instancia, remoteJid: mensagem.remoteJid,
  mensagemResposta: `Certo! Vamos continuar com seu atendimento de ${assunto}. Se desejar cancelar este processo, basta enviar uma destas palavras: cancelar, sair, início ou voltar.` }}];"""})
sender = copy.deepcopy(next(node for node in flow['nodes'] if node['type'] == 'n8n-nodes-evolution-api.evolutionApi'))
sender.update(id=str(uuid.uuid4()), name='Informar como cancelar', position=[3552, 16],
              disabled=False, onError='stopWorkflow', retryOnFail=False, continueOnFail=False)
sender['parameters'].update(instanceName='={{ $json.instancia }}', remoteJid='={{ $json.remoteJid }}',
                            messageText='={{ $json.mensagemResposta }}')
restore = dict(id=str(uuid.uuid4()), name='Retomar após aviso', type='n8n-nodes-base.code',
    typeVersion=2, position=[3792, 16], parameters={'jsCode': "return $('Salvar assunto e etapa').all();"})
flow['nodes'].extend([condition, prepare, sender, restore])

def edge(name):
    return {'node': name, 'type': 'main', 'index': 0}

flow['connections']['Salvar assunto e etapa'] = {'main': [[edge(condition['name'])]]}
flow['connections'][condition['name']] = {'main': [[edge(prepare['name'])], [edge('Montar encaminhamento')]]}
for before, after in [(prepare['name'], sender['name']), (sender['name'], restore['name']),
                      (restore['name'], 'Montar encaminhamento')]:
    flow['connections'][before] = {'main': [[edge(after)]]}
flow['versionId'] = str(uuid.uuid4())
target.write_text(json.dumps(flows, ensure_ascii=False, indent=2), encoding='utf-8')
print('Aviso configurado na definição inicial do assunto, sem executar ou publicar.')
