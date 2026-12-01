# Ajuste da extracao de atestados no n8n

## Revisão local de 01/12/2026

`Revisar-Atestados-Ura.py` prepara, a partir de uma exportação recente, os
rascunhos de UraIA, Atestados Whatsapp e VerificarDocs. Recebe os caminhos da
exportação, da saída privada e do prompt de extração. Não importa nem publica
fluxos e não executa atendimentos.
O prompt de referência fica em `PromptExtracaoAtestados.txt`.

As correções reaplicam o cálculo determinístico de status e os parâmetros SQL,
usam a entrada compartilhada para fotos e imagens anexadas como documento e
orientam o envio de foto quando o arquivo for PDF ou outro tipo não suportado
pelo OCR de atestados. `PrepararImagemAtestado.js` realiza esse filtro antes de
chamar a IA. A duração precisa ser um inteiro positivo para o status completo.
Datas impossíveis ou fora dos formatos aceitos viram `null`; datas DD/MM/YYYY
válidas são normalizadas para YYYY-MM-DD antes do cálculo de status e do SQL.

`EntradaAtestados.js` disponibiliza `midia.mimetype` e `midia.imagem`, conserva o
JID original e normaliza o celular. `ExtrairDados.js` e os parâmetros SQL usam
essa entrada; não dependem de o nó Imagem ter sido executado. O vínculo e a
conclusão do processo passam a acontecer antes da mensagem de confirmação.
Álbuns, áudio e vídeo continuam bloqueados mesmo quando o evento contém uma
imagem ou o conteúdo estiver envelopado. O Switch mantém uma saída extra para
orientar o envio de foto nos demais tipos de mensagem, conforme o formato
`fallbackOutput: extra` do Switch V3 instalado.
Na URA, textos e comandos também são reconhecidos nos envelopes efêmeros e
view-once, mantendo `eventoOriginal` intacto para o subfluxo. Legendas de arquivos
não selecionam opções nem disparam cancelamento; a escolha exige texto.
Chamadas diretas, sem processo URA, continuam recebendo a confirmação após o
sucesso do vínculo.

A deduplicação da URA ainda guarda somente o último identificador por processo.
Reentregas fora de ordem (A, B, A) e reentregas após concluir o processo exigem um
registro durável de mensagens para idempotência completa. Essa revisão não cria
essa estrutura. Uma falha entre o INSERT e o vínculo também
exige atenção ao retomar: não reexecute a persistência inteira sem verificar o
atestado que já foi salvo.

No banco local faltava a migração existente
`20261101180000_PermitirAtestadosIncompletos`. Ela foi aplicada em 01/12/2026,
após backup privado. O teste SQL em tabelas temporárias confirmou inserção de
NULL, nomes com apóstrofo e vínculo da imagem, com rollback ao final.

As simulações isoladas cobrem o contrato dos Sets após a consulta SQL, as duas
formas de enviar imagens, o bloqueio de PDF, o status e os parâmetros SQL, sem
rede, chamadas à IA, banco ou envio de WhatsApp. A preparação dos arquivos não
confirma a importação ou a publicação no ambiente local; ambas são etapas
separadas.

As quatro versões revisadas (URA, atestados, extração e admissão) foram importadas
e publicadas no n8n local em 01/12/2026. Após reiniciar, a prontidão respondeu HTTP
200; nova exportação confirmou nós/conexões/configurações e que cada versão
ativa corresponde à versão atual. As exportações sanitizadas estão em
`workflows/`. A VPS não foi atualizada nesta revisão. Não houve execução de
atendimentos, chamada ao modelo ou envio de mensagem pelo agente; a validação
foi isolada, incluindo o motor real de extração de texto dos PDFs.

## Publicação anterior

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
Datas inválidas não recebem datas inventadas: a extração as normaliza para null.
Atestado e imagem sao inseridos em uma unica instrucao SQL atomica.
O retorno preserva `atestadoid`, `success` e `celular`.
Os horarios de recebimento usam o fuso America/Sao_Paulo no banco.
Os demais nos SQL, mensagens e conexoes nao foram alterados.

## Dependencia antes da publicacao

A estrutura enviada pelo usuario confirma que paciente, profissional, registro,
UF, CID, datas e duração eram obrigatórios na VPS naquele momento. Foi preparada a migration
`20261101180000_PermitirAtestadosIncompletos` e os tipos correspondentes no backend
passaram a aceitar null. São oito colunas alteradas; a mesma migração foi aplicada
no ambiente local durante a revisão de 01/12/2026.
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
