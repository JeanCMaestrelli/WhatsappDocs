"""Alta resolução e uma única releitura condicional. Não executa OCR nem publica."""
import copy
import json
import sys
import uuid
from pathlib import Path

folder=Path(__file__).resolve().parent
source,target=map(Path,sys.argv[1:3])
data=json.loads(source.read_text(encoding='utf-8-sig'))
flow=copy.deepcopy(next(f for f in data if f['id']=='1e5223abbf454522b033'))
nodes={n['name']:n for n in flow['nodes']}
assert 'Reler documento em alta resolução' not in nodes, 'Releitura já instalada; revisar em vez de duplicar.'
read=lambda file:(folder/file).read_text(encoding='utf-8')
nodes['Ler documento']['parameters'].update(text=read('PromptOCR.txt'))
nodes['Ler documento']['parameters'].setdefault('options',{}).update(detail='high',maxTokens=1200)
nodes['Ler documento']['parameters']['modelId']={'__rl':True,'value':'gpt-6.1-terra','mode':'id'}
nodes['Interpretar documento']['parameters']['jsCode']=read('InterpretarOCR.js')
gate=copy.deepcopy(nodes['Documento validado?'])
x,y=nodes['Interpretar documento']['position']
gate.update(id=str(uuid.uuid4()),name='Precisa de segunda leitura?',position=[x+180,y])
gate['parameters']['conditions']['conditions'][0].update(id=str(uuid.uuid4()),leftValue='={{ $json.releituraNecessaria === true }}')
binary=dict(id=str(uuid.uuid4()),name='Recuperar imagem para releitura',type='n8n-nodes-base.code',typeVersion=2,
  position=[x+180,y-360],parameters={'jsCode':"// Somente a imagem original; não encaminhar CPF cadastrado ou primeira resposta.\nconst original = $('Converter imagem').first();\nreturn [{json: {}, binary: original.binary}];"})
retry=copy.deepcopy(nodes['Ler documento'])
retry.update(id=str(uuid.uuid4()),name='Reler documento em alta resolução',position=[x+420,y-360])
retry['parameters']['modelId']={'__rl':True,'value':'gpt-6.1-sol','mode':'id'}
retry['parameters']['options']['maxTokens']=8192
retry['parameters']['text']=read('PromptReleitura.txt')+'\n\n'+read('PromptOCR.txt')
validate=copy.deepcopy(nodes['Interpretar documento'])
validate.update(id=str(uuid.uuid4()),name='Validar segunda leitura',position=[x+660,y-360])
failure=copy.deepcopy(nodes['Tratar falha de leitura'])
failure.update(id=str(uuid.uuid4()),name='Tratar falha da segunda leitura',position=[x+660,y-160])
flow['nodes'].extend([gate,binary,retry,validate,failure])
edge=lambda n:{'node':n,'type':'main','index':0}
flow['connections']['Interpretar documento']={'main':[[edge(gate['name'])]]}
flow['connections'][gate['name']]={'main':[[edge(binary['name'])],[edge('Preparar resultado da leitura')]]}
flow['connections'][binary['name']]={'main':[[edge(retry['name'])]]}
flow['connections'][retry['name']]={'main':[[edge(validate['name'])],[edge(failure['name'])]]}
flow['connections'][validate['name']]={'main':[[edge('Preparar resultado da leitura')]]}
flow['connections'][failure['name']]={'main':[[edge('Preparar resultado da leitura')]]}
# O resultado da segunda leitura não retorna à condição: no máximo duas chamadas.
nodes['Escopo desta versão']['parameters']['content']+='\n\nOCR: detail=high nas duas leituras.\nNome/CPF ausentes, CPF inválido/divergente e falhas de interpretação: uma releitura independente.\nNunca enviar CPF cadastrado nem primeira resposta à IA. Segunda saída passa pelas mesmas validações.\nSem combinar campos entre leituras ou gravar imagens rejeitadas.'
flow['versionId']=str(uuid.uuid4())
target.write_text(json.dumps(flow,ensure_ascii=False,indent=2),encoding='utf-8')
print('Rascunho preparado com uma releitura condicional e detalhe alto.')
