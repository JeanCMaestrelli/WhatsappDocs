#!/usr/bin/env bash
# Release específica: testes da aplicação serão limpos; pessoas/celulares preservados.
set -euo pipefail
umask 077
cd /opt/whatsappdocs
release=/opt/whatsappdocs/deploy/private/releases/1.1.0
payload="$release/payload"
backup="/opt/whatsappdocs/deploy/backups/release-1.1.0-$(date -u +%Y%m%dT%H%M%SZ)"
[[ -f "$payload/workflows.json" && -f "$payload/05-limpar-testes.sql" ]]
mkdir -p "$backup"
printf '%s\n' "$backup" > "$release/backup-path"
trap 'echo "Falha na release. Backup: $backup. Verifique o ponto de parada antes de reativar o webhook." >&2' ERR
dc=(docker compose --env-file deploy/.env.whatsappdocs-vps --env-file deploy/.env.registry
  -p whatsappdocs-vps -f compose.test.yml -f compose.vps.yml -f compose.vpn.yml
  -f compose.public.yml -f compose.registry.yml)
echo '1/8 Baixando imagens e validando Caddy antes da manutenção.'
FRONTEND_VERSION=1.1.0 BACKEND_VERSION=1.1.0 "${dc[@]}" pull frontend backend migrate
docker cp "$payload/Caddyfile" whatsappdocs-vps-caddy-1:/tmp/release-Caddyfile
docker exec whatsappdocs-vps-caddy-1 caddy validate --config /tmp/release-Caddyfile --adapter caddyfile
docker cp "$payload/evolution-release.cjs" whatsappdocs-vps-evolution-1:/tmp/evolution-release.cjs
docker exec whatsappdocs-vps-evolution-1 node /tmp/evolution-release.cjs inspect teste
docker cp whatsappdocs-vps-evolution-1:/tmp/whatsappdocs-release-webhook.json "$backup/evolution-webhook.json"
echo '2/8 Pausando entrada e fazendo backups.'
docker exec whatsappdocs-vps-evolution-1 node /tmp/evolution-release.cjs pause teste
docker stop whatsappdocs-vps-backend-1
docker exec whatsappdocs-vps-postgres-app-1 sh -c 'exec pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$backup/app.dump"
test -s "$backup/app.dump"
docker exec -i whatsappdocs-vps-postgres-app-1 pg_restore --list < "$backup/app.dump" > "$backup/app-manifest.txt"
docker exec whatsappdocs-vps-postgres-services-1 sh -c 'exec pg_dump -U "$POSTGRES_USER" -d n8n -Fc' > "$backup/n8n.dump"
test -s "$backup/n8n.dump"
docker exec -i whatsappdocs-vps-postgres-services-1 pg_restore --list < "$backup/n8n.dump" > "$backup/n8n-manifest.txt"
docker exec whatsappdocs-vps-n8n-1 n8n export:workflow --all --output=/tmp/release-backup-workflows.json
docker cp whatsappdocs-vps-n8n-1:/tmp/release-backup-workflows.json "$backup/workflows.json"
cp deploy/.env.registry "$backup/registry.env"
cp deploy/.env.whatsappdocs-vps "$backup/stack.env"
cp compose.registry.yml "$backup/compose.registry.yml"
cp deploy/Caddyfile "$backup/Caddyfile"
echo '3/8 Criando estrutura e limpando somente dados de testes.'
for file in 01-processos.sql 02-admissao.sql 03-conferencia.sql 04-link.sql 05-limpar-testes.sql; do
  docker exec -i whatsappdocs-vps-postgres-app-1 sh -c 'exec psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < "$payload/$file"
done
echo '4/8 Configurando versões e URL pública.'
python3 - <<'PY'
from pathlib import Path
import re
for filename,values in [('deploy/.env.registry',{'FRONTEND_VERSION':'1.1.0','BACKEND_VERSION':'1.1.0'}),
 ('deploy/.env.whatsappdocs-vps',{'CONFERENCIA_BASE_URL':'https://whatsdocs.sfwi.com.br'})]:
 p=Path(filename);text=p.read_text()
 for key,value in values.items():
  pattern=r'(?m)^'+re.escape(key)+r'=.*$'
  text=re.sub(pattern,key+'='+value,text) if re.search(pattern,text) else text.rstrip()+'\n'+key+'='+value+'\n'
 p.write_text(text)
 p.chmod(0o600)
PY
cp "$payload/compose.registry.yml" compose.registry.yml
"${dc[@]}" config --quiet
"${dc[@]}" run --rm --no-deps migrate
"${dc[@]}" up -d --no-build --no-deps backend frontend
echo '5/8 Importando os quatro fluxos no projeto existente.'
docker cp "$payload/workflows.json" whatsappdocs-vps-n8n-1:/tmp/release-workflows.json
docker exec whatsappdocs-vps-n8n-1 n8n import:workflow --input=/tmp/release-workflows.json --projectId=9gI5gBv8mi4gJOqr
for id in YoTi7VQpgbm4Y358wE0X4 kwTHHp_JE4p4d9w0ps1Xi 1e5223abbf454522b033 WugBXVSbxMbSkRGt; do
  docker exec whatsappdocs-vps-n8n-1 n8n publish:workflow --id="$id"
done
docker restart whatsappdocs-vps-n8n-1
echo '6/8 Atualizando proxy e aguardando os serviços.'
# Escrever no arquivo existente mantém o bind mount do Caddy.
cat "$payload/Caddyfile" > deploy/Caddyfile
docker exec whatsappdocs-vps-caddy-1 caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile
ready=false
for attempt in $(seq 1 30); do
  if curl -fsS http://127.0.0.1:5680/healthz > /dev/null &&
     curl -fsS http://127.0.0.1:8088/api/Admissao > /dev/null; then ready=true; break; fi
  sleep 2
done
[[ "$ready" == true ]]
echo '7/8 Conferindo banco, rotas públicas e proteção administrativa.'
docker exec -i whatsappdocs-vps-postgres-app-1 sh -c 'exec psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"' <<'SQL'
SELECT 'pessoas' AS tabela,count(*) FROM pessoa UNION ALL SELECT 'celulares',count(*) FROM pessoacelulares
UNION ALL SELECT 'atestados',count(*) FROM atestadosmedicos UNION ALL SELECT 'imagens',count(*) FROM atestadosimagens
UNION ALL SELECT 'solicitacoes',count(*) FROM admissao_solicitacao UNION ALL SELECT 'documentos',count(*) FROM admissao_arquivo
UNION ALL SELECT 'processos_ura',count(*) FROM uraprocesso;
SQL
[[ "$(curl -s -o /dev/null -w '%{http_code}' https://whatsdocs.sfwi.com.br/conferencia)" == 200 ]]
[[ "$(curl -s -o /dev/null -w '%{http_code}' https://whatsdocs.sfwi.com.br/api/Conferencia)" == 410 ]]
[[ "$(curl -s -o /dev/null -w '%{http_code}' https://whatsdocs.sfwi.com.br/api/Admissao)" == 401 ]]
echo '8/8 Reativando entrada pela URA.'
docker exec whatsappdocs-vps-evolution-1 node /tmp/evolution-release.cjs activate teste http://n8n:5678/webhook/119cc0d5-e4bc-4f28-a9c3-0af93d006fd7
"${dc[@]}" ps backend frontend n8n caddy
echo "Release 1.1.0 aplicada. Backup: $backup"
