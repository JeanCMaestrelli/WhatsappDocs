-- Fonte para a futura galeria do frontend. Não apaga os registros antigos.
CREATE OR REPLACE VIEW admissao_documentos_validos AS
SELECT id,solicitacaoid,mensagem_id,mimetype,imagem,dados_extraidos,
  tipos_completos,criado_em
FROM admissao_arquivo
WHERE resultado = 'validado' AND cardinality(tipos_completos) > 0
  AND tipos_completos <@ ARRAY['cpf','rg','cnh','comprovante_residencia']::text[]
  AND (NOT ('cnh' = ANY(tipos_completos)) OR (
    NULLIF(btrim(dados_extraidos->>'nome'),'') IS NOT NULL
    AND dados_extraidos->>'cpf' ~ '^[0-9]{11}$'
    AND dados_extraidos->>'rg' ~ '^[A-Za-z0-9./-]{3,30}$'
    AND dados_extraidos->>'cnh' ~ '^[0-9]{5,20}$'
  ));
