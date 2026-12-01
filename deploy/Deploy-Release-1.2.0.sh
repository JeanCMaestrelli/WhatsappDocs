#!/usr/bin/env bash
# Release com preservação dos dados. Payload privado criado pelo preparador.
set -euo pipefail
umask 077
cd /opt/whatsappdocs
release=/opt/whatsappdocs/deploy/private/releases/1.2.0
payload="$release/payload"
[[ -f "$payload/workflows.json" && -f "$payload/upgrade.sql" && -f "$payload/manifest.json" ]]
backup="/opt/whatsappdocs/deploy/backups/release-1.2.0-$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "$backup"
printf '%s\n' "$backup" > "$release/backup-path"
trap 'echo "Falha no deploy. Backup: $backup. Verifique o ponto de parada antes de reativar a entrada." >&2' ERR
read_manifest() { python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))[sys.argv[2]])' "$payload/manifest.json" "$1"; }
project="$(read_manifest project_id)"
instance="$(read_manifest instance)"
target_webhook="$(read_manifest ura_webhook_url)"
base_url="$(read_manifest base_url)"
dc=(docker compose --env-file deploy/.env.whatsappdocs-vps --env-file deploy/.env.registry
  -p whatsappdocs-vps -f compose.test.yml -f compose.vps.yml -f compose.vpn.yml
  -f compose.public.yml -f compose.registry.yml)

echo '1/7 Preparando imagens e guardando a configuração de entrada.'
FRONTEND_VERSION=1.2.0 BACKEND_VERSION=1.2.0 "${dc[@]}" pull frontend backend migrate
docker cp "$payload/Inspect-EvolutionRelease.cjs" whatsappdocs-vps-evolution-1:/tmp/evolution-release-1.2.0.cjs
docker exec whatsappdocs-vps-evolution-1 node /tmp/evolution-release-1.2.0.cjs inspect "$instance"
docker cp whatsappdocs-vps-evolution-1:/tmp/whatsappdocs-release-webhook.json "$backup/evolution-webhook.json"
docker exec whatsappdocs-vps-n8n-1 n8n export:workflow --all --output=/tmp/antes-release-1.2.0.json
docker cp whatsappdocs-vps-n8n-1:/tmp/antes-release-1.2.0.json "$backup/workflows.json"
python3 - "$payload/expected-vps-workflows.json" "$backup/workflows.json" <<'PY'
import json,sys
old=json.load(open(sys.argv[1]));new={w['id']:w for w in json.load(open(sys.argv[2]))}
for w in old:
 assert all(w.get(k)==new[w['id']].get(k) for k in ['nodes','connections','settings','active','versionId']), 'Workflow alterado desde a preparação: '+w['name']
print('Workflows da VPS sem alterações concorrentes desde a preparação.')
PY

echo '2/7 Pausando entrada, aguardando execuções e fazendo backups.'
docker exec whatsappdocs-vps-evolution-1 node /tmp/evolution-release-1.2.0.cjs pause "$instance"
idle=false
for attempt in $(seq 1 15); do
  running="$(printf '%s\n' "SELECT count(*) FROM execution_entity WHERE status IN ('new','running');" | docker exec -i whatsappdocs-vps-postgres-services-1 sh -c 'exec psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d n8n -At')"
  if [[ "$running" == 0 ]]; then idle=true; break; fi
  sleep 2
done
[[ "$idle" == true ]]
docker stop whatsappdocs-vps-backend-1
docker exec whatsappdocs-vps-postgres-app-1 sh -c 'exec pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$backup/app.dump"
docker exec whatsappdocs-vps-postgres-services-1 sh -c 'exec pg_dump -U "$POSTGRES_USER" -d n8n -Fc' > "$backup/n8n.dump"
test -s "$backup/app.dump"; test -s "$backup/n8n.dump"
docker exec -i whatsappdocs-vps-postgres-app-1 pg_restore --list < "$backup/app.dump" > "$backup/app-manifest.txt"
docker exec -i whatsappdocs-vps-postgres-services-1 pg_restore --list < "$backup/n8n.dump" > "$backup/n8n-manifest.txt"
cp deploy/.env.registry "$backup/registry.env"
cp deploy/.env.whatsappdocs-vps "$backup/stack.env"
cp compose.registry.yml "$backup/compose.registry.yml"
cp deploy/Caddyfile "$backup/Caddyfile"
count_sql="SELECT 'pessoas',count(*) FROM pessoa UNION ALL SELECT 'celulares',count(*) FROM pessoacelulares UNION ALL SELECT 'atestados',count(*) FROM atestadosmedicos UNION ALL SELECT 'imagens',count(*) FROM atestadosimagens UNION ALL SELECT 'solicitacoes',count(*) FROM admissao_solicitacao UNION ALL SELECT 'documentos',count(*) FROM admissao_arquivo UNION ALL SELECT 'processos',count(*) FROM uraprocesso ORDER BY 1;"
printf '%s\n' "$count_sql" | docker exec -i whatsappdocs-vps-postgres-app-1 sh -c 'exec psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -At' > "$backup/contagens-antes.txt"

echo '3/7 Aplicando migrações pendentes sem excluir registros.'
docker exec -i whatsappdocs-vps-postgres-app-1 sh -c 'exec psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < "$payload/upgrade.sql"
FRONTEND_VERSION=1.2.0 BACKEND_VERSION=1.2.0 "${dc[@]}" run --rm --no-deps migrate

echo '4/7 Atualizando as versões e mantendo o domínio da conferência.'
python3 - "$base_url" <<'PY'
from pathlib import Path
import re,sys
for filename,values in [('deploy/.env.registry',{'FRONTEND_VERSION':'1.2.0','BACKEND_VERSION':'1.2.0'}),
 ('deploy/.env.whatsappdocs-vps',{'CONFERENCIA_BASE_URL':sys.argv[1]})]:
 p=Path(filename);text=p.read_text()
 for key,value in values.items():
  pattern=r'(?m)^'+re.escape(key)+r'=.*$'
  text=re.sub(pattern,key+'='+value,text) if re.search(pattern,text) else text.rstrip()+'\n'+key+'='+value+'\n'
 p.write_text(text);p.chmod(0o600)
PY
"${dc[@]}" config --quiet
"${dc[@]}" up -d --no-build --no-deps backend frontend

echo '5/7 Importando e publicando os quatro workflows com credenciais da VPS.'
docker cp "$payload/workflows.json" whatsappdocs-vps-n8n-1:/tmp/release-1.2.0-workflows.json
docker exec whatsappdocs-vps-n8n-1 n8n import:workflow --input=/tmp/release-1.2.0-workflows.json --projectId="$project"
for id in YoTi7VQpgbm4Y358wE0X4 kwTHHp_JE4p4d9w0ps1Xi 1e5223abbf454522b033 WugBXVSbxMbSkRGt; do
  docker exec whatsappdocs-vps-n8n-1 n8n publish:workflow --id="$id"
done
docker restart whatsappdocs-vps-n8n-1

echo '6/7 Conferindo prontidão, preservação dos dados e rotas públicas.'
ready=false
for attempt in $(seq 1 25); do
  if curl -fsS http://127.0.0.1:5680/healthz/readiness > /dev/null &&
     curl -fsS http://127.0.0.1:8088/api/Admissao > /dev/null; then ready=true; break; fi
  sleep 2
done
[[ "$ready" == true ]]
printf '%s\n' "$count_sql" | docker exec -i whatsappdocs-vps-postgres-app-1 sh -c 'exec psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -At' > "$backup/contagens-depois.txt"
cmp "$backup/contagens-antes.txt" "$backup/contagens-depois.txt"
[[ "$(curl -s -o /dev/null -w '%{http_code}' "$base_url/conferencia")" == 200 ]]
[[ "$(curl -s -o /dev/null -w '%{http_code}' "$base_url/api/Conferencia")" == 410 ]]
[[ "$(curl -s -o /dev/null -w '%{http_code}' "$base_url/api/Admissao")" == 401 ]]
docker exec whatsappdocs-vps-n8n-1 n8n export:workflow --all --output=/tmp/depois-release-1.2.0.json
docker cp whatsappdocs-vps-n8n-1:/tmp/depois-release-1.2.0.json "$release/depois-workflows.json"
python3 - "$payload/workflows.json" "$release/depois-workflows.json" <<'PY'
import json,sys
expected=json.load(open(sys.argv[1]));actual={w['id']:w for w in json.load(open(sys.argv[2]))}
for w in expected:
 saved=actual[w['id']]
 assert saved['active'] and saved['activeVersionId']==saved['versionId'],w['name']
 assert all(saved.get(k)==w.get(k) for k in ['nodes','connections','settings']),w['name']
print('Quatro workflows ativos e correspondentes ao payload revisado.')
PY

echo '7/7 Restaurando a entrada com o webhook da URA.'
docker exec whatsappdocs-vps-evolution-1 node /tmp/evolution-release-1.2.0.cjs activate "$instance" "$target_webhook"
"${dc[@]}" ps backend frontend n8n caddy
cat "$backup/contagens-depois.txt"
printf 'Release 1.2.0 aplicada. Backup: %s\n' "$backup"
printf '%s\n' complete > "$release/status"
