# Demonstracao publica por HTTPS

Dominio: `whatsdocs.sfwi.com.br`, DNS A `143.95.160.244`.
A stack usa um Caddy adicional nas portas TCP 80/443, encaminhando ao frontend.
A autenticacao HTTP Basic protege todas as rotas, incluindo `/api`.
n8n e Evolution continuam publicados somente em localhost e na VPN.

## Preparar

Copiar `compose.public.yml` para a raiz da instalacao, e `deploy/Caddyfile` e
`deploy/Configure-Demo.sh` para o diretorio `deploy` da VPS. Executar na VPS:

```bash
cd /opt/whatsappdocs
bash deploy/Configure-Demo.sh
```

O script solicita uma senha nova duas vezes e grava apenas seu hash bcrypt em
`deploy/.env.demo`, com permissao 600. O usuario e `demo`. Se o arquivo ja existe,
ele e preservado. Nao enviar a senha no chat nem versionar `.env.demo`.

## Publicar

```bash
docker compose --env-file deploy/.env.whatsappdocs-vps \
  -p whatsappdocs-vps \
  -f compose.test.yml -f compose.vps.yml -f compose.vpn.yml -f compose.public.yml \
  config --quiet

docker compose --env-file deploy/.env.whatsappdocs-vps \
  -p whatsappdocs-vps \
  -f compose.test.yml -f compose.vps.yml -f compose.vpn.yml -f compose.public.yml \
  up -d --no-build --no-deps caddy
```

As portas TCP 80/443 precisam aceitar acesso externo, inclusive no firewall da
hospedagem, para emissao e renovacao automatica do certificado. Os volumes
`caddy-data` e `caddy-config` precisam ser preservados.

## Conferencia

```bash
docker logs --tail 50 whatsappdocs-vps-caddy-1
curl -I http://whatsdocs.sfwi.com.br
curl -I https://whatsdocs.sfwi.com.br
curl -I https://whatsdocs.sfwi.com.br/api/Atestados
```

O HTTP deve redirecionar para HTTPS. As requisicoes HTTPS sem usuario/senha devem
retornar HTTP 401, inclusive para a API. Conferir o acesso autorizado no navegador,
incluindo cards, imagens e operacoes de cadastro. Nao imprimir headers de requisicao
autenticada nem colocar a senha na linha de comando.

Esse acesso de demonstracao e compartilhado: nao implementa usuarios, permissoes
por pessoa, isolamento entre clientes ou prazo automatico de expiracao. Ele permite
as operacoes existentes da aplicacao, incluindo cadastros e gestao do WhatsApp.
Para encerrar a demonstracao, parar o container Caddy ou trocar a senha.

## Operacao

Com a demonstracao publicada, incluir os quatro arquivos Compose nos comandos da
stack. Para remover somente o acesso publico, preservando VPN e processamento:

```bash
docker stop whatsappdocs-vps-caddy-1
```

Para uma suspensao que persista apos reiniciar a VPS, tambem ajustar a politica
de reinicio do container ou remove-lo pelo Compose, preservando os volumes.

Referencias: https://caddyserver.com/docs/automatic-https e
https://caddyserver.com/docs/caddyfile/directives/basic_auth.
