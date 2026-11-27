# Aplicacao na VPS — backend 1.0.1

Este roteiro nao foi executado automaticamente na VPS. Manter o n8n no rascunho
ate concluir o deploy do backend e da migration.

## Backup antes da alteracao

No PuTTY, na VPS:

```bash
cd /opt/whatsappdocs
umask 077
mkdir -p deploy/backups
backup="deploy/backups/antes-backend-1.0.1-$(date -u +%Y%m%dT%H%M%SZ).dump"
if docker exec whatsappdocs-vps-postgres-app-1 pg_dump -U whatsappdocs -d whatsappdocs -Fc > "$backup"; then
  docker exec -i whatsappdocs-vps-postgres-app-1 pg_restore --list < "$backup" > /dev/null && ls -lh "$backup"
else
  echo 'Backup falhou. Nao prosseguir com o deploy.'
fi
```

Conferir ausencia de erros e guardar o arquivo. A leitura do catalogo do arquivo
nao substitui uma restauracao completa de validacao. O dump contem dados pessoais.

## Trocar a imagem e aplicar a migration

Somente depois de confirmar o backup, no mesmo diretorio:

```bash
dc=(docker compose
  --env-file deploy/.env.whatsappdocs-vps
  --env-file deploy/.env.registry
  -p whatsappdocs-vps
  -f compose.test.yml -f compose.vps.yml -f compose.vpn.yml
  -f compose.public.yml -f compose.registry.yml)

# Baixar a imagem nova sem trocar os containers ou alterar a configuracao salva.
BACKEND_VERSION=1.0.1 "${dc[@]}" pull backend migrate
```

Se o pull concluir sem erros, preservar a configuracao e alterar a versao:

```bash
mkdir -p deploy/private/releases
cp deploy/.env.registry "deploy/private/releases/registry-antes-backend-1.0.1-$(date -u +%Y%m%dT%H%M%SZ).env"
sed -i 's/^BACKEND_VERSION=.*/BACKEND_VERSION=1.0.1/' deploy/.env.registry

# O leitor novo aceita o esquema antigo e os novos valores NULL.
"${dc[@]}" up -d --no-build --no-deps backend
```

Confirmar que o backend esta em execucao antes da migration:

```bash
"${dc[@]}" ps backend
"${dc[@]}" logs --tail 30 backend
"${dc[@]}" run --rm --no-deps migrate
```

Somente se a migration concluir com codigo 0, recriar o frontend para o Nginx
resolver novamente o endereco interno do backend. O codigo do frontend nao muda:

```bash
"${dc[@]}" up -d --no-build --no-deps --force-recreate frontend
"${dc[@]}" ps backend frontend
```

Conferir colunas com `ConferirColunasAtestados.sql` no HeidiSQL, abrir a lista
de atestados e conferir acesso antes de publicar o fluxo no n8n.

## Limites de reversao

A migration apenas permite NULL e preserva todos os registros existentes.
O Down voltaria a exigir preenchimento e sera recusado pelo PostgreSQL se houver
NULL. Nao preencher nomes ou datas ficticias para reverter. Depois de armazenar
registros incompletos, o backend 1.0.0 pode falhar ao le-los: nao retornar a versao
antiga automaticamente. Analisar os dados e o backup antes de qualquer reversao.
