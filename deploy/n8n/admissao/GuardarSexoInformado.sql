WITH bloqueio AS MATERIALIZED (
  SELECT pro.id FROM uraprocesso pro JOIN admissao_solicitacao sol ON sol.processoid=pro.id
  WHERE sol.id=$1::bigint AND pro.status IN ('aberto','aguardando_conferencia') FOR UPDATE OF pro
), atualizado AS (
  UPDATE admissao_solicitacao sol SET sexo=$2::text,atualizado_em=CURRENT_TIMESTAMP
  FROM uraprocesso pro,bloqueio WHERE sol.id=$1::bigint AND pro.id=sol.processoid AND bloqueio.id=pro.id
    AND pro.status IN ('aberto','aguardando_conferencia') AND sol.confirmado_usuario_em IS NULL
    AND NOT sol.integrado AND sol.status<>'conferido'
    AND $2::text IN ('MASCULINO','FEMININO')
    AND admissao_documentos_faltantes(ARRAY(SELECT DISTINCT unnest(arq.tipos_completos)
      FROM admissao_arquivo arq WHERE arq.solicitacaoid=sol.id),sol.sexo)=ARRAY['sexo_reservista']::text[]
  RETURNING sol.id
)
SELECT id::text AS solicitacao_id FROM atualizado;
