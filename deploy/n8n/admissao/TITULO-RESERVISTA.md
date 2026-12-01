# Título de eleitor e documento militar — 01/12/2026

## Coleta

Além de CNH OU RG + CPF, comprovante de residência e CTPS Digital, a coleta exige título de eleitor. Aceita foto do título físico e PDF com texto exportado pelo e-Título, até 10 MB. Guarda `titulo_eleitor` como string de 12 dígitos, preservando zeros iniciais. Zona, seção, QR Code e código de validação não são coletados.

Depois desses documentos, solicita o certificado de reservista ou de dispensa de incorporação para sexo MASCULINO. Extrai `reservista_numero` do campo Nº/NÚMERO e `reservista_serie` do campo SÉRIE. O RA e o número de um certificado substituído não substituem o número atual. O documento militar é recebido por foto; número e série precisam estar legíveis. Pode receber um certificado válido antes, mas só o solicita como última etapa.

O sexo vem do campo explicitamente escrito nos documentos ou de resposta explícita da pessoa. Não é inferido pelo nome, fotografia ou posse de certificado. Se não houver MASCULINO/FEMININO identificado ao finalizar os documentos iniciais, o chatbot pergunta `1 - Masculino / 2 - Feminino`. Essa resposta é reconhecida apenas nessa etapa. Masculino abre a pendência militar; feminino permite seguir para a conferência. A pergunta é determinística e não chama o agente de conversa.

Essas são as regras de coleta definidas para este projeto; o fluxo não decide admissão, situação eleitoral/militar ou autenticidade documental.

## Leitura e validação

- Fotos usam o OCR existente com uma segunda leitura condicional independente.
- PDFs usam somente o texto da primeira página, com identificação de CTPS ou título; não são enviados ao modelo. PDF sem texto ou não reconhecido pede reenvio do original ou foto do título físico. Não há leitura de QR Code ou consulta de situação no TSE.
- O título exige nome e inscrição legíveis; o certificado exige nome, número e série legíveis. O nome é comparado com o documento de identificação/CTPS já aceito, ou com o nome do cadastro quando esses documentos ainda não chegaram. A comparação desconsidera acentos, caixa, pontuação e espaços. Abreviações ou nomes divergentes exigem revisão do cadastro/documento; não são completados automaticamente.
- A validação da inscrição confere formato de 12 dígitos e rejeita sequência repetida. Não consulta situação eleitoral nem calcula autenticidade por dígitos verificadores.
- Somente arquivos aceitos são inseridos em `admissao_arquivo`; o banco reforça os campos mínimos e os formatos permitidos. Os arquivos originais são mantidos.

## Banco, API e telas

Aplicar `12-titulo-reservista.sql` antes de atualizar API e workflow em instalação existente. O script acrescenta as três colunas e a função `admissao_documentos_faltantes`, usada para manter a ordem e as exigências em um único lugar. `05-estrutura-atual.sql` inclui a mesma estrutura para instalações novas.

Coletas ainda abertas sem os novos documentos voltam a aguardar documentos e têm links anteriores invalidados. Confirmadas pelo candidato, conferidas, integradas e canceladas são preservadas. Não há exclusão de dados.

API e formulário exibem a inscrição, número e série e permitem correção. Novas gerações de link e confirmações exigem os documentos conforme o sexo informado. Se o candidato alterar o sexo para masculino na conferência sem certificado recebido, a API orienta completar a coleta pelo atendimento. A conferência interna de coletas já confirmadas pela regra anterior continua permitida.

A gravação de arquivo bloqueia primeiro o processo e depois a solicitação, na mesma ordem da API, e não aceita solicitações confirmadas, conferidas ou integradas. Um novo arquivo aceito invalida o link anterior e atualiza a versão da solicitação; o fluxo pode gerar o novo link após recalcular a coleta. Ao reenviar título ou certificado militar, os números são atualizados quando ainda correspondem ao OCR anterior; valores diferentes, corrigidos na conferência, são preservados. Reprocessar um arquivo antigo não substitui os números de um arquivo posterior.

Na revisão de 01/12/2026 essa consolidação foi estendida aos demais campos extraídos, inclusive endereço. `SalvarArquivo.sql` compara a projeção OCR anterior e a nova na mesma operação da imagem; substitui apenas valores que continuam iguais ao OCR anterior. Correções humanas, inclusive um campo apagado para NULL, são preservadas. Um novo comprovante pode corrigir endereço e limpar complemento quando ainda vierem do OCR. `AtualizarPendencias.sql` recalcula somente estado, link e versão, sem reconstruir os campos pessoais. A consulta inicial preenche celular apenas quando ausente. As três consultas recusam processos cancelados/concluídos e solicitações confirmadas/conferidas/integradas.

As simulações SQL usam tabelas temporárias e rollback. Elas verificam as regras e os bloqueios em operações isoladas; ainda não há fila por pessoa nem garantia completa de deduplicação/retomada entre vários nós ou mensagens simultâneas.

## Atualização do workflow

`Preparar-TituloReservista.py ORIGEM.json DESTINO.json` recebe exportação do n8n e gera apenas `Admissão - Documentos`, preservando as referências de credenciais. O destino privado não deve ser versionado. O preparador incorpora o helper `ValidarDocumentosAdicionais.js` aos interpretadores de fotos e PDF.

Depois da migração e atualização da API, importar esse fluxo, publicá-lo e reiniciar o n8n para ativar a publicação feita pela CLI. O preparador não executa atendimentos ou envia mensagens.

Backups locais anteriores: `deploy/private/titulo-20261201/antes-titulo-reservista.dump` e `antes-fluxos.json`. Exemplos pessoais enviados para análise permanecem fora do Git.
