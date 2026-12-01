WITH processo AS MATERIALIZED (
  SELECT pro.id,pes.cpf,pes.nome,pro.celular FROM uraprocesso pro JOIN pessoa pes ON pes.id = pro.pessoaid
  WHERE pro.id = $1::bigint AND pro.pessoaid = $2::integer AND pro.instancia = $3::text
    AND pro.tipo = 'documentos' AND pro.status IN ('aberto','aguardando_conferencia')
  FOR UPDATE OF pro
), solicitacao AS (
  INSERT INTO admissao_solicitacao(processoid,celular) SELECT id,celular FROM processo
  -- O telefone corrigido na conferência não é substituído pelo remetente.
  ON CONFLICT(processoid) DO UPDATE SET celular = COALESCE(admissao_solicitacao.celular,EXCLUDED.celular)
  WHERE admissao_solicitacao.status IN ('aguardando_documentos','aguardando_conferencia')
    AND admissao_solicitacao.confirmado_usuario_em IS NULL AND admissao_solicitacao.conferido_em IS NULL
    AND NOT admissao_solicitacao.integrado
  RETURNING id,processoid,sexo
), documentos AS (
  SELECT DISTINCT ON(tipo) tipo,arq.dados_extraidos
  FROM solicitacao sol JOIN admissao_arquivo arq ON arq.solicitacaoid = sol.id
    CROSS JOIN LATERAL unnest(arq.tipos_completos) tipo
  WHERE tipo IN ('cpf','rg','cnh','comprovante_residencia','ctps_digital','titulo_eleitor','reservista') ORDER BY tipo,arq.id DESC
), resumo AS (
  SELECT COALESCE(jsonb_object_agg(tipo,dados_extraidos),'{}'::jsonb) AS dados FROM documentos
), pendencias AS (
  SELECT dados,admissao_documentos_faltantes(ARRAY(SELECT jsonb_object_keys(dados)),sol.sexo) AS faltantes
  FROM resumo CROSS JOIN solicitacao sol
)
SELECT sol.id::text AS solicitacao_id,
  CASE WHEN cardinality(pendencias.faltantes) = 0 THEN 'aguardando_conferencia' ELSE 'aguardando_documentos' END AS status,
  pendencias.dados AS dados_extraidos,processo.cpf AS cpf_cadastro,processo.nome AS nome_cadastro,pendencias.faltantes,
  EXISTS(SELECT 1 FROM admissao_arquivo arq WHERE arq.solicitacaoid = sol.id
    AND arq.mensagem_id = $4::text) AS repetido
FROM solicitacao sol JOIN processo ON processo.id = sol.processoid CROSS JOIN pendencias;
