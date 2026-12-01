-- Título obrigatório; documento militar solicitado por último para sexo masculino.
-- Sem excluir arquivos ou reabrir solicitações já confirmadas/conferidas/integradas.
BEGIN;
ALTER TABLE admissao_solicitacao
  ADD COLUMN IF NOT EXISTS titulo_eleitor varchar(12),
  ADD COLUMN IF NOT EXISTS reservista_numero varchar(30),
  ADD COLUMN IF NOT EXISTS reservista_serie varchar(20);
CREATE OR REPLACE FUNCTION admissao_documentos_faltantes(tipos text[], sexo text)
RETURNS text[] LANGUAGE sql IMMUTABLE AS $$
  WITH base AS (
    SELECT array_remove(ARRAY[
      CASE WHEN 'cnh'=ANY(tipos) OR tipos @> ARRAY['rg','cpf']::text[] THEN NULL
        WHEN 'cpf'=ANY(tipos) THEN 'rg_ou_cnh' WHEN 'rg'=ANY(tipos) THEN 'cpf_ou_cnh' ELSE 'identificacao' END,
      CASE WHEN 'comprovante_residencia'=ANY(tipos) THEN NULL ELSE 'comprovante_residencia' END,
      CASE WHEN 'ctps_digital'=ANY(tipos) THEN NULL ELSE 'ctps_digital' END,
      CASE WHEN 'titulo_eleitor'=ANY(tipos) THEN NULL ELSE 'titulo_eleitor' END
    ]::text[],NULL) AS faltantes
  )
  SELECT faltantes || CASE
    WHEN cardinality(faltantes)>0 THEN '{}'::text[]
    WHEN upper(btrim(COALESCE(sexo,''))) NOT IN ('MASCULINO','FEMININO') THEN ARRAY['sexo_reservista']::text[]
    WHEN upper(btrim(sexo))='MASCULINO' AND NOT ('reservista'=ANY(tipos)) THEN ARRAY['reservista']::text[]
    ELSE '{}'::text[] END FROM base;
$$;
ALTER TABLE admissao_arquivo DROP CONSTRAINT IF EXISTS admissao_arquivo_documento_completo;
ALTER TABLE admissao_arquivo ADD CONSTRAINT admissao_arquivo_documento_completo CHECK (COALESCE(
  jsonb_typeof(dados_extraidos)='object'
  AND cardinality(tipos_completos)>0
  AND array_position(tipos_completos,NULL) IS NULL
  AND tipos_completos <@ ARRAY['cpf','rg','cnh','comprovante_residencia','ctps_digital','titulo_eleitor','reservista']::text[]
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
  AND (NOT ('titulo_eleitor'=ANY(tipos_completos)) OR (
    NULLIF(btrim(dados_extraidos->>'nome'),'') IS NOT NULL
    AND COALESCE(dados_extraidos->>'titulo_eleitor' ~ '^[0-9]{12}$',false)
    AND dados_extraidos->>'titulo_eleitor' !~ '^([0-9])\1{11}$'))
  AND (NOT ('reservista'=ANY(tipos_completos)) OR (
    NULLIF(btrim(dados_extraidos->>'nome'),'') IS NOT NULL
    AND COALESCE(dados_extraidos->>'reservista_numero' ~ '^[0-9]{1,30}$',false)
    AND COALESCE(dados_extraidos->>'reservista_serie' ~ '^[A-Z0-9][A-Z0-9 ./-]{0,19}$',false)))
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
ALTER TABLE admissao_arquivo DROP CONSTRAINT IF EXISTS admissao_arquivo_formatos;
ALTER TABLE admissao_arquivo ADD CONSTRAINT admissao_arquivo_formatos CHECK (COALESCE(
  CASE WHEN mimetype='application/pdf' THEN
    substring(imagem FROM 1 FOR 5)=decode('255044462d','hex')
    AND (tipos_completos=ARRAY['titulo_eleitor']::text[] OR (
      tipos_completos=ARRAY['ctps_digital']::text[]
      AND NULLIF(btrim(dados_extraidos->>'nome'),'') IS NOT NULL
      AND dados_extraidos->>'cpf' ~ '^[0-9]{11}$'
      AND (dados_extraidos->>'data_nascimento' IS NULL OR (
        dados_extraidos->>'data_nascimento' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
        AND (dados_extraidos->>'data_nascimento')::date BETWEEN DATE '1900-01-01' AND CURRENT_DATE))
      AND (dados_extraidos->>'sexo' IS NULL OR lower(dados_extraidos->>'sexo') IN ('masculino','feminino','não informado','não especificado'))))
  ELSE NOT ('ctps_digital'=ANY(tipos_completos)) END,false));
WITH pendentes AS (
  SELECT sol.id,sol.processoid FROM admissao_solicitacao sol JOIN uraprocesso pro ON pro.id=sol.processoid
  WHERE sol.confirmado_usuario_em IS NULL AND sol.conferido_em IS NULL AND NOT sol.integrado
    AND sol.status<>'conferido' AND pro.status IN ('aberto','aguardando_conferencia')
    AND cardinality(admissao_documentos_faltantes(ARRAY(SELECT DISTINCT unnest(arq.tipos_completos)
      FROM admissao_arquivo arq WHERE arq.solicitacaoid=sol.id),sol.sexo))>0
), atualizar AS (
  UPDATE admissao_solicitacao sol SET status='aguardando_documentos',link_token_hash=NULL,link_expira_em=NULL,
    atualizado_em=CURRENT_TIMESTAMP FROM pendentes WHERE sol.id=pendentes.id RETURNING sol.processoid
)
UPDATE uraprocesso pro SET status='aberto',etapa='aguardando_documentos',atualizado_em=CURRENT_TIMESTAMP
FROM atualizar WHERE pro.id=atualizar.processoid;
COMMIT;
