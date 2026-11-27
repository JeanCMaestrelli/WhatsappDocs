WITH bloqueio AS MATERIALIZED (
  SELECT pro.id FROM uraprocesso pro JOIN admissao_solicitacao sol ON sol.processoid = pro.id
  WHERE sol.id = $1::bigint AND pro.status IN ('aberto','aguardando_conferencia') FOR UPDATE OF pro
), documentos AS (
  SELECT DISTINCT ON (tipo) tipo, arq.dados_extraidos
  FROM admissao_arquivo arq CROSS JOIN LATERAL unnest(arq.tipos_completos) tipo
  WHERE arq.solicitacaoid = $1::bigint
    AND tipo IN ('cpf','rg','cnh','comprovante_residencia','ctps_digital') ORDER BY tipo,arq.id DESC
), resumo AS (
  SELECT COALESCE(jsonb_object_agg(tipo,dados_extraidos), '{}'::jsonb) AS dados FROM documentos
), pendencias AS (
  SELECT dados, array_remove(ARRAY[
    CASE WHEN dados ? 'cnh' OR dados ?& ARRAY['rg','cpf'] THEN NULL
      WHEN dados ? 'cpf' THEN 'rg_ou_cnh' WHEN dados ? 'rg' THEN 'cpf_ou_cnh' ELSE 'identificacao' END,
    CASE WHEN dados ? 'comprovante_residencia' THEN NULL ELSE 'comprovante_residencia' END,
    CASE WHEN dados ? 'ctps_digital' THEN NULL ELSE 'ctps_digital' END
  ]::text[],NULL) AS faltantes FROM resumo
), atualizar AS (
  UPDATE admissao_solicitacao sol SET
    nome = COALESCE(pendencias.dados#>>'{cnh,nome}',pendencias.dados#>>'{rg,nome}',pendencias.dados#>>'{cpf,nome}',pendencias.dados#>>'{ctps_digital,nome}'),
    cpf = COALESCE(pendencias.dados#>>'{cnh,cpf}',pendencias.dados#>>'{cpf,cpf}',pendencias.dados#>>'{rg,cpf}',pendencias.dados#>>'{ctps_digital,cpf}'),
    rg = regexp_replace(COALESCE(pendencias.dados#>>'{cnh,rg}',pendencias.dados#>>'{rg,rg}'),'[[:space:]]','','g'),
    cnh = pendencias.dados#>>'{cnh,cnh}',
    data_nascimento = COALESCE(sol.data_nascimento,(COALESCE(pendencias.dados#>>'{ctps_digital,data_nascimento}',pendencias.dados#>>'{cnh,data_nascimento}',pendencias.dados#>>'{rg,data_nascimento}',pendencias.dados#>>'{cpf,data_nascimento}'))::date),
    sexo = COALESCE(sol.sexo,COALESCE(pendencias.dados#>>'{ctps_digital,sexo}',pendencias.dados#>>'{cnh,sexo}',pendencias.dados#>>'{rg,sexo}',pendencias.dados#>>'{cpf,sexo}')),
    nacionalidade = COALESCE(sol.nacionalidade,COALESCE(pendencias.dados#>>'{ctps_digital,nacionalidade}',pendencias.dados#>>'{cnh,nacionalidade}',pendencias.dados#>>'{rg,nacionalidade}',pendencias.dados#>>'{cpf,nacionalidade}')),
    nome_mae = COALESCE(sol.nome_mae,COALESCE(pendencias.dados#>>'{ctps_digital,nome_mae}',pendencias.dados#>>'{cnh,nome_mae}',pendencias.dados#>>'{rg,nome_mae}',pendencias.dados#>>'{cpf,nome_mae}')),
    nome_pai = COALESCE(sol.nome_pai,COALESCE(pendencias.dados#>>'{ctps_digital,nome_pai}',pendencias.dados#>>'{cnh,nome_pai}',pendencias.dados#>>'{rg,nome_pai}',pendencias.dados#>>'{cpf,nome_pai}')),
    estado_civil = COALESCE(sol.estado_civil,COALESCE(pendencias.dados#>>'{ctps_digital,estado_civil}',pendencias.dados#>>'{cnh,estado_civil}',pendencias.dados#>>'{rg,estado_civil}',pendencias.dados#>>'{cpf,estado_civil}')),
    grau_instrucao = COALESCE(sol.grau_instrucao,COALESCE(pendencias.dados#>>'{ctps_digital,grau_instrucao}',pendencias.dados#>>'{cnh,grau_instrucao}',pendencias.dados#>>'{rg,grau_instrucao}',pendencias.dados#>>'{cpf,grau_instrucao}')),
    raca = COALESCE(sol.raca,COALESCE(pendencias.dados#>>'{ctps_digital,raca}',pendencias.dados#>>'{cnh,raca}',pendencias.dados#>>'{rg,raca}',pendencias.dados#>>'{cpf,raca}')),
    cidade_nascimento = COALESCE(sol.cidade_nascimento,COALESCE(pendencias.dados#>>'{ctps_digital,cidade_nascimento}',pendencias.dados#>>'{cnh,cidade_nascimento}',pendencias.dados#>>'{rg,cidade_nascimento}',pendencias.dados#>>'{cpf,cidade_nascimento}')),
    uf_nascimento = COALESCE(sol.uf_nascimento,COALESCE(pendencias.dados#>>'{ctps_digital,uf_nascimento}',pendencias.dados#>>'{cnh,uf_nascimento}',pendencias.dados#>>'{rg,uf_nascimento}',pendencias.dados#>>'{cpf,uf_nascimento}')),
    titular_comprovante = pendencias.dados#>>'{comprovante_residencia,titular_comprovante}',
    logradouro = pendencias.dados#>>'{comprovante_residencia,endereco,logradouro}',
    numero = pendencias.dados#>>'{comprovante_residencia,endereco,numero}',
    complemento = pendencias.dados#>>'{comprovante_residencia,endereco,complemento}',
    bairro = pendencias.dados#>>'{comprovante_residencia,endereco,bairro}',
    cidade = pendencias.dados#>>'{comprovante_residencia,endereco,cidade}',
    uf = pendencias.dados#>>'{comprovante_residencia,endereco,uf}',
    cep = pendencias.dados#>>'{comprovante_residencia,endereco,cep}',
    status = CASE WHEN cardinality(pendencias.faltantes) = 0 THEN 'aguardando_conferencia' ELSE 'aguardando_documentos' END,
    atualizado_em = CURRENT_TIMESTAMP
  FROM pendencias,bloqueio WHERE sol.id = $1::bigint AND sol.processoid = bloqueio.id
  RETURNING sol.processoid,sol.status,pendencias.faltantes
), processo AS (
  UPDATE uraprocesso pro SET
    status = CASE WHEN atualizar.status = 'aguardando_conferencia' THEN 'aguardando_conferencia' ELSE 'aberto' END,
    etapa = atualizar.status, atualizado_em = CURRENT_TIMESTAMP
  FROM atualizar WHERE pro.id = atualizar.processoid RETURNING pro.id
)
SELECT atualizar.status,atualizar.faltantes FROM atualizar JOIN processo ON processo.id = atualizar.processoid;
