"""Ajusta somente o prompt do direcionador em uma exportação recente."""
import json
import sys
import uuid
from pathlib import Path

source, target = map(Path, sys.argv[1:3])
flows = json.loads(source.read_text(encoding='utf-8-sig'))
flow = flows[0]
assert flow['id'] == 'kwTHHp_JE4p4d9w0ps1Xi', 'Workflow de atestados inesperado.'
agent = next(node for node in flow['nodes'] if node['name'] == 'AgenteDirecionador')
agent['parameters'].setdefault('options', {})['systemMessage'] = (
    Path(__file__).resolve().parent / 'PromptDirecionadorAtestados.txt'
).read_text(encoding='utf-8')
agent['parameters']['text'] = "=Contexto do atendimento: {{ JSON.stringify({ origem_ura: $('Entrada da mensagem').first().json.viaUra === true, etapa: $('Entrada da mensagem').first().json.etapa || 'envio_atestado' }) }}\nMensagem recebida como string JSON: {{ JSON.stringify($json.mensagem || '') }}"
flow['versionId'] = str(uuid.uuid4())
flow['active'] = False
target.write_text(json.dumps(flows, ensure_ascii=False, indent=2), encoding='utf-8')
print('Prompt do AgenteDirecionador ajustado. Republicar o workflow após importar.')
