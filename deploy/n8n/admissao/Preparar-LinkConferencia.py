"""Adiciona geração do link antes da resposta final. Salvar como rascunho no editor."""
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
assert 'Gerar link de conferência' not in nodes, 'Etapa já existente; revisar antes de alterar.'
gate=copy.deepcopy(nodes['Documento validado?'])
gate.update(id=str(uuid.uuid4()),name='Enviar link de conferência?',position=[4050,300])
gate['parameters']['conditions']['conditions'][0].update(id=str(uuid.uuid4()),leftValue="={{ $json.contextoConversa.coletaCompleta === true && ($json.contextoConversa.resultadoLeitura === 'validado' || /\\b(link|renovar|reenvie|reenviar)\\b/i.test($('Entrada da admissão').first().json.texto)) }}")
http=dict(id=str(uuid.uuid4()),name='Gerar link de conferência',type='n8n-nodes-base.httpRequest',typeVersion=4.2,
    position=[4290,180],onError='continueRegularOutput',parameters={
      'method':'POST','url':"={{ 'http://backend:8080/api/Admissao/' + $('Consultar solicitação').first().json.solicitacao_id + '/link' }}",
      'options':{'timeout':15000}})
message=dict(id=str(uuid.uuid4()),name='Montar mensagem com link',type='n8n-nodes-base.code',typeVersion=2,
    position=[4530,180],parameters={'jsCode':(folder/'MontarMensagemLink.js').read_text(encoding='utf-8')})
flow['nodes'].extend([gate,http,message])
nodes['Responder ao usuário']['position']=[4780,300]
nodes['Retornar andamento']['position']=[5020,300]
def edge(name): return {'node':name,'type':'main','index':0}
flow['connections']['Finalizar resposta ao usuário']={'main':[[edge(gate['name'])]]}
flow['connections'][gate['name']]={'main':[[edge(http['name'])],[edge('Responder ao usuário')]]}
flow['connections'][http['name']]={'main':[[edge(message['name'])]]}
flow['connections'][message['name']]={'main':[[edge('Responder ao usuário')]]}
nodes['Escopo desta versão']['parameters']['content'] += '\n\nColeta completa: gera link individual de 48h pela API, antes do envio.\nO candidato confirma para análise interna; não marca integração.\nMensagem “link” renova o acesso enquanto a confirmação estiver pendente.'
flow['versionId']=str(uuid.uuid4())
target.write_text(json.dumps(flow,ensure_ascii=False,indent=2),encoding='utf-8')
print('Rascunho com link preparado, sem executar ou enviar mensagens.')
