-- Celular de contato do processo, com DDI; não extraído da imagem.
BEGIN;
ALTER TABLE admissao_solicitacao ADD COLUMN IF NOT EXISTS celular varchar(20);
UPDATE admissao_solicitacao sol SET celular=pro.celular
FROM uraprocesso pro WHERE pro.id=sol.processoid AND sol.celular IS DISTINCT FROM pro.celular;
COMMIT;
