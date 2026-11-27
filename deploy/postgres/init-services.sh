#!/bin/sh
set -eu

# Executado somente quando o volume PostgreSQL está vazio.
psql --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" --set=ON_ERROR_STOP=1 \
  --set=n8n_password="$N8N_DB_PASSWORD" --set=evolution_password="$EVOLUTION_DB_PASSWORD" <<'SQL'
CREATE USER n8n WITH PASSWORD :'n8n_password';
CREATE DATABASE n8n OWNER n8n;
CREATE USER evolution WITH PASSWORD :'evolution_password';
CREATE DATABASE evolution OWNER evolution;
SQL
