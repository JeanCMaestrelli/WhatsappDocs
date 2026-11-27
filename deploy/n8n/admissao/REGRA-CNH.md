# Regra de documentos e gravação — 12/11/2026

**Atualização posterior: esquema simplificado sem view.** Consulte o início do
README e `05-estrutura-atual.sql`. A extração por arquivo é mantida; a cópia JSON
na solicitação e os campos de resultado/tipos identificados foram retirados do
fluxo atual. As restrições no banco garantem os campos mínimos dos documentos.
As seções sobre a view e os backups anteriores abaixo registram o histórico.

## Coleta

A identificação fica completa com **CNH** ou **RG + CPF**. Nos dois caminhos,
o comprovante de residência continua obrigatório. Uma CNH aceita não cria campos
ou arquivos fictícios de RG: a alternativa é calculada nas pendências.
Um RG que apresente CPF legível pode atender os dois tipos, quando ambos passarem
pelos critérios de leitura. A ordem do envio é livre.

Pendências:

- Sem identificação: CNH ou RG e CPF.
- Só CPF recebido: RG ou CNH.
- Só RG recebido: CPF ou CNH.
- CNH ou par RG/CPF recebido: solicitar apenas o comprovante, caso falte.
- Identificação e comprovante recebidos: aguardando conferência.

## Validação antes de gravar

`Interpretar documento` não aceita flags de validação sugeridas pela IA. O código
calcula os tipos completos e emite `validado: true` somente quando houver ao menos
um tipo reconhecido com os dados mínimos:

- CPF: nome e CPF legíveis, com dígitos verificadores válidos.
- RG: nome e número legíveis. Se houver CPF, também conferir os dígitos e o cadastro.
- CNH: nome, CPF válido, RG (DOC. IDENTIDADE) e número de registro legíveis. Falta de
  qualquer um rejeita a imagem inteira antes de gravar. RG e registro são campos distintos.
  O intervalo de tamanho do
  registro é um filtro de leitura, não uma verificação oficial da CNH.
- Comprovante: logradouro, número (ou S/N explícito), bairro, cidade, UF brasileira
  e CEP legíveis. Complemento é opcional; o titular não precisa ser o candidato.
- Quando o CPF estiver presente e o cadastro tiver CPF de 11 dígitos, os números
  precisam corresponder. CPF divergente rejeita a imagem inteira.

Essa validação verifica reconhecimento e completude dos dados, não autenticidade,
situação oficial dos documentos, validade de habilitação ou aprovação de admissão.

O ramo `Documento validado?` envia somente resultados válidos para `Guardar imagem
e dados`. Os demais seguem por `Manter pendências sem gravar imagem`, que usa o
estado anterior para orientar o reenvio. Não há acúmulo em banco de imagens
parciais de frente/verso: envie o lado que apresente os dados mínimos legíveis.
Falhas de OCR, desconhecidos, leituras incompletas e CPF divergente não inserem
imagem nem extração na tabela de arquivos. A solicitação/processo pode existir
antes de receber arquivos, pois controla o atendimento.

O próprio INSERT também exige `validado: true`, resultado `validado` e tipos
completos permitidos. As consultas de pendência usam apenas arquivos com esse
resultado e não completam um documento misturando dados de imagens rejeitadas.

## Saída do OCR

Foi corrigido o tratamento da resposta do nó Analyze Image: ele pode retornar uma
lista de blocos em vez de um objeto com content/output. O parser aceita os dois
formatos e preserva a rejeição quando não existe JSON válido. O limite de resposta
do OCR foi ajustado de 300 para 1200 tokens para comportar o JSON solicitado.
Não houve execução de OCR para testar esta alteração.

## Fonte para o frontend

`02-documentos-validos.sql` foi aplicado somente no banco local. Cria a view
`admissao_documentos_validos`, com imagens, extração, solicitação e tipos completos.
O futuro endpoint da galeria deverá ler essa view, em vez da tabela bruta.

A view também desconsidera CNH sem os quatro campos obrigatórios. Na atualização
de colunas, havia dois arquivos: o comprovante permanece aceito e a CNH sem RG
passou a exigir reenvio. Os arquivos foram preservados, sem exclusão de imagens
ou limpeza do histórico do n8n. A versão publicada anterior pode continuar gravando
pelo comportamento antigo até que o usuário publique o novo rascunho.

## Colunas da solicitação

`03-campos-solicitacao.sql` cria campos nullable para nome, CPF, RG, registro CNH,
titular do comprovante, logradouro, número, complemento, bairro, cidade, UF e CEP.
CPF, RG, CNH e CEP são textos para preservar zeros à esquerda. O JSON é mantido
como extração original; as colunas são preenchidas exclusivamente a partir dos
documentos da view. A migração recalcula a coleta existente e preserva processos
cancelados ou encerrados. Não deduz números ausentes nem usa o cadastro para
completar a leitura do documento.

`Atualizar pendências` atualiza as mesmas colunas em cada documento aceito.
`Consultar solicitação` usa a view inclusive para detectar mensagens repetidas:
um arquivo legado rejeitado não impede reenvio. O frontend deverá consumir as
colunas da solicitação e a view de imagens válidas.

## Implantação e backups

O workflow local Admissão - Documentos recebeu a alteração como rascunho salvo no
editor. A versão anterior permanece publicada. URA, Atestados Whatsapp, VerificarDocs
e My Sub-Workflow 1 não foram alterados. A VPS não foi modificada.

Para aplicar ao atendimento automático, publicar o rascunho revisado. Não houve
teste, envio de mensagens ou execução de atendimento na montagem.

Fontes: `Aplicar-RegraCNH.py`, `InterpretarOCR.js`, `PromptOCR.txt`,
`ConsultarSolicitacao.sql`, `AtualizarPendencias.sql`, `SalvarArquivo.sql`,
`MontarResposta.js`, `FinalizarResposta.js` e `PromptAtendimento.txt`.

Backups privados em `deploy/private/ura-local-20261111`: `antes-regra-cnh.dump`,
`workflows-before-cnh.json`, `workflows-before-cnh-editor.json`,
`admissao-cnh-editor.json` e `workflows-after-cnh.json`. Não compartilhar esses
arquivos: podem conter dados pessoais e referências de credenciais.

Para esta atualização: `antes-colunas-admissao.dump`,
`workflows-before-cnh-colunas.json`, `admissao-colunas-editor.json` e
`workflows-after-cnh-colunas.json`. Gerador incremental: `Preparar-Colunas.py`.
Aplicar 02 e 03 no ambiente de destino antes de publicar o rascunho. Nesta etapa
somente o ambiente local foi atualizado; nenhum atendimento foi executado.
