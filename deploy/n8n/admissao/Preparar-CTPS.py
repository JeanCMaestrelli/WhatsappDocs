"""Acrescenta leitura local de CTPS Digital em PDF. Não executa atendimento."""
import copy
import json
import sys
import uuid
from pathlib import Path

folder = Path(__file__).resolve().parent
source, target = map(Path, sys.argv[1:3])
data = json.loads(source.read_text(encoding='utf-8-sig'))
flow = copy.deepcopy(next(f for f in data if f['id'] == '1e5223abbf454522b033'))
nodes = {n['name']: n for n in flow['nodes']}
assert 'Extrair texto da CTPS' not in nodes, 'CTPS já instalada; revisar sem duplicar nós.'
read = lambda filename: (folder / filename).read_text(encoding='utf-8')
for name, filename in [('Entrada da admissão', 'Entrada.js'), ('Montar resposta', 'MontarResposta.js'),
                       ('Finalizar resposta ao usuário', 'FinalizarResposta.js'), ('Orientar envio permitido', 'ResponderTipoBloqueado.js')]:
    nodes[name]['parameters']['jsCode'] = read(filename)
for name, filename in [('Consultar solicitação', 'ConsultarSolicitacao.sql'),
                       ('Guardar imagem e dados', 'SalvarArquivo.sql'), ('Atualizar pendências', 'AtualizarPendencias.sql')]:
    nodes[name]['parameters']['query'] = read(filename)
nodes['Agente de atendimento da admissão']['parameters']['options']['systemMessage'] = read('PromptAtendimento.txt')
edge = lambda name: {'node': name, 'type': 'main', 'index': 0}
gate = copy.deepcopy(nodes['É imagem?'])
gate.update(id=str(uuid.uuid4()), name='É PDF da CTPS?', position=[500, 700])
gate['parameters']['conditions']['conditions'][0].update(id=str(uuid.uuid4()),
    leftValue="={{ $('Entrada da admissão').first().json.tipoEntrada === 'pdf' }}")
prepare = {'id': str(uuid.uuid4()), 'name': 'Preparar PDF da CTPS', 'type': 'n8n-nodes-base.code',
    'typeVersion': 2, 'position': [740, 700], 'parameters': {'jsCode':
        "const entrada = $('Entrada da admissão').first().json; return [{json: {base64: entrada.imagem}}];"}}
convert = copy.deepcopy(nodes['Converter imagem'])
convert.update(id=str(uuid.uuid4()), name='Converter PDF da CTPS', position=[980, 700])
convert['parameters'].update(binaryPropertyName='arquivo', options={'mimeType': 'application/pdf', 'fileName': 'carteira-trabalho.pdf'})
extract = {'id': str(uuid.uuid4()), 'name': 'Extrair texto da CTPS', 'type': 'n8n-nodes-base.extractFromFile',
    'typeVersion': 1, 'position': [1220, 700], 'onError': 'continueErrorOutput',
    'parameters': {'operation': 'pdf', 'binaryPropertyName': 'arquivo',
        'options': {'maxPages': 1, 'joinPages': True, 'password': ''}}}
interpret = {'id': str(uuid.uuid4()), 'name': 'Validar dados da CTPS', 'type': 'n8n-nodes-base.code',
    'typeVersion': 2, 'position': [1460, 700], 'parameters': {'jsCode': read('InterpretarCTPS.js')}}
failure = {'id': str(uuid.uuid4()), 'name': 'Tratar PDF inválido', 'type': 'n8n-nodes-base.code',
    'typeVersion': 2, 'position': [1460, 940], 'parameters': {'jsCode':
        "return [{json:{dados:{},identificados:[],completos:[],validado:false,resultado:'ctps_invalida',releituraNecessaria:false,feedback:'Não consegui abrir esse PDF. Envie novamente a Carteira de Trabalho Digital exportada pelo aplicativo, sem senha e com os dados pessoais.'}}];"}}
flow['nodes'].extend([gate, prepare, convert, extract, interpret, failure])
flow['connections']['Tipo de mídia bloqueado?']['main'][1] = [edge(gate['name'])]
flow['connections'][gate['name']] = {'main': [[edge(prepare['name'])], [edge('É imagem?')]]}
for start, end in [(prepare, convert), (convert, extract), (interpret, {'name': 'Preparar resultado da leitura'}),
                   (failure, {'name': 'Preparar resultado da leitura'})]:
    flow['connections'][start['name']] = {'main': [[edge(end['name'])]]}
flow['connections'][extract['name']] = {'main': [[edge(interpret['name'])], [edge(failure['name'])]]}
nodes['Escopo desta versão']['parameters']['content'] += (
    '\n\nCTPS Digital obrigatória, PDF original até 10 MB. Texto da primeira página, sem IA. '
    'Nome, CPF (checksum + cadastro), nascimento, sexo, nacionalidade e nome da mãe. '
    'Salvar PDF apenas se aceito. Não coletar contratos/salários nem usar endereço do empregador. '
    'Não substitui RG/CPF ou CNH. Aplicar 10-ctps-digital.sql antes de publicar.')
flow.update(versionId=str(uuid.uuid4()), active=False, activeVersionId=None, pinData={}, staticData=None)
flow.pop('activeVersion', None)
target.write_text(json.dumps([flow], ensure_ascii=False, indent=2), encoding='utf-8')
print('Fluxo preparado: CTPS obrigatória com leitura de PDF e validação determinística.')
