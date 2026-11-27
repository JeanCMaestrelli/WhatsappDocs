-- DESTRUTIVO: somente para reiniciar os testes locais de documentos, com backup.
-- Publicar primeiro o rascunho compatível. Não usar como migração de produção.
BEGIN;
LOCK TABLE uraprocesso,admissao_solicitacao,admissao_arquivo IN ACCESS EXCLUSIVE MODE;
DROP VIEW IF EXISTS admissao_documentos_validos;
TRUNCATE TABLE admissao_arquivo,admissao_solicitacao RESTART IDENTITY;
DELETE FROM uraprocesso WHERE tipo='documentos';
ALTER TABLE admissao_solicitacao DROP COLUMN IF EXISTS dados_extraidos;
ALTER TABLE admissao_arquivo
  DROP COLUMN IF EXISTS tipos_identificados,
  DROP COLUMN IF EXISTS resultado;
-- Só documentos aceitos chegam a esta tabela; restrições protegem inclusive
-- inserções fora do fluxo. O CPF também passa pelo checksum no código da extração.
ALTER TABLE admissao_arquivo DROP CONSTRAINT IF EXISTS admissao_arquivo_documento_completo;
ALTER TABLE admissao_arquivo ADD CONSTRAINT admissao_arquivo_documento_completo CHECK (COALESCE(
  jsonb_typeof(dados_extraidos)='object'
  AND cardinality(tipos_completos)>0
  AND array_position(tipos_completos,NULL) IS NULL
  AND tipos_completos <@ ARRAY['cpf','rg','cnh','comprovante_residencia']::text[]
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
COMMIT;
