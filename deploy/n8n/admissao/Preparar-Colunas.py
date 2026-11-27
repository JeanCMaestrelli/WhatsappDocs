"""Atualiza SQL e prepara o rascunho usando a exportação mais recente."""
import copy
import json
import sys
import uuid
from pathlib import Path

folder = Path(__file__).resolve().parent
read = lambda name: (folder / name).read_text(encoding='utf-8')
fields = {
    'nome': "COALESCE(dados#>>'{cnh,nome}',dados#>>'{rg,nome}',dados#>>'{cpf,nome}')",
    'cpf': "COALESCE(dados#>>'{cnh,cpf}',dados#>>'{cpf,cpf}',dados#>>'{rg,cpf}')",
    'rg': "regexp_replace(COALESCE(dados#>>'{cnh,rg}',dados#>>'{rg,rg}'),'[[:space:]]','','g')",
    'cnh': "dados#>>'{cnh,cnh}'",
    'titular_comprovante': "dados#>>'{comprovante_residencia,titular_comprovante}'",
}
for key in ['logradouro','numero','complemento','bairro','cidade','uf','cep']:
    fields[key] = "dados#>>'{comprovante_residencia,endereco," + key + "}'"
assign = ',\n    '.join(f'{key} = {value.replace("dados", "pendencias.dados")}' for key,value in fields.items())
for name in ['ConsultarSolicitacao.sql','AtualizarPendencias.sql']:
    sql = read(name).replace('admissao_arquivo arq','admissao_documentos_validos arq')
    sql = sql.replace("arq.resultado = 'validado' AND ", '').replace(" AND arq.resultado = 'validado'", '')
    if name == 'AtualizarPendencias.sql' and 'titular_comprovante =' not in sql:
        sql = sql.replace('SET dados_extraidos = pendencias.dados,', 'SET dados_extraidos = pendencias.dados,\n    ' + assign + ',')
    (folder / name).write_text(sql,encoding='utf-8')

types = {key:'varchar(200)' for key in fields}
types.update(cpf='varchar(11)',rg='varchar(30)',cnh='varchar(20)',uf='char(2)',cep='varchar(8)')
columns = ',\n  '.join(f'ADD COLUMN IF NOT EXISTS {key} {kind}' for key,kind in types.items())
migration = '''-- Campos administrativos pesquisáveis; JSON preservado como extração original.
-- Executar depois de 02-documentos-validos.sql. Não apaga arquivos antigos.
BEGIN;
ALTER TABLE admissao_solicitacao
  ''' + columns + ''';
CREATE INDEX IF NOT EXISTS ix_admissao_solicitacao_cpf ON admissao_solicitacao(cpf);
WITH documentos AS (
  SELECT DISTINCT ON (arq.solicitacaoid,tipo) arq.solicitacaoid,tipo,arq.dados_extraidos
  FROM admissao_documentos_validos arq CROSS JOIN LATERAL unnest(arq.tipos_completos) tipo
  ORDER BY arq.solicitacaoid,tipo,arq.id DESC
), resumo AS (
  SELECT sol.id,COALESCE(jsonb_object_agg(doc.tipo,doc.dados_extraidos)
    FILTER (WHERE doc.tipo IS NOT NULL),'{}'::jsonb) AS dados
  FROM admissao_solicitacao sol LEFT JOIN documentos doc ON doc.solicitacaoid=sol.id GROUP BY sol.id
), pendencias AS (
  SELECT id,dados,(dados ? 'cnh' OR dados ?& ARRAY['rg','cpf'])
    AND dados ? 'comprovante_residencia' AS completo FROM resumo
)
UPDATE admissao_solicitacao sol SET dados_extraidos=pendencias.dados,
    ''' + assign + ''',
    status=CASE WHEN pendencias.completo THEN 'aguardando_conferencia' ELSE 'aguardando_documentos' END,
    atualizado_em=CURRENT_TIMESTAMP
FROM pendencias WHERE sol.id=pendencias.id;
UPDATE uraprocesso pro SET
  status=CASE WHEN sol.status='aguardando_conferencia' THEN 'aguardando_conferencia' ELSE 'aberto' END,
  etapa=sol.status,atualizado_em=CURRENT_TIMESTAMP
FROM admissao_solicitacao sol WHERE sol.processoid=pro.id
  AND pro.tipo='documentos' AND pro.status IN ('aberto','aguardando_conferencia');
COMMIT;
'''
(folder / '03-campos-solicitacao.sql').write_text(migration,encoding='utf-8')
source,target = map(Path,sys.argv[1:3])
flows = json.loads(source.read_text(encoding='utf-8-sig'))
flow = copy.deepcopy(next(f for f in flows if f['id']=='1e5223abbf454522b033'))
nodes = {n['name']:n for n in flow['nodes']}
for name,file in [('Interpretar documento','InterpretarOCR.js'),('Finalizar resposta ao usuário','FinalizarResposta.js')]:
    nodes[name]['parameters']['jsCode']=read(file)
for name,file in [('Consultar solicitação','ConsultarSolicitacao.sql'),('Guardar imagem e dados','SalvarArquivo.sql'),('Atualizar pendências','AtualizarPendencias.sql')]:
    nodes[name]['parameters']['query']=read(file)
nodes['Ler documento']['parameters']['text']=read('PromptOCR.txt')
nodes['Agente de atendimento da admissão']['parameters']['options']['systemMessage']=read('PromptAtendimento.txt')
nodes['Escopo desta versão']['parameters']['content'] += '\n\nCNH: nome, CPF, RG (DOC. IDENTIDADE) e registro obrigatórios. Dados separados em colunas de admissao_solicitacao; imagens somente na view de documentos válidos.'
flow['versionId']=str(uuid.uuid4())
target.write_text(json.dumps(flow,ensure_ascii=False,indent=2),encoding='utf-8')
print('SQL e rascunho preparados; nenhuma execução de atendimento.')
