"""Atualiza extração opcional do titular; dependentes são preenchidos no link."""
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
read = lambda filename: (folder/filename).read_text(encoding='utf-8')
for name in ['Interpretar documento','Validar segunda leitura']:
    nodes[name]['parameters']['jsCode'] = read('InterpretarOCR.js')
nodes['Validar dados da CTPS']['parameters']['jsCode'] = read('InterpretarCTPS.js')
nodes['Atualizar pendências']['parameters']['query'] = read('AtualizarPendencias.sql')
nodes['Ler documento']['parameters']['text'] = read('PromptOCR.txt')
nodes['Reler documento em alta resolução']['parameters']['text'] = read('PromptReleitura.txt')+'\n\n'+read('PromptOCR.txt')
nodes['Escopo desta versão']['parameters']['content'] += (
    '\n\nComplementos do titular: preencher somente o explícito nos documentos aceitos; '
    'ausentes ficam null para o link. Raça/cor nunca inferida pela aparência. '
    'Dependentes (nome, CPF e nascimento) declarados no formulário; não coletados por OCR. '
    'Aplicar 11-dados-titular-dependentes.sql antes de publicar.')
flow.update(versionId=str(uuid.uuid4()), active=False, activeVersionId=None, pinData={}, staticData=None)
flow.pop('activeVersion',None)
target.write_text(json.dumps([flow],ensure_ascii=False,indent=2),encoding='utf-8')
print('Fluxo preparado com dados complementares opcionais na extração.')
