-- Ordem comum com a API: processo primeiro, depois a solicitação.
-- A confirmação/cancelamento que ganhar o bloqueio impede esta gravação.
WITH bloqueio AS MATERIALIZED (
  SELECT pro.id FROM uraprocesso pro JOIN admissao_solicitacao sol ON sol.processoid=pro.id
  WHERE sol.id=$1::bigint AND pro.status IN ('aberto','aguardando_conferencia') FOR UPDATE OF pro
), solicitacao AS MATERIALIZED (
  SELECT sol.* FROM admissao_solicitacao sol JOIN bloqueio ON bloqueio.id=sol.processoid
  WHERE sol.id=$1::bigint AND sol.status IN ('aguardando_documentos','aguardando_conferencia')
    AND sol.confirmado_usuario_em IS NULL AND sol.conferido_em IS NULL AND NOT sol.integrado
  FOR UPDATE OF sol
), documentos_anteriores AS MATERIALIZED (
  SELECT arq.id,arq.dados_extraidos,arq.tipos_completos
  FROM admissao_arquivo arq JOIN solicitacao sol ON sol.id=arq.solicitacaoid
), arquivo AS (
INSERT INTO admissao_arquivo(solicitacaoid, mensagem_id, mimetype, imagem,
  dados_extraidos, tipos_completos)
SELECT sol.id, $2::text, $3::text, decode($4::text,'base64'), $5::jsonb,
  $6::text[]
FROM solicitacao sol
WHERE $7::boolean = true
  AND cardinality($6::text[]) > 0 AND $6::text[] <@ ARRAY['cpf','rg','cnh','comprovante_residencia','ctps_digital','titulo_eleitor','reservista']::text[]
  AND (($3::text = 'application/pdf' AND $6::text[] IN (ARRAY['ctps_digital']::text[],ARRAY['titulo_eleitor']::text[]))
    OR ($3::text IN ('image/jpeg','image/png','image/webp') AND NOT ('ctps_digital' = ANY($6::text[]))))
  AND (NOT ('cnh' = ANY($6::text[])) OR (
    NULLIF(btrim($5::jsonb->>'nome'),'') IS NOT NULL
    AND $5::jsonb->>'cpf' ~ '^[0-9]{11}$'
    AND $5::jsonb->>'rg' ~ '^[A-Za-z0-9./-]{3,30}$'
    AND $5::jsonb->>'cnh' ~ '^[0-9]{5,20}$'
  ))
ON CONFLICT(solicitacaoid, mensagem_id) DO UPDATE SET
  imagem = EXCLUDED.imagem,mimetype = EXCLUDED.mimetype,dados_extraidos = EXCLUDED.dados_extraidos,
  tipos_completos = EXCLUDED.tipos_completos
RETURNING id,solicitacaoid,dados_extraidos,tipos_completos
), versoes AS (
  -- Compara o OCR consolidado antes/depois do arquivo, inclusive em reprocessamentos.
  SELECT 'anterior'::text AS versao,arq.id,tipo,arq.dados_extraidos
  FROM documentos_anteriores arq CROSS JOIN LATERAL unnest(arq.tipos_completos) tipo
  UNION ALL
  SELECT 'atual',arq.id,tipo,arq.dados_extraidos
  FROM documentos_anteriores arq CROSS JOIN arquivo
    CROSS JOIN LATERAL unnest(arq.tipos_completos) tipo WHERE arq.id<>arquivo.id
  UNION ALL
  SELECT 'atual',arquivo.id,tipo,arquivo.dados_extraidos
  FROM arquivo CROSS JOIN LATERAL unnest(arquivo.tipos_completos) tipo
), ultimos AS (
  SELECT DISTINCT ON (versao,tipo) versao,tipo,dados_extraidos FROM versoes
  WHERE tipo IN ('cpf','rg','cnh','comprovante_residencia','ctps_digital','titulo_eleitor','reservista')
  ORDER BY versao,tipo,id DESC
), resumos AS (
  SELECT versao,COALESCE(jsonb_object_agg(tipo,dados_extraidos) FILTER (WHERE tipo IS NOT NULL),'{}'::jsonb) AS dados
  FROM (VALUES ('anterior'::text),('atual'::text)) AS v(versao)
  LEFT JOIN ultimos USING(versao) GROUP BY versao
), projecoes AS (
  -- Uma única projeção mantém as mesmas prioridades em ambas as versões.
  SELECT versao,jsonb_build_object(
    'nome',COALESCE(dados#>>'{cnh,nome}',dados#>>'{rg,nome}',dados#>>'{cpf,nome}',dados#>>'{ctps_digital,nome}'),
    'cpf',COALESCE(dados#>>'{cnh,cpf}',dados#>>'{cpf,cpf}',dados#>>'{rg,cpf}',dados#>>'{ctps_digital,cpf}'),
    'rg',regexp_replace(COALESCE(dados#>>'{cnh,rg}',dados#>>'{rg,rg}'),'[[:space:]]','','g'),
    'cnh',dados#>>'{cnh,cnh}',
    'titulo_eleitor',dados#>>'{titulo_eleitor,titulo_eleitor}',
    'reservista_numero',dados#>>'{reservista,reservista_numero}',
    'reservista_serie',dados#>>'{reservista,reservista_serie}',
    'data_nascimento',COALESCE(dados#>>'{ctps_digital,data_nascimento}',dados#>>'{cnh,data_nascimento}',dados#>>'{rg,data_nascimento}',dados#>>'{cpf,data_nascimento}'),
    'sexo',COALESCE(dados#>>'{ctps_digital,sexo}',dados#>>'{cnh,sexo}',dados#>>'{rg,sexo}',dados#>>'{cpf,sexo}'),
    'nacionalidade',COALESCE(dados#>>'{ctps_digital,nacionalidade}',dados#>>'{cnh,nacionalidade}',dados#>>'{rg,nacionalidade}',dados#>>'{cpf,nacionalidade}'),
    'nome_mae',COALESCE(dados#>>'{ctps_digital,nome_mae}',dados#>>'{cnh,nome_mae}',dados#>>'{rg,nome_mae}',dados#>>'{cpf,nome_mae}'),
    'nome_pai',COALESCE(dados#>>'{ctps_digital,nome_pai}',dados#>>'{cnh,nome_pai}',dados#>>'{rg,nome_pai}',dados#>>'{cpf,nome_pai}'),
    'estado_civil',COALESCE(dados#>>'{ctps_digital,estado_civil}',dados#>>'{cnh,estado_civil}',dados#>>'{rg,estado_civil}',dados#>>'{cpf,estado_civil}'),
    'grau_instrucao',COALESCE(dados#>>'{ctps_digital,grau_instrucao}',dados#>>'{cnh,grau_instrucao}',dados#>>'{rg,grau_instrucao}',dados#>>'{cpf,grau_instrucao}'),
    'raca',COALESCE(dados#>>'{ctps_digital,raca}',dados#>>'{cnh,raca}',dados#>>'{rg,raca}',dados#>>'{cpf,raca}'),
    'cidade_nascimento',COALESCE(dados#>>'{ctps_digital,cidade_nascimento}',dados#>>'{cnh,cidade_nascimento}',dados#>>'{rg,cidade_nascimento}',dados#>>'{cpf,cidade_nascimento}'),
    'uf_nascimento',COALESCE(dados#>>'{ctps_digital,uf_nascimento}',dados#>>'{cnh,uf_nascimento}',dados#>>'{rg,uf_nascimento}',dados#>>'{cpf,uf_nascimento}'),
    'titular_comprovante',dados#>>'{comprovante_residencia,titular_comprovante}',
    'logradouro',dados#>>'{comprovante_residencia,endereco,logradouro}',
    'numero',dados#>>'{comprovante_residencia,endereco,numero}',
    'complemento',dados#>>'{comprovante_residencia,endereco,complemento}',
    'bairro',dados#>>'{comprovante_residencia,endereco,bairro}',
    'cidade',dados#>>'{comprovante_residencia,endereco,cidade}',
    'uf',dados#>>'{comprovante_residencia,endereco,uf}',
    'cep',dados#>>'{comprovante_residencia,endereco,cep}'
  ) AS dados FROM resumos
), atualizar AS (
  -- Só troca campos que ainda correspondem ao OCR anterior. Uma correção humana
  -- diferente, inclusive limpar um valor para NULL, é preservada. Um novo OCR
  -- pode corrigir valores antigos e remover opcionais que não constam no reenvio.
  UPDATE admissao_solicitacao sol SET
    nome=CASE WHEN sol.nome IS NOT DISTINCT FROM (antiga.dados->>'nome') THEN nova.dados->>'nome' ELSE sol.nome END,
    cpf=CASE WHEN sol.cpf IS NOT DISTINCT FROM (antiga.dados->>'cpf') THEN nova.dados->>'cpf' ELSE sol.cpf END,
    rg=CASE WHEN sol.rg IS NOT DISTINCT FROM (antiga.dados->>'rg') THEN nova.dados->>'rg' ELSE sol.rg END,
    cnh=CASE WHEN sol.cnh IS NOT DISTINCT FROM (antiga.dados->>'cnh') THEN nova.dados->>'cnh' ELSE sol.cnh END,
    titulo_eleitor=CASE WHEN sol.titulo_eleitor IS NOT DISTINCT FROM (antiga.dados->>'titulo_eleitor') THEN nova.dados->>'titulo_eleitor' ELSE sol.titulo_eleitor END,
    reservista_numero=CASE WHEN sol.reservista_numero IS NOT DISTINCT FROM (antiga.dados->>'reservista_numero') THEN nova.dados->>'reservista_numero' ELSE sol.reservista_numero END,
    reservista_serie=CASE WHEN sol.reservista_serie IS NOT DISTINCT FROM (antiga.dados->>'reservista_serie') THEN nova.dados->>'reservista_serie' ELSE sol.reservista_serie END,
    data_nascimento=CASE WHEN sol.data_nascimento::text IS NOT DISTINCT FROM (antiga.dados->>'data_nascimento') THEN (nova.dados->>'data_nascimento')::date ELSE sol.data_nascimento END,
    sexo=CASE WHEN sol.sexo IS NOT DISTINCT FROM (antiga.dados->>'sexo') THEN nova.dados->>'sexo' ELSE sol.sexo END,
    nacionalidade=CASE WHEN sol.nacionalidade IS NOT DISTINCT FROM (antiga.dados->>'nacionalidade') THEN nova.dados->>'nacionalidade' ELSE sol.nacionalidade END,
    nome_mae=CASE WHEN sol.nome_mae IS NOT DISTINCT FROM (antiga.dados->>'nome_mae') THEN nova.dados->>'nome_mae' ELSE sol.nome_mae END,
    nome_pai=CASE WHEN sol.nome_pai IS NOT DISTINCT FROM (antiga.dados->>'nome_pai') THEN nova.dados->>'nome_pai' ELSE sol.nome_pai END,
    estado_civil=CASE WHEN sol.estado_civil IS NOT DISTINCT FROM (antiga.dados->>'estado_civil') THEN nova.dados->>'estado_civil' ELSE sol.estado_civil END,
    grau_instrucao=CASE WHEN sol.grau_instrucao IS NOT DISTINCT FROM (antiga.dados->>'grau_instrucao') THEN nova.dados->>'grau_instrucao' ELSE sol.grau_instrucao END,
    raca=CASE WHEN sol.raca IS NOT DISTINCT FROM (antiga.dados->>'raca') THEN nova.dados->>'raca' ELSE sol.raca END,
    cidade_nascimento=CASE WHEN sol.cidade_nascimento IS NOT DISTINCT FROM (antiga.dados->>'cidade_nascimento') THEN nova.dados->>'cidade_nascimento' ELSE sol.cidade_nascimento END,
    uf_nascimento=CASE WHEN sol.uf_nascimento IS NOT DISTINCT FROM (antiga.dados->>'uf_nascimento') THEN nova.dados->>'uf_nascimento' ELSE sol.uf_nascimento END,
    titular_comprovante=CASE WHEN sol.titular_comprovante IS NOT DISTINCT FROM (antiga.dados->>'titular_comprovante') THEN nova.dados->>'titular_comprovante' ELSE sol.titular_comprovante END,
    logradouro=CASE WHEN sol.logradouro IS NOT DISTINCT FROM (antiga.dados->>'logradouro') THEN nova.dados->>'logradouro' ELSE sol.logradouro END,
    numero=CASE WHEN sol.numero IS NOT DISTINCT FROM (antiga.dados->>'numero') THEN nova.dados->>'numero' ELSE sol.numero END,
    complemento=CASE WHEN sol.complemento IS NOT DISTINCT FROM (antiga.dados->>'complemento') THEN nova.dados->>'complemento' ELSE sol.complemento END,
    bairro=CASE WHEN sol.bairro IS NOT DISTINCT FROM (antiga.dados->>'bairro') THEN nova.dados->>'bairro' ELSE sol.bairro END,
    cidade=CASE WHEN sol.cidade IS NOT DISTINCT FROM (antiga.dados->>'cidade') THEN nova.dados->>'cidade' ELSE sol.cidade END,
    uf=CASE WHEN sol.uf IS NOT DISTINCT FROM (antiga.dados->>'uf') THEN nova.dados->>'uf' ELSE sol.uf END,
    cep=CASE WHEN sol.cep IS NOT DISTINCT FROM (antiga.dados->>'cep') THEN nova.dados->>'cep' ELSE sol.cep END,
    link_token_hash=NULL,link_expira_em=NULL,atualizado_em=CURRENT_TIMESTAMP
  FROM arquivo,projecoes antiga,projecoes nova
  WHERE sol.id=arquivo.solicitacaoid AND antiga.versao='anterior' AND nova.versao='atual'
  RETURNING sol.id
)
SELECT arquivo.id::text AS arquivo_id,arquivo.solicitacaoid::text AS solicitacao_id
FROM arquivo JOIN atualizar ON atualizar.id=arquivo.solicitacaoid;
