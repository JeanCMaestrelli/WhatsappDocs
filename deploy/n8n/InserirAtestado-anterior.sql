BEGIN;

WITH novo_atestado AS (
  INSERT INTO atestadosmedicos 
    (paciente, profissional, num_cons_regional, cons_reg_uf, local, data_emissao, cid, afastamento_inicio, afastamento_duracao_dias, criado_em, celular, status)
  VALUES 
    (
      '{{ $json.jsonExtraido.paciente }}',
      '{{ $json.jsonExtraido.profissional.nome }}',
      '{{ $json.jsonExtraido.profissional.cr }}',
      '{{ $json.jsonExtraido.profissional.uf }}',
      '{{ $json.jsonExtraido.hospital }}',
      '{{ $json.jsonExtraido.data_emissao }}',
      '{{ $json.jsonExtraido.cid }}',
      '{{ $json.jsonExtraido.afastamento.inicio }}',
      {{ $json.jsonExtraido.afastamento.duracao_dias }},
      '{{ new Date(new Date().setHours(new Date().getHours() - 3)).toISOString() }}',
      '{{ $('Imagem').item.json.celular }}',
      {{ $json.jsonExtraido.status }}
    )
  RETURNING id
)
INSERT INTO atestadosimagens (atestadosmedicosid, tipo, dataupload, arquivo, mimetype)
VALUES (
  (SELECT id FROM novo_atestado),
  '{{ $('Imagem').item.json.mimetype }}',
  '{{ new Date(new Date().setHours(new Date().getHours() - 3)).toISOString() }}',
  decode('{{ $('Imagem').item.json.imagem }}','base64'),
  '{{ $('Imagem').item.json.mimetype }}'
)
RETURNING atestadosmedicosid as atestadoid, true as success,'{{ $('Imagem').item.json.celular }}' as celular;  -- aqui você retorna o id do atestado inserido

COMMIT;
