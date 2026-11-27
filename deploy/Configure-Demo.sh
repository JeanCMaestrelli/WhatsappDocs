#!/usr/bin/env bash
# Executar na VPS: bash deploy/Configure-Demo.sh
set -euo pipefail
umask 077

script_dir="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
settings_file="$script_dir/.env.demo"
if [ -e "$settings_file" ]; then
  echo "Configuracao de acesso ja existe e foi preservada."
  exit 0
fi

docker pull caddy:2-alpine
read -r -s -p "Defina a senha de demonstracao para o usuario demo: " demo_password
printf '\n'
read -r -s -p "Repita a senha: " demo_confirmation
printf '\n'
if [ -z "$demo_password" ] || [ "$demo_password" != "$demo_confirmation" ]; then
  echo "As senhas devem ser preenchidas e iguais. Execute novamente."
  exit 1
fi

# Finalizar a linha evita EOF em versoes do Caddy que exigem newline no stdin.
# A senha nao aparece nos argumentos dos processos ou no arquivo.
password_hash="$(printf '%s\n' "$demo_password" | docker run --rm -i caddy:2-alpine caddy hash-password)"
unset demo_password demo_confirmation
case "$password_hash" in
  '$2a$'*|'$2b$'*|'$2y$'*) ;;
  *) echo "Falha ao gerar o hash de acesso. Configuracao nao foi gravada."; exit 1 ;;
esac

{
  printf "PUBLIC_DOMAIN='whatsdocs.sfwi.com.br'\n"
  printf "DEMO_USER='demo'\n"
  printf "DEMO_PASSWORD_HASH='%s'\n" "$password_hash"
} > "$settings_file"
chmod 600 "$settings_file"
unset password_hash
echo "Acesso preparado para o usuario demo. A senha nao foi exibida nem salva em texto puro."
echo "O site ainda nao foi publicado. Inicie o servico caddy com compose.public.yml."
