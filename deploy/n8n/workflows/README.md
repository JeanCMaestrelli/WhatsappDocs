# Fluxos atuais — revisão de 01/12/2026

Admissão inclui título de eleitor e certificado militar condicional. Aplicar a migração `12-titulo-reservista.sql` antes de importar em instalações existentes; consulte [as regras atuais](../admissao/TITULO-RESERVISTA.md). A revisão também corrige a consolidação de dados, os caminhos de mídia de atestados, o cálculo de status e a normalização de mensagens da URA. Consulte [a revisão de atestados](../README.md) para detalhes e limites de deduplicação/retomada.

Exportados do ambiente local. Os quatro arquivos estão inativos, sem credenciais, dados fixados, histórico de execução ou estado de processamento.

| Arquivo | Fluxo |
| --- | --- |
| `UraIA.json` | Entrada WhatsApp, cadastro, menu numérico, processo e encaminhamento |
| `Atestados-Whatsapp.json` | Atendimento e processamento de atestados |
| `VerificarDocs.json` | Extração dos dados de atestados |
| `Admissao-Documentos.json` | Coleta, leitura, validação e link de conferência da admissão |

## Importação em instalação nova

1. Prepare o banco da aplicação e as tabelas da URA/admissão conforme o README da raiz.
   Em bancos existentes, confira também a migração EF `20261101180000_PermitirAtestadosIncompletos` antes de habilitar o recebimento de atestados com campos ausentes.
2. Instale o community node `n8n-nodes-evolution-api` utilizado pelos nós Evolution, conforme a política da instalação.
3. Importe os quatro JSONs pelo n8n. Os IDs originais permitem preservar as chamadas entre fluxos; confira a seleção do subfluxo em cada nó Execute Workflow após importar. Se o editor gerar novos IDs, selecione os destinos correspondentes manualmente.
4. Crie as credenciais PostgreSQL, Evolution e OpenAI. O arquivo `credentials-required.json` lista o tipo exigido em cada nó, sem incluir as credenciais.
5. Associe essas credenciais aos nós. Na rede Compose, os destinos são `postgres-app:5432` (banco e usuário `whatsappdocs`) e `http://evolution:8080`; as senhas e chaves vêm da configuração privada.
6. Confira a instância WhatsApp em cada nó Evolution e os modelos selecionados nos nós OpenAI. As referências da API usam a rede Docker; ajuste para o ambiente de destino se necessário.
7. Configure `CONFERENCIA_BASE_URL` no backend com a origem acessível pelo candidato. Na VPS, use o domínio HTTPS.
8. Publique os fluxos após concluir a configuração. Aponte o webhook de produção da instância Evolution para o webhook da URA, com envio de mídia/base64 habilitado. Não use simultaneamente o webhook legado de atestados como entrada da mesma instância.

Esta pasta registra os fluxos atuais. Os scripts de preparação nas pastas vizinhas documentam alterações incrementais e podem depender de versões anteriores; não é necessário executá-los sobre esta exportação pronta.

Não importe estas versões por cima de uma instalação ativa sem backup e conferência das credenciais, dos IDs e dos endereços do ambiente.
