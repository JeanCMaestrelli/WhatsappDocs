"""Gera o subfluxo de admissão local e conecta somente o ramo Documentos da URA."""
import copy
import json
import sys
import uuid
from pathlib import Path

source, target = map(Path, sys.argv[1:3])
flows = json.loads(source.read_text(encoding='utf-8-sig'))
ura = next(flow for flow in flows if flow['id'] == 'WugBXVSbxMbSkRGt')
assert not ura['active'], 'URA precisa estar em rascunho.'
assert not any(flow['name'] == 'Admissão - Documentos' for flow in flows), 'Subfluxo já existe.'
ocr_original = next(node for flow in flows if flow['name'] == 'VerificarDocs' for node in flow['nodes'] if node['name'] == 'Analyze image')
ura_nodes = {node['name']: node for node in ura['nodes']}
folder = Path(__file__).resolve().parent
nodes, connections = [], {}

def add(name, kind, version, params, x, y, credentials=None, **extra):
    node = dict(id=str(uuid.uuid4()), name=name, type=kind, typeVersion=version,
                parameters=params, position=[x,y], **extra)
    if credentials:
        node['credentials'] = copy.deepcopy(credentials)
    nodes.append(node)
    return node

def code(name, js, x, y):
    return add(name, 'n8n-nodes-base.code', 2, {'jsCode':js}, x,y)

def read(name):
    return (folder / name).read_text(encoding='utf-8')

def pg(name, file, params, x, y):
    return add(name, 'n8n-nodes-base.postgres', 2.6,
      {'operation':'executeQuery','query':read(file),'options':{'queryReplacement':params}},
      x,y,ura_nodes['Salvar assunto e etapa']['credentials'])

def condition(name, expression, x,y):
    node = copy.deepcopy(ura_nodes['Assunto já definido?'])
    node.update(id=str(uuid.uuid4()), name=name, position=[x,y])
    node['parameters']['conditions']['conditions'][0].update(id=str(uuid.uuid4()),leftValue=expression)
    nodes.append(node)
    return node

def link(before, after, output=0):
    ports = connections.setdefault(before, {'main':[]})['main']
    while len(ports) <= output:
        ports.append([])
    ports[output].append({'node':after,'type':'main','index':0})

add('Receber da URA','n8n-nodes-base.executeWorkflowTrigger',1.1,{'inputSource':'passthrough'},0,0)
code('Entrada da admissão',read('Entrada.js'),240,0)
pg('Consultar solicitação','ConsultarSolicitacao.sql',
   "={{ [ $json.processoId, $json.pessoaId, $json.instancia, $json.mensagemId ] }}",480,0)
condition('Mensagem repetida?', '={{ $json.repetido === true }}',720,0)
add('Ignorar repetição','n8n-nodes-base.noOp',1,{},960,-200)
condition('É imagem?', "={{ $('Entrada da admissão').first().json.tipoEntrada === 'imagem' }}",960,80)
code('Preparar imagem OCR', "const entrada = $('Entrada da admissão').first().json; return [{json: {base64:entrada.imagem,mimetype:entrada.mimetype}}];",1200,0)
add('Converter imagem','n8n-nodes-base.convertToFile',1.1,
    {'operation':'toBinary','sourceProperty':'base64','binaryPropertyName':'imagem','options':{'mimeType':'={{ $json.mimetype }}'}},1440,0)
ocr = copy.deepcopy(ocr_original)
ocr.update(id=str(uuid.uuid4()), name='Ler documento',position=[1680,0],onError='continueErrorOutput')
ocr['parameters'].update(text=read('PromptOCR.txt'),binaryPropertyName='imagem')
ocr['parameters'].setdefault('options',{}).update(maxTokens=1200, detail='high')
nodes.append(ocr)
code('Interpretar documento',read('InterpretarOCR.js'),1920,0)
code('Tratar falha de leitura',"return [{json: {dados:{},identificados:[],completos:[],validado:false,resultado:'falha_leitura',feedback:'Não consegui concluir a leitura dessa imagem agora. Tente enviar novamente em instantes.'}}];",1920,240)
code('Preparar resultado da leitura','return $input.all();',2160,0)
condition('Documento validado?', '={{ $json.validado === true }}',2400,240)
code('Manter pendências sem gravar imagem',"return $('Consultar solicitação').all();",2640,360)
pg('Guardar imagem e dados','SalvarArquivo.sql',
   "={{ [ $('Consultar solicitação').first().json.solicitacao_id, $('Entrada da admissão').first().json.mensagemId, $('Entrada da admissão').first().json.mimetype, $('Entrada da admissão').first().json.imagem, JSON.stringify($json.dados), $json.completos, $json.validado === true ] }}",2400,0)
pg('Atualizar pendências','AtualizarPendencias.sql','={{ [ $json.solicitacao_id ] }}',2640,0)
code('Montar resposta',read('MontarResposta.js'),2880,120)
sender = copy.deepcopy(next(node for node in ura['nodes'] if node['type'] == 'n8n-nodes-evolution-api.evolutionApi'))
sender.update(id=str(uuid.uuid4()),name='Responder ao usuário',position=[3120,120],disabled=False,
              onError='stopWorkflow',retryOnFail=False,continueOnFail=False)
sender['parameters'].update(instanceName='={{ $json.instancia }}',remoteJid='={{ $json.remoteJid }}',messageText='={{ $json.mensagemResposta }}')
nodes.append(sender)
code('Retornar andamento',"return $('Montar resposta').all();",3360,120)
add('Escopo desta versão','n8n-nodes-base.stickyNote',1,{'content':'## Admissão — local, rascunho\nCPF, RG e comprovante de residência, em qualquer ordem. Imagens JPG, PNG e WebP, até 10 MB.\nGuarda imagens e dados no PostgreSQL da aplicação. Documentos completos → aguardando conferência.\nFormulário, dependentes e link de confirmação entram depois. Não conclui a admissão automaticamente.\nNenhum atendimento foi executado na montagem. O envio será feito ao executar este fluxo.','width':900,'height':300},0,-460)
for before, after in [('Receber da URA','Entrada da admissão'),('Entrada da admissão','Consultar solicitação'),
    ('Consultar solicitação','Mensagem repetida?'),('Preparar imagem OCR','Converter imagem'),('Converter imagem','Ler documento'),
    ('Interpretar documento','Preparar resultado da leitura'),('Tratar falha de leitura','Preparar resultado da leitura'),
    ('Preparar resultado da leitura','Documento validado?'),('Guardar imagem e dados','Atualizar pendências'),
    ('Atualizar pendências','Montar resposta'),('Montar resposta','Responder ao usuário'),('Responder ao usuário','Retornar andamento')]:
    link(before,after)
link('Mensagem repetida?','Ignorar repetição')
link('Mensagem repetida?','É imagem?',1)
link('É imagem?','Preparar imagem OCR')
link('É imagem?','Montar resposta',1)
link('Ler documento','Interpretar documento')
link('Ler documento','Tratar falha de leitura',1)
link('Documento validado?','Guardar imagem e dados')
link('Documento validado?','Manter pendências sem gravar imagem',1)
link('Manter pendências sem gravar imagem','Montar resposta')

flow_id = uuid.uuid4().hex[:20]
admissao = dict(id=flow_id,name='Admissão - Documentos',active=False,nodes=nodes,connections=connections,
    settings={'executionOrder':'v1','callerPolicy':'workflowsFromAList','callerIds':ura['id']},versionId=str(uuid.uuid4()),pinData={})
output = ura_nodes['Saída - Documentos']
# Remove somente a mensagem provisória que avisava que a coleta não existia.
next_nodes = ura['connections'].get(output['name'],{}).get('main',[[]])[0]
for destination in next_nodes:
    old = ura_nodes[destination['node']]
    assert old['type'] == 'n8n-nodes-evolution-api.evolutionApi' and 'ainda falta implementar' in old['parameters'].get('messageText',''), 'Revisar conexão atual de Documentos antes de substituir.'
    ura['nodes'] = [node for node in ura['nodes'] if node['id'] != old['id']]
    ura['connections'].pop(old['name'],None)
call = dict(id=str(uuid.uuid4()),name='Executar Admissão - Documentos',type='n8n-nodes-base.executeWorkflow',
    typeVersion=1.3,position=[output['position'][0]+300,output['position'][1]],
    parameters={'source':'database','workflowId':{'__rl':True,'value':flow_id,'mode':'id'},'mode':'each','options':{'waitForSubWorkflow':True}})
ura['nodes'].append(call)
ura['connections'][output['name']] = {'main':[[{'node':call['name'],'type':'main','index':0}]]}
ura['versionId'] = str(uuid.uuid4())
target.write_text(json.dumps([ura,admissao],ensure_ascii=False,indent=2),encoding='utf-8')
print(f'Rascunho preparado: {admissao["name"]}, ID {flow_id}. Sem publicar ou executar.')
