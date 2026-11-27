-- Mesmo padrão de integração de atestadosmedicos.
BEGIN;
ALTER TABLE admissao_solicitacao
  ADD COLUMN IF NOT EXISTS integrado boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS data_integrado timestamp without time zone;
COMMIT;
