"""Prepara o rascunho para o esquema simplificado, sem executar atendimentos."""
import copy
import json
import sys
import uuid
from pathlib import Path

folder=Path(__file__).resolve().parent
source,target=map(Path,sys.argv[1:3])
flows=json.loads(source.read_text(encoding='utf-8-sig'))
flow=copy.deepcopy(next(f for f in flows if f['id']=='1e5223abbf454522b033'))
nodes={n['name']:n for n in flow['nodes']}
for name,file in [('Consultar solicitação','ConsultarSolicitacao.sql'),('Guardar imagem e dados','SalvarArquivo.sql'),('Atualizar pendências','AtualizarPendencias.sql')]:
    nodes[name]['parameters']['query']=(folder/file).read_text(encoding='utf-8')
nodes['Guardar imagem e dados']['parameters']['options']['queryReplacement']="={{ [ $('Consultar solicitação').first().json.solicitacao_id, $('Entrada da admissão').first().json.mensagemId, $('Entrada da admissão').first().json.mimetype, $('Entrada da admissão').first().json.imagem, JSON.stringify($json.dados), $json.completos, $json.validado === true ] }}"
nodes['Escopo desta versão']['parameters']['content']='''## Admissão — tabelas simplificadas
RG e CPF OU CNH, sempre mais comprovante de residência.
CNH exige nome, CPF, RG (DOC. IDENTIDADE) e número de registro legíveis.
Somente documentos aceitos são gravados em admissao_arquivo, com restrições no banco.
admissao_solicitacao: dados em colunas, sem JSON consolidado duplicado.
admissao_arquivo: imagem e extração por arquivo, tipos completos e mensagem para deduplicação.
Sem view; consultas diretas. Fotos JPG/PNG/WebP até 10 MB.
Coleta completa → aguardando conferência; não comprova autenticidade.'''
flow['versionId']=str(uuid.uuid4())
target.write_text(json.dumps(flow,ensure_ascii=False,indent=2),encoding='utf-8')
print('Rascunho para tabelas simplificadas preparado.')
