# WhatsAppDocs

Aplicação para receber atestados e coletar documentos de admissão pelo WhatsApp, com conferência dos dados pelo candidato e pela equipe interna.

## Funcionalidades

- Visão geral com indicadores, recebimentos recentes e conexão do WhatsApp.
- Atestados com extração de dados, classificação determinística e atualização automática da lista.
- Cadastro de pessoas e celulares normalizados com DDI e nono dígito.
- URA com menu numérico e retomada ou cancelamento do processo.
- Admissão com CNH ou RG + CPF, comprovante de residência, CTPS Digital e título de eleitor; certificado de reservista/dispensa solicitado por último para sexo masculino.
- Conferência por link de 48 horas, correção de dados do titular e cadastro de dependentes.
- Conferência interna com visualização dos documentos e controle de integração.

## Estrutura

| Diretório | Conteúdo |
| --- | --- |
| `frontend/` | Vue 3, TypeScript e Vite; Nginx na imagem Docker |
| `WhatsappDocsAPI/` | ASP.NET Core 8, Entity Framework Core e Dapper |
| `deploy/n8n/workflows/` | Quatro fluxos atuais, exportados sem credenciais ou dados de execução |
| `deploy/n8n/ura/` | Lógica, SQL e histórico da URA |
| `deploy/n8n/admissao/` | Extração, validações, SQL e documentação de admissão |
| `deploy/` | Provisionamento, publicação de imagens, Caddy e operação da stack |

A stack possui frontend, backend, n8n, Evolution, Redis, PostgreSQL da aplicação e PostgreSQL dos serviços. O serviço `migrate` executa as migrations da API e encerra. Cada projeto Compose mantém sua rede e seus volumes.

## Executar localmente

Pré-requisitos: Docker com containers Linux e PowerShell. Na raiz:

```powershell
.\deploy\Start-TestStack.ps1 -Start
```

O script gera `deploy/.env.whatsappdocs-teste` com credenciais aleatórias, fixa as versões das imagens e compila frontend e backend. Reutiliza o arquivo de configuração quando ele já existe.

| Serviço | Endereço |
| --- | --- |
| Aplicação | http://127.0.0.1:8088 |
| n8n | http://127.0.0.1:5680 |
| Evolution Manager | http://127.0.0.1:8089/manager |
| PostgreSQL da aplicação | `127.0.0.1:5433`, banco e usuário `whatsappdocs` |

As credenciais ficam exclusivamente no arquivo privado gerado. Para acesso pela rede local, consulte [deploy/README.md](deploy/README.md).

### Preparar o banco da URA e admissão

Depois das migrations da API, instalações **novas** precisam destes scripts, nesta ordem:

```powershell
Get-Content -Raw deploy/n8n/ura/01-criar-processos.sql |
  docker exec -i whatsappdocs-teste-postgres-app-1 psql -v ON_ERROR_STOP=1 -U whatsappdocs -d whatsappdocs

Get-Content -Raw deploy/n8n/admissao/05-estrutura-atual.sql |
  docker exec -i whatsappdocs-teste-postgres-app-1 psql -v ON_ERROR_STOP=1 -U whatsappdocs -d whatsappdocs
```

O script `05` já contém a estrutura atual, incluindo CTPS, dependentes, título e documento militar. Para bancos existentes, aplicar apenas as alterações pendentes, com backup prévio; consulte [CTPS Digital](deploy/n8n/admissao/CTPS-DIGITAL.md), [dados complementares](deploy/n8n/admissao/DADOS-COMPLEMENTARES.md) e [título/reservista](deploy/n8n/admissao/TITULO-RESERVISTA.md). Os scripts históricos de reinício dos testes apagam dados e não fazem parte da instalação.

### Configurar os fluxos

Crie o administrador do n8n e siga [a importação dos fluxos atuais](deploy/n8n/workflows/README.md). Configure as credenciais do PostgreSQL da aplicação, Evolution e OpenAI na instalação. Crie a instância WhatsApp, conecte-a e configure seu webhook para a URA. Os modelos de OCR precisam estar disponíveis na conta usada pela integração.

## Desenvolvimento sem Docker

Frontend:

```powershell
cd frontend
npm ci
npm run dev
```

Configure `VITE_API_BASE_URL` em `frontend/.env.local` conforme `frontend/.env.example`.

Backend:

```powershell
cd WhatsappDocsAPI
dotnet restore
dotnet run
```

Antes de executar, configure `ConnectionStrings:DefaultConnection` e a integração Evolution por variáveis de ambiente ou .NET User Secrets. A conexão em `appsettings.json` permanece vazia. O Compose já fornece essas configurações.

## Publicação e operação

- [Docker Hub e versões de imagens](deploy/DOCKERHUB.md)
- [Publicação na VPS, HTTPS e acesso de demonstração](deploy/PUBLICACAO.md)
- [Stack e configurações locais](deploy/README.md)
- [Histórico de importação](deploy/IMPORTACAO.md)

O código, as imagens Docker e os fluxos n8n têm ciclos de publicação separados. Alterar este repositório não atualiza automaticamente a VPS. Atualizações de banco e de fluxos precisam acompanhar as versões que dependem delas.

## Configurações e dados privados

Este repositório contém código e configuração de exemplo. Senhas, chaves, credenciais n8n, sessões do WhatsApp, backups, bancos, documentos e capturas com dados pessoais ficam fora do Git. As instalações novas não carregam cadastros pessoais nas migrations.

Faça backup dos bancos, volumes necessários e configurações privadas por um procedimento separado. O GitHub não substitui o backup da aplicação.
