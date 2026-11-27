WITH novo_atestado AS (
  INSERT INTO atestadosmedicos (
    paciente, profissional, num_cons_regional, cons_reg_uf, local,
    data_emissao, cid, afastamento_inicio, afastamento_duracao_dias,
    criado_em, celular, status
  )
  VALUES (
    $1::text, $2::text, $3::text, $4::text, $5::text,
    $6::date, $7::text, $8::date, $9::integer,
    CURRENT_TIMESTAMP AT TIME ZONE 'America/Sao_Paulo',
    $10::text, $11::integer
  )
  RETURNING id
)
INSERT INTO atestadosimagens (
  atestadosmedicosid, tipo, dataupload, arquivo, mimetype
)
SELECT
  id,
  $12::text,
  CURRENT_TIMESTAMP AT TIME ZONE 'America/Sao_Paulo',
  decode($13::text, 'base64'),
  $12::text
FROM novo_atestado
RETURNING atestadosmedicosid AS atestadoid, true AS success, $10::text AS celular;
