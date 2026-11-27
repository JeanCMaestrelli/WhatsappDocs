BEGIN;
ALTER TABLE admissao_solicitacao ADD COLUMN IF NOT EXISTS conferido_em timestamptz;
ALTER TABLE admissao_solicitacao DROP CONSTRAINT IF EXISTS admissao_solicitacao_status_check;
ALTER TABLE admissao_solicitacao ADD CONSTRAINT admissao_solicitacao_status_check
  CHECK (status IN ('aguardando_documentos','aguardando_conferencia','conferido'));
COMMIT;
