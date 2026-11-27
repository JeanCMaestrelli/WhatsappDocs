BEGIN;
ALTER TABLE admissao_solicitacao
  ADD COLUMN IF NOT EXISTS link_token_hash varchar(64),
  ADD COLUMN IF NOT EXISTS link_expira_em timestamptz,
  ADD COLUMN IF NOT EXISTS confirmado_usuario_em timestamptz;
CREATE UNIQUE INDEX IF NOT EXISTS ix_admissao_link_token_hash
  ON admissao_solicitacao(link_token_hash) WHERE link_token_hash IS NOT NULL;
COMMIT;
