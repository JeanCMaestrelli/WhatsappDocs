"""Bloqueia álbum, áudio e vídeo antes do OCR. Gera rascunho; não executa/publica."""
import copy
import json
import sys
import uuid
from pathlib import Path

folder = Path(__file__).resolve().parent
source, target = map(Path, sys.argv[1:3])
flows = json.loads(source.read_text(encoding='utf-8-sig'))
flow = copy.deepcopy(next(f for f in flows if f['id'] == '1e5223abbf454522b033'))
nodes = {n['name']: n for n in flow['nodes']}
assert 'Tipo de mídia bloqueado?' not in nodes, 'Bloqueio já instalado.'
nodes['Entrada da admissão']['parameters']['jsCode'] = (folder/'Entrada.js').read_text(encoding='utf-8')
edge = lambda name: {'node': name, 'type': 'main', 'index': 0}
x, y = nodes['É imagem?']['position']
gate = copy.deepcopy(nodes['Mensagem repetida?'])
gate.update(id=str(uuid.uuid4()), name='Tipo de mídia bloqueado?', position=[x-80,y+240])
gate['parameters']['conditions']['conditions'][0].update(
    id=str(uuid.uuid4()), leftValue="={{ !!$('Entrada da admissão').first().json.tipoBloqueado }}")
response = copy.deepcopy(nodes['Montar resposta'])
response.update(id=str(uuid.uuid4()), name='Orientar envio permitido', position=[x+160,y+400])
response['parameters']['jsCode'] = (folder/'ResponderTipoBloqueado.js').read_text(encoding='utf-8')
send = copy.deepcopy(nodes['Responder ao usuário'])
send.update(id=str(uuid.uuid4()), name='Responder mídia não permitida', position=[x+400,y+400])
result = copy.deepcopy(nodes['Retornar andamento'])
result.update(id=str(uuid.uuid4()), name='Retornar bloqueio de mídia', position=[x+640,y+400])
result['parameters']['jsCode'] = "return $('Orientar envio permitido').all();"
flow['nodes'].extend([gate,response,send,result])
flow['connections']['Mensagem repetida?']['main'][1] = [edge(gate['name'])]
flow['connections'][gate['name']] = {'main': [[edge(response['name'])],[edge('É imagem?')]]}
flow['connections'][response['name']] = {'main': [[edge(send['name'])]]}
flow['connections'][send['name']] = {'main': [[edge(result['name'])]]}
flow['versionId'] = str(uuid.uuid4())
target.write_text(json.dumps(flow,ensure_ascii=False,indent=2),encoding='utf-8')
print('Rascunho preparado: álbum, áudio e vídeo sem OCR ou gravação de imagem.')
