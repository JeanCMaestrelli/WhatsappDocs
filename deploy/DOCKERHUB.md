# Imagens e atualizacoes pelo Docker Hub

Repositorio previsto: **privado** `jeanmaestrelli/whatsappdocs`.
Frontend e backend usam tags independentes, por exemplo `frontend-1.0.0` e
`backend-1.0.0`. Criar o repositorio como privado antes do primeiro push.
Uma tag de release identifica uma imagem: publicar uma versao nova para cada
alteracao, preservando as anteriores para retorno.

## Baseline publicada em 01/11/2026

- `frontend-1.0.0`: `sha256:2ab1bd177e0ad0d8a9afbb0c0a0f54c2f25269a994d1be6f54e9647d9ac21a02`.
- `backend-1.0.0`: `sha256:c62c63c09ae6aad18ef32056cc304cb3ce12fc76920a6e58e85cbf7bb0d44f2e`.

Foram publicadas as imagens locais `whatsappdocs-frontend:teste` e
`whatsappdocs-api:teste`, sem recompilacao. O envio ao registry nao atualiza os
containers da VPS; a adocao das tags e feita pela configuracao e pelo deploy.

## Primeiro envio: computador Windows

### Frontend 1.0.1 publicado em 01/11/2026

- Imagem: `jeanmaestrelli/whatsappdocs:frontend-1.0.1`.
- Digest: `sha256:a761f59749b1ca8f21e370fdeda935aec9d691da372157658ac327fe3096c809`.
- Atualizacao automatica dos atestados; menu Configuracoes com intervalo salvo
  no localStorage, padrao inicial de 3 segundos e opcao de desativar.
- Build de producao concluido dentro da imagem. Testes unitarios nao executados.
- Frontend local atualizado; executar `bash deploy/Deploy-Frontend.sh 1.0.1`
  na VPS para aplicar a versao publicada. Backend permanece na versao 1.0.0.


No Docker Hub, criar o repositorio `whatsappdocs` no namespace `jeanmaestrelli`,
com visibilidade Private. Depois, no PowerShell:

```powershell
docker login --username jeanmaestrelli
cd C:\Users\Jean\Desktop\jean\dev\Sfwi\WhatsappDocs

# Baseline: reaproveita exatamente as imagens locais ja validadas.
.\deploy\Publish-Image.ps1 -Component frontend -Version 1.0.0 -SourceImage whatsappdocs-frontend:teste -Push
.\deploy\Publish-Image.ps1 -Component backend -Version 1.0.0 -SourceImage whatsappdocs-api:teste -Push
```

Fazer autenticacao diretamente no terminal, usando token pessoal se necessario.
Para publicacao, o token precisa permitir escrita; para a VPS, preferir token
separado somente de leitura. Nao salvar tokens nos scripts ou enviar no chat.
O script so executa push quando recebe `-Push`.

## Configuracao inicial da VPS

Transferir somente `compose.registry.yml`, `deploy/registry.env.example` e
`deploy/Deploy-Frontend.sh`. As imagens passam a ser transferidas pelo registry.
Na VPS:

```bash
cd /opt/whatsappdocs
docker login --username jeanmaestrelli

# Executar esta copia somente se deploy/.env.registry ainda nao existir.
test -e deploy/.env.registry || (umask 077; cp deploy/registry.env.example deploy/.env.registry)
```

Esses arquivos nao mudam containers existentes por si mesmos. Adicionar os
arquivos de registry aos comandos da stack quando for usar as novas imagens.
`FRONTEND_VERSION` e `BACKEND_VERSION` sao independentes. `backend` e `migrate`
usam a mesma versao do backend. O Compose original continua funcionando com
as imagens `:teste` enquanto esse override nao for incluido.

## Atualizar somente o frontend

No computador, depois da alteracao do codigo:

```powershell
.\deploy\Publish-Image.ps1 -Component frontend -Version 1.0.1 -Push
```

Esse comando compila a imagem para Linux amd64 e a publica. O build inclui o
build de producao do Vite; o script nao executa testes unitarios.

Na VPS:

```bash
cd /opt/whatsappdocs
bash deploy/Deploy-Frontend.sh 1.0.1
```

O script baixa primeiro a imagem nova e recria somente `frontend`, preservando
as configuracoes de VPN e acesso publico. Pode haver uma breve interrupcao
durante a troca. Ele guarda a configuracao anterior, mas nao verifica todas as
telas: conferir cards, detalhes e imagens no navegador apos atualizar.
Se o Docker falhar ao recriar o container, tenta iniciar com a versao configurada
anteriormente. Falhas funcionais exigem retorno manual para a versao anterior:

```bash
bash deploy/Deploy-Frontend.sh 1.0.0
```

## Futuras atualizacoes do backend

### Backend 1.0.1 publicado em 01/11/2026

- Imagem: `jeanmaestrelli/whatsappdocs:backend-1.0.1`.
- Digest: `sha256:71c443cd94ff28eb12298ff64084a5fcbbde94b70269321122da895b089fa11a`.
- Tipos nullable para os dados extraidos do atestado e migration
  `20261101180000_PermitirAtestadosIncompletos`, sem exclusao ou preenchimento de registros.
- Compilacao local e build/publish Docker concluidos. Testes unitarios e migration
  em banco nao executados nesta etapa.
- Deploy na VPS ainda pendente. Seguir `deploy/n8n/DEPLOY-BACKEND-1.0.1.md`,
  confirmando o backup e o deploy do backend/migration antes de publicar o n8n.
- Nao reverter para backend 1.0.0 apos inserir valores NULL sem avaliar a
  compatibilidade dos dados.

Publicar `backend-NOVA_VERSAO` pelo mesmo script PowerShell e planejar as
migrations e a compatibilidade com os dados antes de atualizar. O script de
frontend nao altera nem executa o backend ou o servico `migrate`.

O Docker Hub armazena imagens; bancos, volumes, arquivos privados `.env`,
configuracoes de demonstracao e sessoes WhatsApp continuam na VPS. Ele nao
substitui backups dos dados e das configuracoes.
