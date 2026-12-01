-- A consolidação de campos/OCR ocorre atomicamente em SalvarArquivo.
-- Este passo só recalcula o andamento e não repõe valores apagados na conferência.
WITH bloqueio AS MATERIALIZED (
  SELECT pro.id FROM uraprocesso pro JOIN admissao_solicitacao sol ON sol.processoid=pro.id
  WHERE sol.id=$1::bigint AND pro.status IN ('aberto','aguardando_conferencia') FOR UPDATE OF pro
), solicitacao AS MATERIALIZED (
  SELECT sol.id,sol.processoid,sol.sexo
  FROM admissao_solicitacao sol JOIN bloqueio ON bloqueio.id=sol.processoid
  WHERE sol.id=$1::bigint AND sol.status IN ('aguardando_documentos','aguardando_conferencia')
    AND sol.confirmado_usuario_em IS NULL AND sol.conferido_em IS NULL AND NOT sol.integrado
  FOR UPDATE OF sol
), pendencias AS (
  SELECT sol.id,admissao_documentos_faltantes(ARRAY(SELECT DISTINCT unnest(arq.tipos_completos)
    FROM admissao_arquivo arq WHERE arq.solicitacaoid=sol.id),sol.sexo) AS faltantes
  FROM solicitacao sol
), atualizar AS (
  UPDATE admissao_solicitacao sol SET
    status=CASE WHEN cardinality(pendencias.faltantes)=0 THEN 'aguardando_conferencia' ELSE 'aguardando_documentos' END,
    link_token_hash=CASE WHEN cardinality(pendencias.faltantes)>0 THEN NULL ELSE sol.link_token_hash END,
    link_expira_em=CASE WHEN cardinality(pendencias.faltantes)>0 THEN NULL ELSE sol.link_expira_em END,
    atualizado_em=CURRENT_TIMESTAMP
  FROM pendencias WHERE sol.id=pendencias.id
    AND sol.status IN ('aguardando_documentos','aguardando_conferencia')
    AND sol.confirmado_usuario_em IS NULL AND sol.conferido_em IS NULL AND NOT sol.integrado
  RETURNING sol.processoid,sol.status,pendencias.faltantes
), processo AS (
  UPDATE uraprocesso pro SET
    status=CASE WHEN atualizar.status='aguardando_conferencia' THEN 'aguardando_conferencia' ELSE 'aberto' END,
    etapa=atualizar.status,atualizado_em=CURRENT_TIMESTAMP
  FROM atualizar WHERE pro.id=atualizar.processoid AND pro.status IN ('aberto','aguardando_conferencia')
  RETURNING pro.id
)
SELECT atualizar.status,atualizar.faltantes FROM atualizar JOIN processo ON processo.id=atualizar.processoid;
