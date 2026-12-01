"""Prepara correções a partir de exportação recente, sem importar ou executar fluxos.

Uso: python Revisar-Atestados-Ura.py export.json destino.json prompt-atestados.txt
A saída privada preserva referências de credenciais para posterior importação local.
"""
import copy
import json
import sys
import uuid
from pathlib import Path

source, target, prompt = map(Path, sys.argv[1:4])
flows = json.loads(source.read_text(encoding='utf-8-sig'))
if isinstance(flows, dict):
    flows = [flows]
by_id = {flow['id']: copy.deepcopy(flow) for flow in flows}
ura = by_id['WugBXVSbxMbSkRGt']
att = by_id['kwTHHp_JE4p4d9w0ps1Xi']
docs = by_id['YoTi7VQpgbm4Y358wE0X4']
folder = Path(__file__).resolve().parent


def find(flow, name):
    return next(node for node in flow['nodes'] if node['name'] == name)


def edge(name):
    return {'node': name, 'type': 'main', 'index': 0}


def link(flow, before, after):
    flow['connections'][before] = {'main': [[edge(after)]]}


# O telefone normalizado permanece separado do JID real usado nas respostas.
find(ura, 'Normalizar mensagem')['parameters']['jsCode'] = (
    folder / 'ura/NormalizarMensagem.js').read_text(encoding='utf-8')
find(ura, 'Interpretar opção do menu')['parameters']['jsCode'] = (
    folder / 'ura/InterpretarOpcaoMenu.js').read_text(encoding='utf-8')
find(att, 'Entrada da mensagem')['parameters']['jsCode'] = (
    folder / 'ura/EntradaAtestados.js').read_text(encoding='utf-8')

# Os Sets recebem a linha SQL de cadastro, portanto devem consultar a entrada.
for name in ['Imagem', 'Documento', 'Album', 'Audio', 'Video']:
    for assignment in find(att, name)['parameters']['assignments']['assignments']:
        field = assignment['name']
        if field == 'celular':
            assignment['value'] = "={{ $('Entrada da mensagem').first().json.celular }}"
        elif field == 'messageType':
            assignment['value'] = "={{ $('Entrada da mensagem').first().json.body.data.messageType }}"
        elif field in ['mimetype', 'imagem']:
            assignment['value'] = "={{ $('Entrada da mensagem').first().json.midia." + field + ' }}'
        elif field == 'mensagem':
            assignment['value'] = "={{ $('Entrada da mensagem').first().json.body.data.message.imageMessage?.caption ?? '' }}"

# O mesmo caminho recebe fotos e imagens anexadas como documento. Outros arquivos
# recebem orientação, em vez de serem enviados ao recurso de análise de imagens.
prep = {
    'id': str(uuid.uuid4()), 'name': 'Preparar imagem do atestado',
    'type': 'n8n-nodes-base.code', 'typeVersion': 2,
    'position': [find(att, 'Imagem')['position'][0] + 240, find(att, 'Imagem')['position'][1]],
    'parameters': {'jsCode': (folder / 'PrepararImagemAtestado.js').read_text(encoding='utf-8')},
}
accepted = copy.deepcopy(find(att, 'If'))
accepted.update(id=str(uuid.uuid4()), name='Imagem do atestado aceita?',
                position=[prep['position'][0] + 240, prep['position'][1]])
accepted['parameters'] = {
    'conditions': {
        'options': {'caseSensitive': True, 'leftValue': '', 'typeValidation': 'strict', 'version': 3},
        'conditions': [{'id': str(uuid.uuid4()), 'leftValue': '={{ $json.midiaAceita }}',
                        'rightValue': True, 'operator': {'type': 'boolean', 'operation': 'true', 'singleValue': True}}],
        'combinator': 'and',
    }, 'options': {},
}
guide = copy.deepcopy(find(att, 'Enviar texto6'))
guide.update(id=str(uuid.uuid4()), name='Orientar envio de foto',
             position=[accepted['position'][0] + 240, accepted['position'][1] + 180])
guide['parameters']['messageText'] = '={{ $json.mensagemResposta }}'
new_names = [prep['name'], accepted['name'], guide['name']]
assert not any(node['name'] in new_names for node in att['nodes']), 'Revisão já aplicada; use exportação anterior.'
att['nodes'].extend([prep, accepted, guide])
link(att, 'Imagem', prep['name'])
link(att, 'Documento', prep['name'])
link(att, prep['name'], accepted['name'])
att['connections'][accepted['name']] = {'main': [[edge('AI Agent')], [edge(guide['name'])]]}

# Switch V3 instalado: fallbackOutput='extra' cria a saída após as regras.
# Tipos ainda desconhecidos recebem orientação e não desaparecem sem resposta.
switch = find(att, 'TipoMensagem')['parameters']
switch.setdefault('options', {}).update(fallbackOutput='extra', renameFallbackOutput='Outros formatos')
branches = att['connections']['TipoMensagem']['main']
rule_count = len(switch['rules']['values'])
assert len(branches) == rule_count, 'As saídas do TipoMensagem diferem da base esperada.'
branches.append([edge('Enviar texto6')])

find(att, 'ExtrairDados')['parameters']['jsCode'] = (folder / 'ExtrairDados.js').read_text(encoding='utf-8')
sql = find(att, 'Execute a SQL query')['parameters']
sql['query'] = (folder / 'InserirAtestado.sql').read_text(encoding='utf-8')
sql.setdefault('options', {})['queryReplacement'] = '=' + (
    folder / 'InserirAtestado-parametros.txt').read_text(encoding='utf-8').strip()

# Concluir após a resposta de sucesso da API, antes de confirmar pelo WhatsApp.
# Entrada pelo webhook direto não possui processo URA, mas ainda recebe confirmação.
finish = find(att, 'Concluir processo da URA')['parameters']
finish['query'] = """WITH concluido AS (
  UPDATE uraprocesso
  SET status = 'concluido', etapa = 'concluido', atualizado_em = CURRENT_TIMESTAMP,
      contexto = contexto || jsonb_build_object('atestado_id', $4::integer)
  WHERE id = $1::bigint AND pessoaid = $2::integer AND instancia = $3::text
    AND tipo = 'atestados' AND status = 'aberto' AND $5::boolean = true
  RETURNING id::text AS processo_id, status
)
SELECT processo_id, status FROM concluido
UNION ALL
SELECT NULL::text, 'sem_processo_ura'::text
WHERE $1::bigint IS NULL AND $5::boolean = true;"""
link(att, 'If2', 'Criar Relacionamento')
# If2 conserva a saída false vazia, sem tratar falha como sucesso.
att['connections']['If2']['main'].append([])
link(att, 'Criar Relacionamento', 'Concluir processo da URA')
link(att, 'Concluir processo da URA', 'Enviar texto1')
att['connections'].pop('Enviar texto1', None)

# A saída de erro do agente não contém output. Ofereça orientação estável.
find(att, 'Enviar texto10')['parameters']['messageText'] = (
    'Pode enviar uma foto legível do atestado aqui na conversa. '
    'Fotografe o documento inteiro, com boa iluminação e sem cortes.')

find(docs, 'Analyze image')['parameters']['text'] = prompt.read_text(encoding='utf-8-sig').strip()

selected = [ura, att, docs]
for flow in selected:
    names = {node['name'] for node in flow['nodes']}
    for before, outputs in flow['connections'].items():
        assert before in names, f'Origem inexistente: {before}'
        for branches in outputs.values():
            for branch in branches:
                for connection in branch:
                    assert connection['node'] in names, f'Destino inexistente: {connection["node"]}'
    flow['active'] = False
    flow['activeVersionId'] = None
    flow.pop('activeVersion', None)
    flow['versionId'] = str(uuid.uuid4())

target.parent.mkdir(parents=True, exist_ok=True)
target.write_text(json.dumps(selected, ensure_ascii=False, indent=2), encoding='utf-8')
print('Preparados UraIA, Atestados Whatsapp e VerificarDocs como rascunhos privados. Nenhum fluxo importado ou executado.')
