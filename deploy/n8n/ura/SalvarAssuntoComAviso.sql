WITH anterior AS MATERIALIZED (
  SELECT id, tipo FROM uraprocesso
  WHERE id = $1::bigint AND status IN ('aberto', 'aguardando_conferencia')
  FOR UPDATE
)
UPDATE uraprocesso AS processo
SET tipo = CASE WHEN anterior.tipo = 'triagem' THEN $2::text ELSE anterior.tipo END,
    etapa = CASE WHEN anterior.tipo <> 'triagem' THEN processo.etapa
      WHEN $2::text = 'atestados' THEN 'aguardando_atestado'
      WHEN $2::text = 'documentos' THEN 'aguardando_documentos'
      ELSE 'identificando_intencao' END,
    atualizado_em = CURRENT_TIMESTAMP
FROM anterior
WHERE processo.id = anterior.id
RETURNING processo.id::text AS id, processo.tipo, processo.etapa, processo.status,
  (anterior.tipo = 'triagem' AND processo.tipo IN ('atestados', 'documentos')) AS avisar_cancelamento,
  CASE WHEN processo.tipo = 'triagem' THEN $3::text ELSE NULL END AS resposta_triagem;
