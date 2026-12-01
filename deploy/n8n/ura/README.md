# UraIA — estrutura minima local

## Revisão local — 01/12/2026

A normalização reconhece textos e comandos em envelopes temporários do WhatsApp,
preservando o evento original encaminhado aos subfluxos. O celular é normalizado
com DDI e nono dígito; a resposta mantém o JID recebido. Opções e cancelamento
são aceitos como mensagens de texto, não como legendas de arquivos. A indicação
de álbum, áudio ou vídeo mantém prioridade sobre qualquer conteúdo interno.

As fontes atuais estão também na exportação em `../workflows/UraIA.json`.
As seções de montagem abaixo registram etapas anteriores. O limite de
deduplicação por último identificador continua descrito ao final.

## Menu numérico — 17/11/2026 (versão atual)

A triagem passa a ser determinística, sem nós OpenAI/LangChain na URA:

- `1` → Atestados (`Atestados Whatsapp`).
- `2` → Admissão digital (`Admissão - Documentos`).
- Outra mensagem ou arquivo sem assunto escolhido → exibir o menu.
- Escolhas aceitas somente como texto exato `1` ou `2`, após remover espaços.
  Não classificar assunto por frases nem interpretar legenda de documento como escolha.
- Quem tem atendimento aberto continua no assunto já salvo. Para trocar de
  assunto, enviar cancelar, sair, início, voltar ou menu; o processo é cancelado
  sem apagar seus documentos e o menu é reapresentado.
- Sem opção 3 fictícia; novas opções exigem um destino implementado.

Fontes atuais: `Preparar-MenuNumerico.py`, `InterpretarOpcaoMenu.js`,
`MontarEncaminhamento.js` e `Preparar-RetornoMenu.js`. Scripts de configuração
conversacional/IA abaixo registram a versão anterior e não devem ser reaplicados
depois deste menu. O nome técnico da etapa `identificando_intencao` foi mantido
no banco por compatibilidade; não representa uso de IA.

Backup privado: `ura-antes-menu-numerico.json`. Rascunho preparado e salvo no
editor local, sem executar atendimentos ou enviar WhatsApp. Publicar para ativar;
os agentes dos outros workflows e a VPS não foram alterados.

As seções seguintes são o histórico das versões anteriores.

Preparado em 11/11/2026 para o ambiente `whatsappdocs-teste`.
A VPS nao foi alterada. O UraIA permanece despublicado.

## Ligacao com Atestados Whatsapp (atual)

- `Saída - Atestados` chama `Executar Atestados Whatsapp`, aguardando o subfluxo.
- O workflow existente `Atestados Whatsapp` recebeu o gatilho `Receber da URA`
  e uma entrada compartilhada com seu webhook anterior. O webhook foi preservado.
- `EntradaAtestados.js` mantem o evento e base64, o identificador original do
  WhatsApp e o processo da URA. Normaliza o celular e mensagens de texto estendido.
- As referencias antigas ao no Webhook agora apontam para `Entrada da mensagem`,
  que executa tanto para webhook direto quanto para chamada da URA.
- Mensagens da URA passam pela verificacao de cadastro e seguem para TipoMensagem,
  sem depender do controle legado `atestadoprocesso`. O webhook direto conserva
  esse controle anterior.
- Apos salvar o atestado e receber sucesso da API ao criar seu relacionamento,
  `Concluir processo da URA` conclui somente o processo aberto correspondente a
  pessoa e instancia. Processos cancelados nao sao reabertos nem concluidos.
- `Atestados Whatsapp` foi republicado localmente e o n8n local reiniciado.
  UraIA continua rascunho; a saida de Documentos ainda nao chama outro workflow.
- Nenhuma mensagem, OCR ou execucao de atendimento foi disparada na montagem.
- `Conectar-Atestados.py` aplica essa etapa sobre uma exportacao recente dos fluxos;
  os backups privados antes/depois preservam as quatro definicoes locais.

Referencia: https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.executeworkflow/

## Conversa durante a triagem

`Configurar-Conversa.py` aplica `PromptAtendente.txt` ao no Identificar intencao,
separando as instrucoes do sistema da mensagem do usuario. A IA retorna intencao,
confianca e resposta breve para saudar ou esclarecer. `InterpretarIntencao.js`
limita a resposta a 350 caracteres e conserva a triagem se a classificacao for
invalida ou incerta. O modelo configurado foi preservado.

A resposta atravessa o no SQL como parametro; nunca e interpolada na consulta.
`MontarEncaminhamento.js` acrescenta sempre a pergunta sobre atestado ou cadastro
quando o destino for triagem, com texto padrao em caso de falha da IA.
Assuntos ja definidos seguem diretamente ao fluxo responsavel. O aviso unico de
cancelamento e a ligacao ao fluxo de atestados permanecem no caminho de escolha.
Nao foi adicionada memoria de conversa: a resposta considera a mensagem atual,
enquanto assunto e andamento permanecem registrados no banco.

Referencia: https://developers.openai.com/api/docs/guides/prompt-engineering

## Direcionador do fluxo de atestados

`PromptDirecionadorAtestados.txt` orienta o `AgenteDirecionador` a continuar o
atendimento da URA: respostas curtas, instrucoes de foto somente quando pertinentes
e confirmacoes simples para mensagens como "vou tirar a foto e ja envio".
Remove a regra de repetir em toda mensagem uma lista de requisitos do documento.
`Ajustar-DirecionadorAtestados.py` altera somente o prompt desse no sobre uma
exportacao recente, mantendo o modelo, os nos de OCR e as conexoes existentes.

O ajuste foi importado localmente. A republicacao foi bloqueada pela revisao
automatica de aprovacao e aguarda autorizacao do usuario. Como a importacao por
CLI desativa o workflow existente, Atestados Whatsapp esta desativado ate essa
autorizacao. Nenhuma mensagem foi enviada para testar o novo prompt.

## Estrutura implementada

- Normalizar o evento Evolution, ignorando mensagens proprias, grupos e eventos
  que nao sejam messages.upsert. LIDs sem telefone alternativo sao ignorados.
- Consultar cadastro ativo pelo telefone e variantes brasileiras com/sem nono digito.
- Normalizar o celular recebido para DDI 55 + DDD + nove digitos, por exemplo
  `5541999998888`, antes de registrar processos e encaminhar dados. Preservar o
  `remoteJid` original nas respostas ao WhatsApp. A consulta inclui o formato
  legado com DDI e sem nono digito e o formato nacional com nono digito.
  Cadastros antigos sao normalizados ao salvar pela API; nao ha reescrita em massa.
- Consultar ou abrir um processo por pessoa e instancia, em tabela nova `uraprocesso`.
- Retomar o assunto e a etapa existentes sem passar de novo pela classificacao da IA.
- Identificar intencao via credencial OpenAI existente: atestados, documentos ou triagem.
- Respostas invalidas, ambiguidade ou falha no classificador mantem a triagem.
- Salvar assunto e etapa usando parametros SQL. Atualizacoes concorrentes nao
  substituem um assunto que ja foi definido por outra mensagem.
- Comandos exatos menu, cancelar, sair, inicio ou voltar encerram o processo atual
  como cancelado. Nao apagam dados; a proxima mensagem abre outro processo.
- Saidas separadas para atestados, documentos e triagem. Atestados esta conectado
  ao workflow existente; Documentos permanece preparado para a proxima etapa.
- As saidas de Atestados e Documentos apenas repassam os dados, sem enviar
  respostas ao usuario. As mensagens de cada assunto ficam nos proximos fluxos,
  evitando uma resposta da URA a cada documento ou texto recebido.

## Estados

| Tipo | Etapa inicial |
| --- | --- |
| triagem | identificando_intencao |
| atestados | aguardando_atestado |
| documentos | aguardando_documentos |

O fluxo de atestados conclui o processo apos persistencia e relacionamento pela API.
Para documentos, aguardando_conferencia e a conclusao ainda serao implementados.

## Banco e backups

`01-criar-processos.sql` foi aplicado SOMENTE no PostgreSQL local da aplicacao.
Cria uma tabela isolada e indices; nao altera as tabelas ou processos legados.
O script deve integrar o plano de migracao para a VPS quando a URA for implantada.
Nao foi alterado o modelo EF nem implantado um novo backend nesta etapa.

O backup dos tres workflows e o dump anterior do banco local estao em
`deploy/private/ura-local-20261111`, ignorado pelo controle de versao.
O dump pode conter dados pessoais e configuracoes privadas; nao compartilhar.
Hashes SHA256 dos backups foram registrados no mesmo diretorio.

`Preparar-UraLocal.py` gera o JSON privado usando as referencias de credenciais do
UraIA original. O JSON nao contem chaves descriptografadas. Na VPS sera necessario
conferir/remapear credenciais, instancia e webhook antes de publicar.

As respostas intermediarias de Atestados e Documentos foram removidas a pedido
do usuario; o backup privado preserva a versao anterior a essa reversao.

## Aviso de cancelamento

`Adicionar-AvisoCancelamento.py` aplica o aviso sobre uma exportacao recente do
rascunho. `SalvarAssuntoComAviso.sql` identifica a transicao de triagem para
atestados/documentos com bloqueio da linha durante a atualizacao. Somente essa
transicao passa por `Informar como cancelar`; mensagens seguintes de um processo
com assunto definido seguem diretamente para o encaminhamento, sem repetir o aviso.
O texto informa os comandos cancelar, sair, inicio ou voltar. O envio esta
habilitado; a montagem nao executa mensagens nem publica o fluxo.

Depois do envio, `Retomar após aviso` restaura os dados do processo para o no
`Montar encaminhamento`. Falhas de envio interrompem o ramo. Como o assunto ja
foi salvo, uma falha exige retomar a execucao que falhou para reenviar o aviso;
nao ha fila de reenvio automatico nesta etapa.
O gerador inicial representa a base: aplicar tambem essa alteracao incremental
antes de importar uma nova geracao sobre o rascunho atual.

## Conferencia realizada e limites

- Importacao de somente um workflow, mantendo seu ID e o estado despublicado.
- Conferencia por nova exportacao: nodes, connections, settings e estado ativo dos
  fluxos Atestados Whatsapp e VerificarDocs permaneceram identicos ao backup.
- Conferencia visual dos nos no editor e salvamento do rascunho.
- Nao foram executados fluxos, chamadas OpenAI, envios WhatsApp ou testes unitarios.
- A logica de ignorar repeticoes usa o ultimo identificador por processo. Nao e um
  historico completo de idempotencia: deduplicacao duravel, retomada apos falhas e
  filas por pessoa precisam ser tratadas antes da ativacao final em producao.
- A etapa posterior deve permitir identificar intencao de arquivos sem legenda,
  quando necessario. Neste rascunho eles recebem uma pergunta de esclarecimento.
- O classificador recebe o texto da mensagem; nao recebe imagens nem campos de
  cadastro adicionais. Nao executar com dados reais sem revisar o uso da integracao.
- Formulario, dependentes, OCR de documentos e armazenamento das imagens ficam
  para as etapas seguintes, conforme escopo acordado.

Referencias oficiais:
- https://docs.n8n.io/hosting/cli-commands/
- https://docs.n8n.io/integrations/builtin/app-nodes/n8n-nodes-base.postgres/#use-query-parameters
