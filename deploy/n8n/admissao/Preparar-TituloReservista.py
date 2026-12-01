"""Atualiza somente Admissão - Documentos; não executa mensagens ou OCR."""
import copy
import json
import sys
import uuid
from pathlib import Path

folder = Path(__file__).resolve().parent
source, target = map(Path, sys.argv[1:3])
data = json.loads(source.read_text(encoding='utf-8-sig'))
if isinstance(data, dict):
    data = [data]
flow = copy.deepcopy(next(w for w in data if w['id'] == '1e5223abbf454522b033'))
nodes = {n['name']: n for n in flow['nodes']}
read = lambda name: (folder / name).read_text(encoding='utf-8')
for name, file in [('Entrada da admissão', 'Entrada.js'), ('Montar resposta', 'MontarResposta.js'),
                   ('Finalizar resposta ao usuário', 'FinalizarResposta.js'), ('Orientar envio permitido', 'ResponderTipoBloqueado.js'),
                   ('Retornar andamento', 'RetornarAndamento.js')]:
    nodes[name]['parameters']['jsCode'] = read(file)
helper = read('ValidarDocumentosAdicionais.js') + '\n'
for name in ['Interpretar documento', 'Validar segunda leitura']:
    nodes[name]['parameters']['jsCode'] = helper + read('InterpretarOCR.js')
for name, file in [('Consultar solicitação', 'ConsultarSolicitacao.sql'),
                   ('Guardar imagem e dados', 'SalvarArquivo.sql'), ('Atualizar pendências', 'AtualizarPendencias.sql')]:
    nodes[name]['parameters']['query'] = read(file)
nodes['Ler documento']['parameters']['text'] = read('PromptOCR.txt')
nodes['Reler documento em alta resolução']['parameters']['text'] = read('PromptReleitura.txt') + '\n' + read('PromptOCR.txt')
nodes['Agente de atendimento da admissão']['parameters']['options']['systemMessage'] = read('PromptAtendimento.txt')

# Reaproveita a extração nativa do PDF, limitada à primeira página.
renames = {'É PDF da CTPS?': 'É PDF de documento?', 'Preparar PDF da CTPS': 'Preparar PDF recebido',
           'Converter PDF da CTPS': 'Converter PDF recebido', 'Extrair texto da CTPS': 'Extrair texto do PDF',
           'Validar dados da CTPS': 'Validar documento PDF'}
for old, new in renames.items():
    if old in nodes:
        node = nodes.pop(old)
        node['name'] = new
        nodes[new] = node
        flow['connections'][new] = flow['connections'].pop(old, {})
for con in flow['connections'].values():
    for outputs in con.values():
        for edges in outputs:
            for edge in edges:
                edge['node'] = renames.get(edge['node'], edge['node'])
nodes['Converter PDF recebido']['parameters']['options']['fileName'] = 'documento.pdf'
nodes['Extrair texto do PDF']['parameters']['options']['maxPages'] = 1
nodes['Validar documento PDF']['parameters']['jsCode'] = helper + '''
const conteudo = $input.first().json;
const textoPdf = (Array.isArray(conteudo.text) ? conteudo.text[0] : conteudo.text) ?? '';
if (!conteudo.error && typeof textoPdf === 'string' && textoPdf.length <= 200000) {
  if (/Carteira\\s+de\\s+Trabalho\\s+Digital/i.test(textoPdf)) return (() => {
''' + read('InterpretarCTPS.js') + '''
  })();
  if (/T[IÍ]TULO\\s+ELEITORAL/i.test(textoPdf)) return (() => {
''' + read('InterpretarTituloPDF.js') + '''
  })();
}
return [{json:{dados:{},identificados:[],completos:[],validado:false,resultado:'pdf_invalido',releituraNecessaria:false,
  feedback:'Não consegui identificar esse PDF. Envie o arquivo original da CTPS Digital ou do e-Título, sem senha. Para o certificado militar ou título físico, envie uma foto nítida.'}}];
'''
nodes['Tratar PDF inválido']['parameters']['jsCode'] = "return [{json:{dados:{},identificados:[],completos:[],validado:false,resultado:'pdf_invalido',releituraNecessaria:false,feedback:'Não consegui abrir esse PDF. Envie o PDF original da CTPS Digital ou do e-Título, sem senha e com até 10 MB.'}}];"

edge = lambda name: {'node': name, 'type': 'main', 'index': 0}
def code(name, file, position):
    return {'id': str(uuid.uuid4()), 'name': name, 'type': 'n8n-nodes-base.code', 'typeVersion': 2,
            'position': position, 'parameters': {'jsCode': read(file)}}
def gate(name, expression, position):
    node = copy.deepcopy(nodes['É imagem?'])
    node.update(id=str(uuid.uuid4()), name=name, position=position)
    node['parameters']['conditions']['conditions'][0].update(id=str(uuid.uuid4()), leftValue=expression)
    return node
if 'Interpretar resposta sobre sexo' not in nodes:
    sex = code('Interpretar resposta sobre sexo', 'InterpretarSexoInformado.js', [240, 1250])
    informed = gate('Informou sexo nesta etapa?', '={{ !!$json.sexoInformado }}', [480, 1250])
    save = copy.deepcopy(nodes['Consultar solicitação'])
    save.update(id=str(uuid.uuid4()), name='Guardar sexo informado', position=[720, 1250])
    save['parameters']['query'] = read('GuardarSexoInformado.sql')
    save['parameters']['options']['queryReplacement'] = '={{ [ $json.solicitacao_id, $json.sexoInformado ] }}'
    ask = gate('Precisa informar sexo?', "={{ $json.faltantes.length === 1 && $json.faltantes[0] === 'sexo_reservista' }}", [1200, 1250])
    flow['nodes'].extend([sex, informed, save, ask])
    flow['connections']['Mensagem repetida?']['main'][1] = [edge(sex['name'])]
    flow['connections'][sex['name']] = {'main': [[edge(informed['name'])]]}
    flow['connections'][informed['name']] = {'main': [[edge(save['name'])], [edge('Tipo de mídia bloqueado?')]]}
    flow['connections'][save['name']] = {'main': [[edge('Atualizar pendências')]]}
    flow['connections']['Montar resposta'] = {'main': [[edge(ask['name'])]]}
    flow['connections'][ask['name']] = {'main': [[edge('Responder ao usuário')], [edge('Agente de atendimento da admissão')]]}
else:
    nodes['Interpretar resposta sobre sexo']['parameters']['jsCode'] = read('InterpretarSexoInformado.js')
    nodes['Guardar sexo informado']['parameters']['query'] = read('GuardarSexoInformado.sql')
nodes['Enviar link de conferência?']['parameters']['conditions']['conditions'][0]['leftValue'] = (
    "={{ $json.contextoConversa.coletaCompleta === true && ($json.contextoConversa.resultadoLeitura === 'validado' "
    "|| $json.contextoConversa.sexoInformado === true || /\\b(link|renovar|reenvie|reenviar)\\b/i.test($('Entrada da admissão').first().json.texto)) }}")
nodes['Escopo desta versão']['parameters']['content'] = (
    '## Documentos de admissão\nCNH OU RG + CPF, comprovante, CTPS Digital e título de eleitor.\n'
    'Título: foto ou PDF do e-Título, inscrição com 12 dígitos e zeros iniciais.\n'
    'Sexo explicitamente informado: masculino solicita certificado de reservista/dispensa por último; '
    'feminino dispensa essa coleta. Sem sexo identificado: pergunta determinística 1/2 antes do link.\n'
    'Documento militar: nome + Nº do certificado + SÉRIE; RA é outro campo.\n'
    'Fotos: Terra e releitura condicional Sol. PDF nativo: primeira página, sem IA.\n'
    'Somente arquivos aceitos são gravados. Conferência não comprova autenticidade ou admissão.\n'
    'Aplicar 12-titulo-reservista.sql antes de publicar. Coletas já confirmadas são preservadas.')
flow.update(versionId=str(uuid.uuid4()), active=False, activeVersionId=None, pinData={}, staticData=None)
for key in ['activeVersion', 'shared']:
    flow.pop(key, None)
target.write_text(json.dumps([flow], ensure_ascii=False, indent=2), encoding='utf-8')
print('Fluxo preparado com título obrigatório e documento militar condicional por último.')
