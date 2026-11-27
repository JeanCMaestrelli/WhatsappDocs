"""Gera um rascunho para salvar no editor, sem despublicar o fluxo ativo."""
import copy
import json
import sys
import uuid
from pathlib import Path

source, target = map(Path, sys.argv[1:3])
flows = json.loads(source.read_text(encoding='utf-8-sig'))
flow = copy.deepcopy(next(item for item in flows if item['id'] == '1e5223abbf454522b033'))
att = next(item for item in flows if item['name'] == 'Atestados Whatsapp')
templates = {node['name']: node for node in att['nodes']}
nodes = {node['name']: node for node in flow['nodes']}
assert 'Agente de atendimento da admissão' not in nodes, 'Agente já existe.'
folder = Path(__file__).resolve().parent
nodes['Montar resposta']['parameters']['jsCode'] = (folder / 'MontarResposta.js').read_text(encoding='utf-8')
agent = copy.deepcopy(templates['AgenteDirecionador'])
agent.update(id=str(uuid.uuid4()),name='Agente de atendimento da admissão',position=[3200,240],
             onError='continueErrorOutput',retryOnFail=False,continueOnFail=False)
agent['parameters']['text'] = '=Contexto do atendimento e mensagem recebida: {{ JSON.stringify($json.contextoConversa) }}'
agent['parameters']['options']['systemMessage'] = (folder / 'PromptAtendimento.txt').read_text(encoding='utf-8')
model = copy.deepcopy(templates['OpenAI Chat Model1'])
model.update(id=str(uuid.uuid4()),name='Modelo do atendimento da admissão',position=[3200,520])
finish = dict(id=str(uuid.uuid4()),name='Finalizar resposta ao usuário',type='n8n-nodes-base.code',
    typeVersion=2,position=[3520,240],parameters={'jsCode': (folder / 'FinalizarResposta.js').read_text(encoding='utf-8')})
flow['nodes'].extend([agent,model,finish])
nodes['Responder ao usuário']['position'] = [3800,240]
nodes['Retornar andamento']['position'] = [4080,240]
nodes['Retornar andamento']['parameters']['jsCode'] = "return $('Finalizar resposta ao usuário').all();"

def edge(name, kind='main'):
    return {'node':name,'type':kind,'index':0}

flow['connections']['Montar resposta'] = {'main':[[edge(agent['name'])]]}
flow['connections'][agent['name']] = {'main':[[edge(finish['name'])],[edge(finish['name'])]]}
flow['connections'][model['name']] = {'ai_languageModel':[[edge(agent['name'],'ai_languageModel')]]}
flow['connections'][finish['name']] = {'main':[[edge('Responder ao usuário')]]}
flow['versionId'] = str(uuid.uuid4())
# Formato de um workflow individual para importação/paste no editor autenticado.
target.write_text(json.dumps(flow,ensure_ascii=False,indent=2),encoding='utf-8')
print('Rascunho humanizado preparado. Não importar pela CLI: ela desativa o fluxo publicado.')
