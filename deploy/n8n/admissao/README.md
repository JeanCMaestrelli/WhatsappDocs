# Admissão — documentos do titular

## Respostas de recebimento — 01/12/2026

`MontarResposta.js` fornece ao contexto somente os tipos de documentos já
recebidos na consulta e os aceitos nesta mensagem depois de `Guardar imagem e
dados` retornar o arquivo salvo. Não passa imagens ou campos pessoais do OCR
para o agente de conversa. A confirmação de recebimento vem desse estado,
nunca apenas do texto produzido pela IA ou da lista do que falta.

`FinalizarResposta.js` confirma o arquivo salvo antes de orientar o próximo
documento, responde consultas como "deu certo a CTPS?" e evita somar a instrução
da IA à mesma instrução do código. Mensagens de agradecimento ou de aguardo
podem receber somente uma resposta breve. A confirmação significa recebimento
para conferência, não aprovação do documento ou da admissão.

Teste isolado, sem rede ou mensagens: `node deploy/n8n/admissao/tests/Respostas.cjs`,
a partir da raiz do projeto. A correção também foi reproduzida com os estados
das duas execuções reportadas, sem reexecutar o fluxo nem enviar WhatsApp.
Foi publicada somente no ambiente local; a VPS não foi atualizada.

## Título e documento militar — 01/12/2026 (regra atual)

Título de eleitor obrigatório por foto ou PDF do e-Título. Certificado de reservista ou de dispensa obrigatório para sexo masculino, solicitado por último; se o sexo estiver ausente, o chatbot pergunta antes de liberar o link. Inscrição eleitoral, número e série militar são gravados em colunas e exibidos na conferência. Consulte [TITULO-RESERVISTA.md](TITULO-RESERVISTA.md) e aplique a migração 12 em instalações existentes.

## Dados complementares e dependentes — 27/11/2026

O candidato completa os dados obrigatórios do titular e declara os dependentes no formulário do link. Consulte [DADOS-COMPLEMENTARES.md](DADOS-COMPLEMENTARES.md) e a migração 11-dados-titular-dependentes.sql. Esta regra também permite completar no link dados pessoais ausentes na CTPS, mantendo nome/CPF obrigatórios para aceitar o PDF.

## CTPS Digital obrigatória — 27/11/2026

A regra atual exige identificação (CNH ou RG + CPF), comprovante de residência e Carteira de Trabalho Digital em PDF. Consulte [CTPS-DIGITAL.md](CTPS-DIGITAL.md) e aplique "10-ctps-digital.sql" antes de atualizar instalações existentes. As seções anteriores abaixo são histórico e não substituem esta regra.


## Tipos não permitidos — 17/11/2026

- Bloqueio de `albumMessage`, `audioMessage` e `videoMessage`, pelo tipo da
  Evolution ou pela propriedade correspondente no objeto de mensagem.
- Após consultar a solicitação e verificar repetição, o ramo `Tipo de mídia
  bloqueado?` orienta enviar uma foto por mensagem e aguardar confirmação.
  Não chama OCR, agente de atendimento, gravação de imagem nem geração de link.
- A entrada remove o conteúdo de imagem desses tipos antes do encaminhamento.
  O andamento e os documentos já coletados são preservados; a consulta inicial
  ainda pode criar a solicitação para um processo novo.
- Segue o bloqueio de álbuns usado em atestados. Eventos que a Evolution envie
  como fotos individuais sem identificação de álbum continuam sendo individuais;
  não foi adicionada uma janela de tempo para agrupar mensagens separadas.
- `Preparar-BloqueioMidias.py` gera o rascunho; `ResponderTipoBloqueado.js` contém
  as mensagens determinísticas. Salvo no editor local, pendente de publicação.
  Classificação conferida com entradas simuladas; sem OCR ou WhatsApp executado.
  Backup privado: `antes-bloqueio-fotos.json`.

## Releitura de documentos — 17/11/2026

- `Ler documento` usa `gpt-6.1-terra`; `Reler documento em alta resolução` usa
  `gpt-6.1-sol`, informados por `By ID` no nó OpenAI v2. Ambos mantêm
  `detail: high`. O prompt orienta examinar as duas faces, diferentes orientações,
  distinguir nome de filiação e transcrever o CPF sem completar dígitos.
- Nome ausente, CPF ausente/inválido/divergente, CNH incompleta ou falha de
  interpretação podem encaminhar para uma única segunda leitura independente.
  São no máximo duas chamadas de OCR por envio; a segunda aumenta custo e latência
  somente quando acionada. Falhas de rede na primeira chamada mantêm o tratamento
  anterior, sem chamada adicional.
- A segunda leitura recebe apenas a imagem original. Não recebe o CPF cadastrado
  nem a primeira resposta. Seu resultado completo substitui a primeira extração,
  sem combinar campos, e passa pelas mesmas validações determinísticas.
- Não há rotação ou recorte físico da imagem nesta versão. A orientação é dada
  ao modelo; detalhe alto e releitura não garantem reconhecimento correto.
- CPF divergente continua sendo rejeitado. Imagens rejeitadas não são inseridas
  em `admissao_arquivo`; o histórico de execuções do n8n pode conservar a entrada.
- `Preparar-Releitura.py` prepara o JSON individual para importar em canvas vazio.
  Backup: `admissao-antes-releitura.json` na pasta privada. Rascunho salvo no
  editor local; publicar manualmente para ativar. Nenhum OCR, mensagem ou teste
  foi executado durante a implementação.
- A troca somente do segundo modelo foi salva como rascunho local, com backup
  `admissao-antes-terra.json`. A aceitação do identificador no editor não confirma
  acesso ao modelo na conta OpenAI; isso precisa ser confirmado na execução.
  Não foi feita chamada paga para validar disponibilidade ou precisão.
- Configuração seguinte: Terra na primeira leitura (limite 1.200 tokens) e Sol
  na segunda (limite 8.192 tokens, incluindo raciocínio e saída). O limite maior
  evita restringir a releitura ao antigo orçamento de saída do GPT-4o; não
  representa consumo fixo. O Sol utiliza o raciocínio padrão da API, pois o nó
  Analyze Image instalado não expõe ajuste de esforço. Confirmar disponibilidade
  e resultado no teste manual após publicação. Backup `admissao-antes-terra-sol.json`.

Referência: [OpenAI — imagens e visão](https://developers.openai.com/api/docs/guides/images-vision).

## Link para conferência do candidato — 16/11/2026

- Formulário `/conferencia#TOKEN`, sem menu administrativo. Permite comparar as
  imagens, corrigir os dados do titular e confirmar o envio para análise interna.
- Token aleatório de 256 bits, apenas SHA-256 salvo no banco, validade de 48 horas.
  Um novo link substitui o anterior. Após confirmação ou conferência interna,
  o acesso é revogado. Token exposto somente no fragmento e no cabeçalho Bearer
  das requisições, não na URL da API nem no localStorage.
- `09-link-conferencia.sql` adiciona hash, validade e `confirmado_usuario_em`.
  Nenhum dado existente é apagado. Aplicar antes de atualizar a API.
- Confirmação do candidato guarda as correções, registra a data e encerra a coleta
  na URA. A solicitação permanece aguardando conferência interna; não é marcada
  como integrada ou aprovada. A equipe pode conferir mesmo com a coleta concluída.
- `POST /api/Admissao/{id}/link` é administrativo e retorna URL/validade. A tela
  interna possui botão para gerar e copiar o link; salvar correções antes de gerar.
- Somente `/api/Conferencia` e `/api/Conferencia/documentos/{id}` (GET) e
  `/api/Conferencia/confirmar` (POST) são usados pelo formulário. Exigem token
  válido e restringem dados e imagens à solicitação associada. Respostas sem cache;
  limitação de requisições. A confirmação valida versão e consome o acesso na
  mesma transação da gravação, sem alterar o OCR original.
- `Preparar-LinkConferencia.py` adiciona três nós ao rascunho local: condição,
  geração pela API e mensagem determinística. Somente após leitura aceita e coleta
  completa gera o link; texto comum não renova o link a cada mensagem. O candidato
  pode enviar “link” para renovação enquanto a confirmação estiver pendente.
  Não há envio nem execução na preparação. Publicar o rascunho para ativar.
- `CONFERENCIA_BASE_URL` configura a origem pública do formulário no compose;
  padrão local `http://127.0.0.1:8088` abre somente neste computador. Para celular,
  usar endereço alcançável pelo aparelho; para VPS, configurar o domínio HTTPS.
- Caddyfile preparado para servir `/conferencia` e assets sem autenticação de
  demonstração, além da API limitada por token. As demais rotas continuam com
  Basic Auth. Configuração preparada em arquivo, sem aplicar na VPS nesta etapa.
- Na VPS aplicar migração, configurar URL, atualizar imagens e recarregar Caddy
  antes de publicar o novo workflow. O n8n usa `http://backend:8080` pela rede Docker.
- O link permite acesso a documentos pessoais: quem o recebe deve guardá-lo.
  Evitar logs de cabeçalhos de autorização e definir retenção das execuções n8n,
  que já guardam imagens e agora também podem guardar a mensagem com o link.
- Dependentes e autenticação adicional do candidato ficam fora desta etapa.

Backup anterior: `deploy/private/ura-local-20261111/antes-link-conferencia.dump`.
Definição anterior: `admissao-antes-link.json`. Não compartilhar arquivos privados.

## Estrutura atual simplificada — 12/11/2026

## Conferência interna — 16/11/2026

Menu local `#admissao`: busca por pessoa/CPF/celular, filtros por situação e
integração, paginação e atualização manual. Modal mostra uma imagem por vez,
zoom/rotação, dados corrigíveis e confirmação explícita da conferência.
Formulário público por link e dependentes ficam para outra etapa.

Aplicar `08-conferencia-interna.sql` antes de subir a nova API. Adiciona
`conferido_em` e situação `conferido`. A confirmação encerra o `uraprocesso`
como concluído, preserva imagens/OCR e não altera `integrado` nem `data_integrado`.
Salvar correções mantém a coleta no estado anterior. Solicitações canceladas,
conferidas ou integradas são somente leitura. API valida campos e exige os
documentos mínimos antes da confirmação. Versão baseada em `atualizado_em` e
bloqueio transacional evitam sobrescrever alterações concorrentes do n8n.

Endpoints: `GET /api/Admissao`, `GET /api/Admissao/{id}`,
`GET /api/Admissao/{id}/documentos/{documentoId}`, `PUT /api/Admissao/{id}` e
`POST /api/Admissao/{id}/conferir`. PUT e POST recebem campos e `versao` retornada
pelo GET. Imagens são carregadas separadamente e sem cache. O celular da URA
é usado como fallback para solicitações antigas sem esse campo preenchido.

Backup anterior à alteração: `antes-conferencia-interna.dump` na pasta privada.
Esta etapa compila e atualiza somente backend/frontend locais, sem execução
de atendimentos, testes automatizados ou confirmação de documentos reais.

## Histórico das alterações de estrutura

`07-integracao-solicitacao.sql` adiciona `integrado boolean NOT NULL DEFAULT false`
e `data_integrado timestamp without time zone` nullable, seguindo atestadosmedicos.
Novas solicitações começam não integradas e sem data de integração. O fluxo de
coleta preserva esses campos; serão atualizados pela integração.

`06-celular-solicitacao.sql` acrescenta `celular varchar(20)` e preenche registros
existentes a partir do processo URA. `ConsultarSolicitacao.sql` grava/atualiza o
celular do processo em cada atendimento; a URA normaliza DDI e nono dígito.
É o contato que enviou os documentos, não um telefone lido por OCR.

- Sem view: o fluxo consulta `admissao_arquivo` diretamente, que recebe apenas
  documentos aceitos e tem restrições de completude no próprio banco.
- Removidos `admissao_solicitacao.dados_extraidos`,
  `admissao_arquivo.tipos_identificados` e `admissao_arquivo.resultado`.
- Mantidos dados em colunas na solicitação; imagem e extração individual no arquivo.
  O JSON por arquivo é necessário para recalcular a coleta e manter a origem dos dados.
- Instalação nova: `05-estrutura-atual.sql` após criar `uraprocesso`.
- `01`, `02`, `03`, `Aplicar-RegraCNH.py` e `Preparar-Colunas.py` são históricos.
  Não reaplicar sobre a estrutura simplificada.
- `04-simplificar-e-reiniciar-testes.sql` é DESTRUTIVO e exclusivo do reset local
  autorizado: trunca apenas as duas tabelas de admissão e exclui processos URA do
  tipo documentos, preservando processos de atestados. Não usar no deploy da VPS.
- Gerador incremental do workflow atual: `Preparar-Simplificacao.py`.
- Backup pré-limpeza: `deploy/private/ura-local-20261111/antes-limpeza-admissao.dump`.
- Publicação compatível confirmada e reset aplicado no PostgreSQL local em
  12/11/2026. View e três colunas removidas; tabelas de admissão vazias com IDs
  reiniciados; dois processos URA do tipo documentos excluídos. Pessoas,
  atestados e seus processos preservados. Backup adicional imediatamente antes
  do reset: `antes-reset-final-admissao.dump` na mesma pasta privada.

Os registros históricos abaixo descrevem versões anteriores, não o esquema atual.

**Regra atual (12/11/2026): RG + CPF OU CNH, sempre mais comprovante de residência.**
Somente imagens aprovadas na validação de leitura passam para a gravação.
Veja `REGRA-CNH.md` para critérios, fluxo atualizado e consulta do frontend.
Os detalhes da primeira versão abaixo registram o histórico anterior à mudança.

Criado no n8n local em 11/11/2026, workflow `Admissão - Documentos`,
ID `1e5223abbf454522b033`. A URA chama esse workflow pela saída Documentos.
Os fluxos foram publicados pelo usuário após a criação. A VPS não foi alterada.

## Atendimento mais natural — 12/11/2026

Foi salvo um novo rascunho no editor do mesmo workflow, mantendo a versão
anterior publicada e funcionando. A publicação dessa alteração foi bloqueada
pela revisão automática de aprovação e aguarda autorização do usuário.

O caminho preparado é `Montar resposta → Agente de atendimento da admissão →
Finalizar resposta ao usuário → Responder ao usuário`. O agente usa GPT-4.1-mini,
com a referência de credencial OpenAI já existente no ambiente.

- A IA recebe somente mensagem atual (com sequências numéricas longas omitidas),
  tipos de pendência, estado da coleta e orientação necessária. Não recebe fotos,
  números dos documentos extraídos, CPF do cadastro ou dados do destinatário.
- O acolhimento varia conforme saudações, dúvidas, confirmações e pedidos para
  aguardar. O código acrescenta a orientação sobre o próximo documento faltante.
- Destinatário, status e pendências vêm do fluxo/banco, nunca da saída da IA.
- Coleta completa informa aguardando conferência, sem pedir novos documentos.
- Falha da IA ou resposta fora do contrato usa a resposta determinística anterior.
- Não foi adicionada memória de conversa: o contexto é a mensagem atual e o
  andamento salvo do processo. Não houve execução de atendimento nem teste da IA.

Fontes: `PromptAtendimento.txt`, `MontarResposta.js`, `FinalizarResposta.js` e
`Adicionar-AtendimentoHumano.py`. O gerador prepara um arquivo individual para
editar no canvas; não usar importação por CLI sobre o fluxo ativo, pois essa
operação despublica o workflow. No editor, importar em canvas vazio para não
duplicar os nós e salvar somente o rascunho antes de publicar.

Backups antes/depois: `deploy/private/ura-local-20261111/`.
Imagem do rascunho: `admissao-humanizada.png`.

### Correção de mensagens redundantes

Em 12/11/2026, `FinalizarResposta.js` passou a tratar falhas de leitura e outros
avisos como uma única mensagem controlada pelo código. Quando existe orientação
necessária, não concatena a reformulação da IA com o aviso original e outro pedido
de foto. O prompt também pede acolhimento neutro nesses casos.
Exemplo: "Não consegui ler os dados dessa foto. Pode enviar uma nova foto do RG
(frente e verso, se necessário), mais nítida e sem cortes?".

A alteração foi salva somente no rascunho do editor, preservando a publicação
anterior. Não houve execução de teste ou envio de mensagem. Backups da definição
antes/depois: `admissao-before-redundancia.json` e `admissao-after-redundancia.json`
na pasta privada. Apenas o prompt do agente e o código do finalizador mudaram.

## Funcionamento

```mermaid
flowchart LR
    URA[URA: Documentos] --> Entrada[Validar entrada e consultar solicitação]
    Entrada --> Repetido{Mensagem já registrada?}
    Repetido -->|Sim| Fim[Ignorar repetição]
    Repetido -->|Não| Tipo{Imagem válida?}
    Tipo -->|Sim| OCR[Ler CPF, RG e endereço]
    OCR --> Salvar[Guardar imagem e dados extraídos]
    Salvar --> Pendencias[Recalcular documentos faltantes]
    Tipo -->|Não| Resposta[Orientar sobre o que falta]
    Pendencias --> Resposta
    Resposta --> WhatsApp[Responder pelo WhatsApp]
```

- Aceita CPF, RG e comprovante de residência em qualquer ordem, como fotos JPG,
  PNG ou WebP de até 10 MB. Arquivos PDF recebem orientação para enviar fotos.
- Um RG que apresente explicitamente CPF legível pode atender os dois documentos.
  CIN sem número de RG não tem o CPF inventado como número de RG.
- Os dados de frente e verso são consolidados por tipo de documento usando os
  últimos valores não nulos. Cada imagem conserva sua extração individual.
- CPF exige nome e CPF legíveis; RG exige nome e número legíveis; endereço exige
  logradouro, número (ou S/N explícito), bairro, cidade, UF e CEP. Complemento é
  opcional. Esses critérios verificam completude da leitura, não autenticidade.
- Extração de CPF divergente do cadastro fica registrada, mas não completa a
  pendência. A mensagem orienta conferir o documento ou procurar o responsável.
- O titular do comprovante pode ser diferente; o nome é extraído para conferência
  posterior, sem aprovação automática do documento.
- Falha de OCR mantém a imagem e um resultado de falha, sem exibir erro técnico.
- Mensagens de texto recebem orientação sobre os documentos ainda pendentes.
- A conclusão da coleta marca solicitação e processo como aguardando conferência.
  Não conclui admissão, não cria dependentes e não gera link de formulário.
- O cancelamento continua na URA. Consultas e gravações exigem processo aberto ou
  aguardando conferência; um processo cancelado não é retomado por esse subfluxo.

## Banco e fontes

`01-estrutura.sql` foi aplicado somente no PostgreSQL local da aplicação. Cria
`admissao_solicitacao` (uma por processo) e `admissao_arquivo` (imagem bytea, tipo,
dados JSONB e identificador da mensagem). A imagem nunca é incluída na resposta
ao WhatsApp. Todas as consultas usam parâmetros.

O backup anterior do banco e as exportações antes/depois estão em
`deploy/private/ura-local-20261111`, fora do controle de versão. Não compartilhar:
podem conter dados pessoais, imagens e referências de credenciais.

`Preparar-Admissao.py` gera os JSON privados a partir de uma exportação recente.
Reutiliza referências locais de credenciais PostgreSQL, OpenAI e Evolution.
Não contém chaves em texto e não publica, executa ou testa atendimentos.
O script preserva os demais ramos e substitui somente a resposta provisória de
Documentos, que informava que o fluxo de admissão ainda não estava implementado.

## Conferência e próximos passos

- A importação foi conferida por nova exportação; o fluxo existe e está conectado.
- Atestados Whatsapp, VerificarDocs e My Sub-Workflow 1 mantiveram nós, conexões,
  configurações e estado de publicação da exportação anterior.
- Nenhum teste, OCR, mensagem ou atendimento real foi executado na montagem.
- Para testar manualmente, reabra a URA antes de iniciar a escuta do webhook de
  teste. Não salve uma aba antiga sobre a nova versão importada.
- Para atendimento automático em produção, será necessário revisar e publicar
  ambos os workflows. Nada foi publicado nesta etapa.
- O formulário de conferência, correções, dependentes e link individual com prazo
  de validade serão implementados no backend/frontend posteriormente.
- A chave única impede duas cópias do mesmo arquivo/mensagem por solicitação.
  Ainda não há fila por pessoa, controle durável de reenvio das respostas nem
  deduplicação de imagens iguais enviadas com IDs diferentes. Coletas concorrentes
  devem ser tratadas antes de produção; esta versão é para montagem/teste local.
- Imagens e OCR também podem ficar no histórico de execuções do n8n: definir
  retenção desse histórico e dos arquivos junto ao plano de publicação.

Referência: https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.executeworkflow/
