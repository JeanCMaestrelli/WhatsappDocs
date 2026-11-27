# CTPS Digital — 27/11/2026

## Atualização: dados complementares e dependentes

[DADOS-COMPLEMENTARES.md](DADOS-COMPLEMENTARES.md) e a migração 11 substituem a exigência dos seis campos na aceitação do PDF: nome e CPF continuam obrigatórios; demais dados ausentes serão completados no formulário. As regras de validação e gravação de CTPS abaixo registram a primeira implementação.

## Regra inicial
A coleta exige CNH OU RG + CPF, comprovante de residência e CTPS Digital em PDF.
A CTPS é obrigatória e não substitui a identificação. Ordem de envio livre.

- Receber apenas PDF original exportado pelo aplicativo, até 10 MB; validar tipo MIME e cabeçalho %PDF-.
- Nó nativo Extract From File, operação PDF, maxPages=1. Somente texto da primeira página, sem OCR/IA para CTPS.
- Extrair exclusivamente da seção Dados Pessoais: nome civil, CPF, data de nascimento, sexo, nacionalidade e nome da mãe.
- Não usar nome do arquivo/metadados/cadastro para preencher a leitura. Não extrair salários/contratos ou usar endereço do empregador como residência.
- CPF exige checksum e correspondência com o cadastro. Todos os seis campos precisam estar identificados. Data válida, não futura e a partir de 1900.
- Formatos de texto diferentes do exportado analisado podem exigir ajuste do parser; PDFs digitalizados, com senha ou sem texto são orientados ao reenvio do PDF original.
- Guarda o PDF original somente após aceitação, em admissao_arquivo.imagem (bytea legado), com mimetype application/pdf e tipos_completos=['ctps_digital'].
- Validação confirma reconhecimento/completude e correspondência de CPF. Não verifica autenticidade nem assinatura digital.

## Banco e API
Aplicar 10-ctps-digital.sql antes do fluxo/API em instalações existentes. Instalação nova: 05-estrutura-atual.sql já contém as colunas e constraints.
Novas colunas em admissao_solicitacao: data_nascimento (date), sexo, nacionalidade, nome_mae.
Nome e CPF reutilizam colunas existentes; nenhum PIS, número, série ou UF de carteira foi criado.
Migration preserva arquivos e cadastros. Coletas abertas sem CTPS e não confirmadas voltam a aguardar documentos e seus links anteriores são invalidados. Confirmadas/conferidas/integradas não são reabertas.
Novas confirmações pela API e geração de link exigem CTPS recebida. A conferência interna de solicitações legadas já confirmadas pelo candidato sem CTPS continua permitida, sem reabrir a coleta. Conferência interna e pública exibem os novos campos e PDF, com opção de abrir em outra aba caso o navegador não incorpore PDF.

## Aplicação local
Backup privado do banco e exportação dos cinco fluxos antes da alteração: deploy/private/ctps-20261127.
Preparar-CTPS.py gera somente o fluxo Admissão - Documentos (1e5223abbf454522b033). Credenciais existentes preservadas, dados fixados de testes removidos do JSON importado.
Fluxo local importado e publicado. Outros fluxos não alterados. Banco local atualizado, frontend/backend reconstruídos.
VPS e Docker Hub não atualizados nesta tarefa. Não houve atendimento de teste, envio WhatsApp ou chamada paga de OCR/IA durante a implementação.

Fonte da operação nativa: https://github.com/n8n-io/n8n-docs/blob/main/docs/integrations/builtin/core-nodes/n8n-nodes-base.extractfromfile.md