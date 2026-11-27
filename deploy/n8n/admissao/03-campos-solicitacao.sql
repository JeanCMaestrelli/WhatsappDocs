-- Campos administrativos pesquisáveis; JSON preservado como extração original.
-- Executar depois de 02-documentos-validos.sql. Não apaga arquivos antigos.
BEGIN;
ALTER TABLE admissao_solicitacao
  ADD COLUMN IF NOT EXISTS nome varchar(200),
  ADD COLUMN IF NOT EXISTS cpf varchar(11),
  ADD COLUMN IF NOT EXISTS rg varchar(30),
  ADD COLUMN IF NOT EXISTS cnh varchar(20),
  ADD COLUMN IF NOT EXISTS titular_comprovante varchar(200),
  ADD COLUMN IF NOT EXISTS logradouro varchar(200),
  ADD COLUMN IF NOT EXISTS numero varchar(200),
  ADD COLUMN IF NOT EXISTS complemento varchar(200),
  ADD COLUMN IF NOT EXISTS bairro varchar(200),
  ADD COLUMN IF NOT EXISTS cidade varchar(200),
  ADD COLUMN IF NOT EXISTS uf char(2),
  ADD COLUMN IF NOT EXISTS cep varchar(8);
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
    nome = COALESCE(pendencias.dados#>>'{cnh,nome}',pendencias.dados#>>'{rg,nome}',pendencias.dados#>>'{cpf,nome}'),
    cpf = COALESCE(pendencias.dados#>>'{cnh,cpf}',pendencias.dados#>>'{cpf,cpf}',pendencias.dados#>>'{rg,cpf}'),
    rg = regexp_replace(COALESCE(pendencias.dados#>>'{cnh,rg}',pendencias.dados#>>'{rg,rg}'),'[[:space:]]','','g'),
    cnh = pendencias.dados#>>'{cnh,cnh}',
    titular_comprovante = pendencias.dados#>>'{comprovante_residencia,titular_comprovante}',
    logradouro = pendencias.dados#>>'{comprovante_residencia,endereco,logradouro}',
    numero = pendencias.dados#>>'{comprovante_residencia,endereco,numero}',
    complemento = pendencias.dados#>>'{comprovante_residencia,endereco,complemento}',
    bairro = pendencias.dados#>>'{comprovante_residencia,endereco,bairro}',
    cidade = pendencias.dados#>>'{comprovante_residencia,endereco,cidade}',
    uf = pendencias.dados#>>'{comprovante_residencia,endereco,uf}',
    cep = pendencias.dados#>>'{comprovante_residencia,endereco,cep}',
    status=CASE WHEN pendencias.completo THEN 'aguardando_conferencia' ELSE 'aguardando_documentos' END,
    atualizado_em=CURRENT_TIMESTAMP
FROM pendencias WHERE sol.id=pendencias.id;
UPDATE uraprocesso pro SET
  status=CASE WHEN sol.status='aguardando_conferencia' THEN 'aguardando_conferencia' ELSE 'aberto' END,
  etapa=sol.status,atualizado_em=CURRENT_TIMESTAMP
FROM admissao_solicitacao sol WHERE sol.processoid=pro.id
  AND pro.tipo='documentos' AND pro.status IN ('aberto','aguardando_conferencia');
COMMIT;
