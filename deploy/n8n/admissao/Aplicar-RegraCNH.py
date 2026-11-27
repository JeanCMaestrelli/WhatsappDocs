"""Prepara somente o rascunho da admissão: CNH alternativa e validação antes de gravar."""
import copy
import json
import sys
import uuid
from pathlib import Path

source, target = map(Path, sys.argv[1:3])
flows = json.loads(source.read_text(encoding='utf-8-sig'))
flow = copy.deepcopy(next(item for item in flows if item['id'] == '1e5223abbf454522b033'))
nodes = {node['name']: node for node in flow['nodes']}
assert 'Documento validado?' not in nodes, 'Regra já aplicada; revisar a exportação atual.'
folder = Path(__file__).resolve().parent

def read(file):
    return (folder / file).read_text(encoding='utf-8')

for name, file in [('Interpretar documento','InterpretarOCR.js'),('Montar resposta','MontarResposta.js'),
                   ('Finalizar resposta ao usuário','FinalizarResposta.js')]:
    nodes[name]['parameters']['jsCode'] = read(file)
for name, file in [('Consultar solicitação','ConsultarSolicitacao.sql'),('Guardar imagem e dados','SalvarArquivo.sql'),
                   ('Atualizar pendências','AtualizarPendencias.sql')]:
    nodes[name]['parameters']['query'] = read(file)
nodes['Guardar imagem e dados']['parameters']['options']['queryReplacement'] = "={{ [ $('Consultar solicitação').first().json.solicitacao_id, $('Entrada da admissão').first().json.mensagemId, $('Entrada da admissão').first().json.mimetype, $('Entrada da admissão').first().json.imagem, JSON.stringify($json.dados), $json.identificados, $json.completos, $json.resultado, $json.validado === true ] }}"
nodes['Ler documento']['parameters']['text'] = read('PromptOCR.txt')
nodes['Ler documento']['parameters'].setdefault('options',{})['maxTokens'] = 1200
nodes['Agente de atendimento da admissão']['parameters']['options']['systemMessage'] = read('PromptAtendimento.txt')
nodes['Tratar falha de leitura']['parameters']['jsCode'] = "return [{json: {dados:{},identificados:[],completos:[],validado:false,resultado:'falha_leitura',feedback:'Não consegui concluir a leitura dessa imagem agora. Tente enviar novamente em instantes.'}}];"
validate = copy.deepcopy(nodes['É imagem?'])
x,y = nodes['Guardar imagem e dados']['position']
validate.update(id=str(uuid.uuid4()),name='Documento validado?',position=[x,y+200])
validate['parameters']['conditions']['conditions'][0].update(id=str(uuid.uuid4()),leftValue='={{ $json.validado === true }}')
keep = dict(id=str(uuid.uuid4()),name='Manter pendências sem gravar imagem',type='n8n-nodes-base.code',
    typeVersion=2,position=[x+240,y+360],parameters={'jsCode':"return $('Consultar solicitação').all();"})
flow['nodes'].extend([validate,keep])

def edge(name):
    return {'node':name,'type':'main','index':0}

flow['connections']['Preparar resultado da leitura'] = {'main':[[edge(validate['name'])]]}
flow['connections'][validate['name']] = {'main':[[edge('Guardar imagem e dados')],[edge(keep['name'])]]}
flow['connections'][keep['name']] = {'main':[[edge('Montar resposta')]]}
nodes['Escopo desta versão']['parameters']['content'] = ('## Documentos para admissão\n'
    'RG + CPF OU CNH, sempre mais comprovante de residência.\n'
    'Somente imagens reconhecidas com dados mínimos validados passam para Guardar imagem e dados.\n'
    'Falhas, documentos desconhecidos, CPF divergente e leituras incompletas não gravam imagens.\n'
    'Fotos JPG/PNG/WebP, até 10 MB. O frontend deverá consultar admissao_documentos_validos.\n'
    'Coleta completa → aguardando conferência. Validação de leitura não comprova autenticidade.\n'
    'Alteração preparada como rascunho, sem executar atendimentos.')
flow['versionId'] = str(uuid.uuid4())
target.write_text(json.dumps(flow,ensure_ascii=False,indent=2),encoding='utf-8')
print('Regra CNH preparada para o editor. Não importar pela CLI sobre o fluxo ativo.')
