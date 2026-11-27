WITH processo AS (
  SELECT pro.id,pes.cpf,pro.celular FROM uraprocesso pro JOIN pessoa pes ON pes.id = pro.pessoaid
  WHERE pro.id = $1::bigint AND pro.pessoaid = $2::integer AND pro.instancia = $3::text
    AND pro.tipo = 'documentos' AND pro.status IN ('aberto','aguardando_conferencia')
), solicitacao AS (
  INSERT INTO admissao_solicitacao(processoid,celular) SELECT id,celular FROM processo
  ON CONFLICT(processoid) DO UPDATE SET celular = EXCLUDED.celular
  RETURNING id,processoid
), documentos AS (
  SELECT DISTINCT ON(tipo) tipo,arq.dados_extraidos
  FROM solicitacao sol JOIN admissao_arquivo arq ON arq.solicitacaoid = sol.id
    CROSS JOIN LATERAL unnest(arq.tipos_completos) tipo
  WHERE tipo IN ('cpf','rg','cnh','comprovante_residencia','ctps_digital') ORDER BY tipo,arq.id DESC
), resumo AS (
  SELECT COALESCE(jsonb_object_agg(tipo,dados_extraidos),'{}'::jsonb) AS dados FROM documentos
), pendencias AS (
  SELECT dados,array_remove(ARRAY[
    CASE WHEN dados ? 'cnh' OR dados ?& ARRAY['rg','cpf'] THEN NULL
      WHEN dados ? 'cpf' THEN 'rg_ou_cnh' WHEN dados ? 'rg' THEN 'cpf_ou_cnh' ELSE 'identificacao' END,
    CASE WHEN dados ? 'comprovante_residencia' THEN NULL ELSE 'comprovante_residencia' END,
    CASE WHEN dados ? 'ctps_digital' THEN NULL ELSE 'ctps_digital' END
  ]::text[],NULL) AS faltantes FROM resumo
)
SELECT sol.id::text AS solicitacao_id,
  CASE WHEN cardinality(pendencias.faltantes) = 0 THEN 'aguardando_conferencia' ELSE 'aguardando_documentos' END AS status,
  pendencias.dados AS dados_extraidos,processo.cpf AS cpf_cadastro,pendencias.faltantes,
  EXISTS(SELECT 1 FROM admissao_arquivo arq WHERE arq.solicitacaoid = sol.id
    AND arq.mensagem_id = $4::text) AS repetido
FROM solicitacao sol JOIN processo ON processo.id = sol.processoid CROSS JOIN pendencias;
