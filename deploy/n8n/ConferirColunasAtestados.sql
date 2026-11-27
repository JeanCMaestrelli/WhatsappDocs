-- Somente leitura. Executar no banco whatsappdocs da VPS antes de publicar o fluxo.
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'atestadosmedicos'
ORDER BY ordinal_position;
