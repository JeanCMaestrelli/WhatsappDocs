# Ajuste da extracao de atestados no n8n

Fluxo da VPS: Atestados Whatsapp, `kwTHHp_JE4p4d9w0ps1Xi`.
As alteracoes abaixo foram publicadas em 01/11/2026, com o nome de versao
`Status determinístico e campos ausentes`. Nao houve execucao manual do fluxo.
O usuario confirmou o deploy do backend/frontend 1.0.1 e enviou a saida de
aplicacao da migration, registrada no historico EF. Confirmou tambem o acesso
normal a aplicacao antes da publicacao. Validacao de uma nova mensagem pendente.

## Regras confirmadas

- Status 1: paciente e demais oito campos preenchidos; duracao numerica positiva.
- Status 2: paciente identificado, mas algum outro campo ausente, inclusive profissional.
- Status 3: paciente ausente, mesmo que haja outros dados.
- `atestado: false` e erros de conversao seguem a rejeicao existente.

`ExtrairDados.js` recalcula o status sem depender do status escolhido pela IA.

## Consulta principal

O no `Execute a SQL query` usa `InserirAtestado.sql` e a expressao de
`InserirAtestado-parametros.txt` no campo Query Parameters, em modo Expression.
Os 13 parametros substituem interpolacoes de dados na consulta.
Vazios e marcadores de ausencia viram null; duracao invalida vira null.
Datas invalidas nao recebem datas inventadas: o PostgreSQL rejeitara valores invalidos.
Atestado e imagem sao inseridos em uma unica instrucao SQL atomica.
O retorno preserva `atestadoid`, `success` e `celular`.
Os horarios de recebimento usam o fuso America/Sao_Paulo no banco.
Os demais nos SQL, mensagens e conexoes nao foram alterados.

## Dependencia antes da publicacao

A estrutura enviada pelo usuario confirma que paciente, profissional, registro,
UF, CID, datas e duracao ainda sao obrigatorios na VPS. Foi preparada a migration
`20261101180000_PermitirAtestadosIncompletos` e os tipos correspondentes no backend
passaram a aceitar null. Sao oito colunas alteradas; local ja aceitava null.
ID, criado_em, status e integrado continuam obrigatorios, e os indices existentes
sao preservados. A migration nao apaga nem preenche registros existentes.
Seu Down exige resolver qualquer NULL antes de restaurar NOT NULL: nao preenche
automaticamente nomes, datas ou duracoes para reverter.
Antes de publicar o fluxo, fazer backup da VPS, implantar o backend compativel e
executar a migration pelo servico migrate. Nao aplicar ALTER TABLE manualmente
sem alinhar o backend: o leitor EF antigo nao aceita NULL nos tipos obrigatorios.
Nao usar nomes, datas ou duracoes ficticias para contornar NOT NULL.
A migration foi aplicada pelo usuario na VPS pelo servico migrate, conforme os
logs enviados. Backup anterior informado: `antes-backend-1.0.1-20261101T200601Z.dump`,
231 KB, modo 600, em `/opt/whatsappdocs/deploy/backups`.
Nenhuma execucao de teste do fluxo ou envio de mensagens foi feito pelo agente.

Referencia de parametros do no Postgres:
https://docs.n8n.io/integrations/builtin/app-nodes/n8n-nodes-base.postgres/#use-query-parameters
