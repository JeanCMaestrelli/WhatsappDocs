-- CTPS Digital obrigatória para coletas ainda não confirmadas.
-- Preserva pessoas, documentos e solicitações encerradas/confirmadas/integradas.
BEGIN;
ALTER TABLE admissao_solicitacao
  ADD COLUMN IF NOT EXISTS data_nascimento date,
  ADD COLUMN IF NOT EXISTS sexo varchar(30),
  ADD COLUMN IF NOT EXISTS nacionalidade varchar(100),
  ADD COLUMN IF NOT EXISTS nome_mae varchar(200);
ALTER TABLE admissao_arquivo DROP CONSTRAINT IF EXISTS admissao_arquivo_mimetype_check;
ALTER TABLE admissao_arquivo ADD CONSTRAINT admissao_arquivo_mimetype_check
  CHECK(mimetype IN ('image/jpeg','image/png','image/webp','application/pdf'));
ALTER TABLE admissao_arquivo DROP CONSTRAINT IF EXISTS admissao_arquivo_documento_completo;
ALTER TABLE admissao_arquivo ADD CONSTRAINT admissao_arquivo_documento_completo CHECK (COALESCE(
  jsonb_typeof(dados_extraidos)='object'
  AND cardinality(tipos_completos)>0
  AND array_position(tipos_completos,NULL) IS NULL
  AND tipos_completos <@ ARRAY['cpf','rg','cnh','comprovante_residencia','ctps_digital']::text[]
  AND (NOT ('cpf'=ANY(tipos_completos)) OR (
    NULLIF(btrim(dados_extraidos->>'nome'),'') IS NOT NULL
    AND COALESCE(dados_extraidos->>'cpf' ~ '^[0-9]{11}$',false)))
  AND (NOT ('rg'=ANY(tipos_completos)) OR (
    NULLIF(btrim(dados_extraidos->>'nome'),'') IS NOT NULL
    AND COALESCE(dados_extraidos->>'rg' ~ '^[A-Za-z0-9./-]{3,30}$',false)))
  AND (NOT ('cnh'=ANY(tipos_completos)) OR (
    NULLIF(btrim(dados_extraidos->>'nome'),'') IS NOT NULL
    AND COALESCE(dados_extraidos->>'cpf' ~ '^[0-9]{11}$',false)
    AND COALESCE(dados_extraidos->>'rg' ~ '^[A-Za-z0-9./-]{3,30}$',false)
    AND COALESCE(dados_extraidos->>'cnh' ~ '^[0-9]{5,20}$',false)))
  AND (NOT ('comprovante_residencia'=ANY(tipos_completos)) OR (
    NULLIF(btrim(dados_extraidos#>>'{endereco,logradouro}'),'') IS NOT NULL
    AND NULLIF(btrim(dados_extraidos#>>'{endereco,numero}'),'') IS NOT NULL
    AND NULLIF(btrim(dados_extraidos#>>'{endereco,bairro}'),'') IS NOT NULL
    AND NULLIF(btrim(dados_extraidos#>>'{endereco,cidade}'),'') IS NOT NULL
    AND COALESCE(dados_extraidos#>>'{endereco,uf}' = ANY(ARRAY[
      'AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB',
      'PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO']),false)
    AND COALESCE(dados_extraidos#>>'{endereco,cep}' ~ '^[0-9]{8}$',false)))
,false));
ALTER TABLE admissao_arquivo DROP CONSTRAINT IF EXISTS admissao_arquivo_ctps;
ALTER TABLE admissao_arquivo ADD CONSTRAINT admissao_arquivo_ctps CHECK (COALESCE(
  CASE WHEN mimetype='application/pdf' THEN
    tipos_completos=ARRAY['ctps_digital']::text[]
    AND substring(imagem FROM 1 FOR 5)=decode('255044462d','hex')
    AND NULLIF(btrim(dados_extraidos->>'nome'),'') IS NOT NULL
    AND dados_extraidos->>'cpf' ~ '^[0-9]{11}$'
    AND dados_extraidos->>'data_nascimento' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
    AND (dados_extraidos->>'data_nascimento')::date BETWEEN DATE '1900-01-01' AND CURRENT_DATE
    AND lower(dados_extraidos->>'sexo') IN ('masculino','feminino','não informado','não especificado')
    AND NULLIF(btrim(dados_extraidos->>'nacionalidade'),'') IS NOT NULL
    AND NULLIF(btrim(dados_extraidos->>'nome_mae'),'') IS NOT NULL
  ELSE NOT ('ctps_digital'=ANY(tipos_completos)) END,false));

WITH afetadas AS (
  UPDATE admissao_solicitacao sol SET status='aguardando_documentos',
    link_token_hash=NULL,link_expira_em=NULL,atualizado_em=CURRENT_TIMESTAMP
  FROM uraprocesso pro
  WHERE pro.id=sol.processoid AND pro.status IN ('aberto','aguardando_conferencia')
    AND sol.status='aguardando_conferencia' AND NOT sol.integrado
    AND sol.confirmado_usuario_em IS NULL AND sol.conferido_em IS NULL
    AND NOT EXISTS(SELECT 1 FROM admissao_arquivo arq
      WHERE arq.solicitacaoid=sol.id AND 'ctps_digital'=ANY(arq.tipos_completos))
  RETURNING sol.processoid
)
UPDATE uraprocesso pro SET status='aberto',etapa='aguardando_documentos',atualizado_em=CURRENT_TIMESTAMP
FROM afetadas WHERE pro.id=afetadas.processoid;
COMMIT;
