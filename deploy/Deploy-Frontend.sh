#!/usr/bin/env bash
# Na VPS: bash deploy/Deploy-Frontend.sh 1.0.1
# Requer imagens previamente publicadas e docker login na VPS.
set -euo pipefail
umask 077

version="${1:-}"
if [[ ! "$version" =~ ^[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$ ]]; then
  echo 'Informe uma versao/tag valida. Exemplo: bash deploy/Deploy-Frontend.sh 1.0.1'
  exit 1
fi
script_dir="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
root="$(dirname -- "$script_dir")"
cd "$root"
registry_env="$script_dir/.env.registry"
base_env="$script_dir/.env.whatsappdocs-vps"
for required in "$registry_env" "$base_env" compose.test.yml compose.vps.yml compose.registry.yml; do
  if [ ! -f "$required" ]; then echo "Arquivo obrigatorio ausente: $required"; exit 1; fi
done

files=(-f compose.test.yml -f compose.vps.yml)
if [ -f compose.vpn.yml ]; then files+=(-f compose.vpn.yml); fi
if [ -f compose.public.yml ] && [ -f "$script_dir/.env.demo" ]; then
  files+=(-f compose.public.yml)
fi
files+=(-f compose.registry.yml)

compose_with_env() {
  local config="$1"
  shift
  docker compose --env-file "$base_env" --env-file "$config" \
    -p whatsappdocs-vps "${files[@]}" "$@"
}

# O arquivo definitivo so muda depois que o pull e a troca do container concluem.
candidate="$(mktemp "$script_dir/.env.registry.pending.XXXXXX")"
trap 'rm -f -- "$candidate"' EXIT
awk -v version="$version" '
  BEGIN { found=0 }
  /^FRONTEND_VERSION=/ { print "FRONTEND_VERSION=" version; found=1; next }
  { print }
  END { if (!found) print "FRONTEND_VERSION=" version }
' "$registry_env" > "$candidate"

compose_with_env "$candidate" config --quiet
compose_with_env "$candidate" pull frontend

backup_dir="$script_dir/private/releases"
mkdir -p "$backup_dir"
backup="$backup_dir/registry-$(date -u +%Y%m%dT%H%M%SZ)-$$.env"
cp -- "$registry_env" "$backup"

if ! compose_with_env "$candidate" up -d --no-build --no-deps frontend; then
  echo 'A troca falhou. Tentando iniciar o frontend com a configuracao anterior.'
  compose_with_env "$registry_env" up -d --no-build --no-deps frontend || true
  exit 1
fi
mv -- "$candidate" "$registry_env"
echo "Container frontend atualizado para frontend-$version."
echo "Configuracao anterior: $backup"
echo 'Confira a aplicacao no navegador. Para voltar, execute este script com a versao anterior.'
