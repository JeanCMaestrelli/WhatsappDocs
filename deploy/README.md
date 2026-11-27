# Stack de teste — WhatsAppDocs

Esta primeira etapa sobe os aplicativos com bancos novos. Não copia pacientes,
cadastros, imagens, execuções, credenciais nem sessões WhatsApp da matriz.
Não altera nem interrompe os containers existentes no Docker Desktop.

## 1. Preparar a configuração

Na raiz do projeto, em PowerShell, com Docker em modo Linux:

```powershell
.\deploy\Start-TestStack.ps1
```

Isso gera `deploy/.env.whatsappdocs-teste`, com senhas aleatórias independentes.
Execute novamente para reutilizar o mesmo arquivo: ele não é sobrescrito.
Esse arquivo é confidencial, está no `.gitignore` e deve ser preservado junto
com o backup. Não usar `docker compose config` sem `--quiet`: exibiria as senhas.

As imagens do n8n (2.3.6), Evolution (2.3.7), Redis e PostgreSQL 16 estão fixadas
pelos digests das imagens existentes na matriz. Não são atualizadas implicitamente
por uma tag `latest`. Frontend e backend são compilados a partir deste projeto.

## 2. Subir os aplicativos

```powershell
.\deploy\Start-TestStack.ps1 -Start
```

Serviços permanentes: frontend, backend, n8n, Evolution, Redis, PostgreSQL dos
serviços e PostgreSQL da aplicação. Um oitavo container, `migrate`, executa as
migrations existentes da aplicação e encerra; o backend inicia após seu sucesso.
As migrations atuam exclusivamente no PostgreSQL novo da stack.
Neste provisionamento, `SkipSeedData=true` omite operações de carga de dados
das migrations. O cadastro pessoal das versões antigas foi removido dos fontes
publicados. A estrutura e o histórico de migrations são criados normalmente. Não usar essa opção em atualizações futuras
que dependam de migração de dados; ela se destina à instalação vazia de teste.

| Aplicativo | Acesso local |
| --- | --- |
| Frontend e API via `/api` | http://localhost:8088 |
| n8n | http://localhost:5680 |
| Evolution Manager | http://localhost:8089/manager |

As portas são publicadas somente em `127.0.0.1`. O PostgreSQL da aplicação usa
`5433` no host; Redis, backend e PostgreSQL dos serviços não publicam portas.
A rede permite saída para a internet, necessária às
integrações, mas pertence apenas a este projeto Compose.

O frontend usa Nginx e arquivos compilados; o Vite continua disponível para
desenvolvimento em `5173`. A API da stack usa HTTP internamente. Esta configuração
de teste não oferece HTTPS público nem autenticação da aplicação.

## 3. Configurar as integrações depois

### Acesso pelo celular na mesma rede

No arquivo privado `deploy/.env.whatsappdocs-teste`, definir `LAN_IP` com o IP
do computador e `CONFERENCIA_BASE_URL=http://IP-DO-COMPUTADOR:8088`.
Aplicar o complemento local, que mantém localhost e acrescenta somente esse IP:

```powershell
docker compose --env-file deploy/.env.whatsappdocs-teste -p whatsappdocs-teste -f compose.test.yml -f compose.lan.yml up -d --no-build --no-deps backend frontend
```

Usar os dois arquivos Compose nas próximas recriações enquanto precisar desse
acesso. Este complemento é para a rede local de testes; n8n, Evolution e banco
continuam com as portas anteriores. Permitir TCP 8088 no firewall para a sub-rede
local se necessário. O IP deve permanecer atribuído ao computador.
Novos links usam esse endereço; links já enviados mantêm a URL anterior.

A configuração da stack local já foi importada. Consulte [IMPORTACAO.md](IMPORTACAO.md)
para ver o que foi transferido e os passos de ativação. As instruções abaixo
continuam válidas para uma instalação nova com volumes vazios.

- No primeiro acesso ao n8n, criar o usuário administrador.
- Importar os workflows da matriz e configurar suas credenciais na nova instalação.
- Não copiar a pasta do n8n supondo que ela contenha os workflows: a matriz usa PostgreSQL.
- Criar no Evolution Manager uma instância chamada `teste`, integração WhatsApp Baileys.
  Usar a chave `EVOLUTION_API_KEY` do arquivo privado de configuração para entrar.
- Depois da criação, usar a modal do frontend para conectar o WhatsApp por QR Code.
- Configurar os webhooks da nova instância de acordo com os workflows importados.
  Não são inventados caminhos de webhook: dependem dos fluxos reais da matriz.

Endereços para comunicação **entre containers**:

| Serviço | Endereço / banco |
| --- | --- |
| API | `http://backend:8080` |
| Evolution | `http://evolution:8080` |
| n8n | `http://n8n:5678` |
| PostgreSQL aplicação | `postgres-app:5432`, banco/usuário `whatsappdocs` |
| PostgreSQL n8n | `postgres-services:5432`, banco/usuário `n8n` |
| PostgreSQL Evolution | `postgres-services:5432`, banco/usuário `evolution` |
| Redis | `redis:6379` |

Senhas correspondentes estão no arquivo privado `.env.whatsappdocs-teste`.
Para HeidiSQL no Windows, o PostgreSQL da aplicação também está publicado somente
em `127.0.0.1:5433`, com banco e usuário `whatsappdocs`. Usar a senha
`APP_DB_PASSWORD` do arquivo privado `deploy/.env.whatsappdocs-teste`.
A porta externa pode ser configurada por `APP_DB_PORT`; a porta interna segue 5432.
O `WEBHOOK_URL` do n8n é interno nesta etapa; serviços externos não conseguem
chamá-lo. Para Evolution nesta mesma rede, o endereço interno pode ser usado.

## Operação

Na raiz do projeto:

```powershell
docker compose --env-file deploy/.env.whatsappdocs-teste -p whatsappdocs-teste -f compose.test.yml ps
docker compose --env-file deploy/.env.whatsappdocs-teste -p whatsappdocs-teste -f compose.test.yml logs --tail 50 backend migrate
docker compose --env-file deploy/.env.whatsappdocs-teste -p whatsappdocs-teste -f compose.test.yml stop
docker compose --env-file deploy/.env.whatsappdocs-teste -p whatsappdocs-teste -f compose.test.yml start
```

`down` preserva os volumes; **`down -v` apaga os dados desta stack**.
Alterar senhas no `.env` não altera usuários de bancos já inicializados.
Volumes PostgreSQL devem ter backups lógicos com `pg_dump`; não copiar arquivos
do banco em execução. Não reutilizar volumes de produção neste Compose.

## VPS de teste

Copiar o projeto e o arquivo privado de configuração para a VPS Linux, com Docker
Engine e Compose instalados. No diretório do projeto, executar:

```bash
chmod 600 deploy/.env.whatsappdocs-teste
docker compose --env-file deploy/.env.whatsappdocs-teste -p whatsappdocs-teste -f compose.test.yml up -d --build
```

Como as portas são locais, acessar pelo túnel SSH a partir do seu computador:

```bash
ssh -L 8088:127.0.0.1:8088 -L 5680:127.0.0.1:5680 -L 8089:127.0.0.1:8089 usuario@IP_DA_VPS
```

Depois abrir os mesmos endereços `localhost` no navegador do computador.
Não publicar diretamente as portas para contornar o túnel: o sistema ainda não
tem login, e o n8n desta configuração usa HTTP e cookie sem atributo Secure.
Domínio, HTTPS, acesso público e autenticação ficam para uma etapa posterior.

## Futuro multitenant

Esta etapa não adiciona separação de empresas dentro do banco ou autenticação.
Um projeto Compose é um ambiente independente. Migrar para multitenant exigirá
definir autenticação, vínculo usuário/empresa, autorização e isolamento das
consultas, arquivos, fluxos e instâncias WhatsApp. Não depende apenas de YAML.
