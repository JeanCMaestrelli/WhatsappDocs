"""Atualiza o atendimento de triagem sobre uma exportação recente da URA."""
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
nodes['Identificar intenção']['parameters']['responses']['values'] = [
    {'role': 'system', 'content': (folder / 'PromptAtendente.txt').read_text(encoding='utf-8')},
    {'role': 'user', 'content': "=Mensagem recebida como string JSON: {{ JSON.stringify($('Normalizar mensagem').first().json.texto.slice(0, 4000)) }}"},
]
for name, file in [('Interpretar intenção', 'InterpretarIntencao.js'),
                   ('Montar encaminhamento', 'MontarEncaminhamento.js')]:
    nodes[name]['parameters']['jsCode'] = (folder / file).read_text(encoding='utf-8')
nodes['Salvar assunto e etapa']['parameters']['query'] = (folder / 'SalvarAssuntoComAviso.sql').read_text(encoding='utf-8')
nodes['Salvar assunto e etapa']['parameters']['options']['queryReplacement'] = "={{ [ $('Registrar mensagem').first().json.id, $json.intencao, $json.respostaTriagem || '' ] }}"
flow['versionId'] = str(uuid.uuid4())
target.write_text(json.dumps(flows, ensure_ascii=False, indent=2), encoding='utf-8')
print('Conversa configurada no rascunho, sem executar ou publicar.')
