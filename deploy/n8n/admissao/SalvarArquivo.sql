INSERT INTO admissao_arquivo(solicitacaoid, mensagem_id, mimetype, imagem,
  dados_extraidos, tipos_completos)
SELECT sol.id, $2::text, $3::text, decode($4::text,'base64'), $5::jsonb,
  $6::text[]
FROM admissao_solicitacao sol JOIN uraprocesso pro ON pro.id = sol.processoid
WHERE sol.id = $1::bigint AND pro.status IN ('aberto','aguardando_conferencia')
  AND $7::boolean = true
  AND cardinality($6::text[]) > 0 AND $6::text[] <@ ARRAY['cpf','rg','cnh','comprovante_residencia','ctps_digital']::text[]
  AND (($3::text = 'application/pdf' AND $6::text[] = ARRAY['ctps_digital']::text[])
    OR ($3::text IN ('image/jpeg','image/png','image/webp') AND NOT ('ctps_digital' = ANY($6::text[]))))
  AND (NOT ('cnh' = ANY($6::text[])) OR (
    NULLIF(btrim($5::jsonb->>'nome'),'') IS NOT NULL
    AND $5::jsonb->>'cpf' ~ '^[0-9]{11}$'
    AND $5::jsonb->>'rg' ~ '^[A-Za-z0-9./-]{3,30}$'
    AND $5::jsonb->>'cnh' ~ '^[0-9]{5,20}$'
  ))
ON CONFLICT(solicitacaoid, mensagem_id) DO UPDATE SET
  imagem = EXCLUDED.imagem,mimetype = EXCLUDED.mimetype,dados_extraidos = EXCLUDED.dados_extraidos,
  tipos_completos = EXCLUDED.tipos_completos
RETURNING id::text AS arquivo_id, solicitacaoid::text AS solicitacao_id;
