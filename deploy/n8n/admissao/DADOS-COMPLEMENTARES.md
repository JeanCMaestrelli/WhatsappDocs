# Dados complementares e dependentes — 27/11/2026

## Confirmação pelo link
Dados obrigatórios do titular: nascimento (um único campo), estado civil, celular, sexo, nome do pai, nome da mãe, grau de instrução, raça/cor, cidade e UF de nascimento. Nacionalidade permanece disponível e opcional.
Nome do pai permite declaração NÃO INFORMADO; raça/cor permite PREFIRO NÃO INFORMAR. UF de nascimento inclui EX para exterior.
Candidato deve declarar se possui dependentes. Cada dependente exige nome, CPF válido e nascimento válido. CPF deve diferir do titular e não pode se repetir na solicitação. Não são pedidos documentos de dependentes pelo WhatsApp.
Limite técnico de 50 dependentes por solicitação; não há filtro de parentesco ou idade de dependência nesta etapa.

## Preenchimento
OCR das fotos extrai complementos somente quando explicitamente escritos. Raça/cor nunca é inferida da aparência/foto, nome, nacionalidade, filiação ou naturalidade; campo ausente fica para autodeclaração no link. Naturalidade não usa UF emissora, endereço ou consulta externa.
CTPS Digital continua obrigatória, mas passa a exigir nome e CPF para aceitar o PDF; nascimento, sexo, nome da mãe e nacionalidade ausentes ficam para preenchimento posterior. Nenhuma assinatura digital é verificada por esta extração.
Campos novos ausentes são null. A consolidação preenche colunas vazias e preserva correções existentes nos campos complementares. O celular já é preenchido pelo atendimento/WhatsApp.
Não foi realizada releitura paga dos arquivos antigos: novos envios usam a extração ampliada. A CTPS já extraída continua disponível nas colunas existentes.

## Banco e segurança do link
11-dados-titular-dependentes.sql adiciona colunas escalares e admissao_dependente com FK para a solicitação. Instalações novas usam 05-estrutura-atual.sql; instalações existentes devem aplicar 10 (se ainda necessário) e 11.
A API consulta os dependentes apenas da solicitação associada ao token. O payload não aceita vínculo com outra solicitação. Titular e lista são salvos na mesma transação após verificar token, versão e estado; confirmação consome o link.
Conferência interna também exibe e permite corrigir dependentes. Solicitações antigas já confirmadas pelo candidato não são reabertas nem obrigadas retroativamente a preencher os novos campos.

## Aplicação local
Backup do banco e dos fluxos antes da alteração em deploy/private/dependentes-20261127.
Fluxo Admissão - Documentos importado e publicado no n8n local. Frontend e backend compilados/recriados; migração aplicada sem limpar dados. Outros fluxos e VPS não foram alterados.
Não foram adicionados ou executados testes de atendimento, WhatsApp, OCR ou integração durante esta implementação. Compilação concluída com os avisos preexistentes dos nomes de migrações EF.