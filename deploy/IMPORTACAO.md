# Importação da matriz para teste — 31/10/2026

## Configuração importada

- `Atestados Whatsapp` e seu subworkflow `VerificarDocs`.
- Credencial `Postgres account`: banco novo `whatsappdocs`, host `postgres-app`.
- Credencial `Evolution account`: serviço `http://evolution:8080` e chave da stack nova.
- Credencial `OpenAi account`: reaproveitada da matriz, criptografada pelo n8n novo
  com a chave própria desta instalação. Executar os fluxos utilizará essa conta.
- Extensão `n8n-nodes-evolution-api`, versão `1.0.4`, instalada no volume persistente do n8n.
- Instância Evolution `teste`, sem sessão WhatsApp copiada da matriz.
- Webhook interno de atestados configurado, recebendo evento `MESSAGES_UPSERT`
  com Base64, inicialmente desativado.

Os cinco fluxos de coleta cadastral/CEP antigos não foram importados. Eles usam
tabelas e API de outro sistema que não fazem parte desta stack.

Nenhum paciente, cadastro, imagem, execução anterior ou dado fixado (`pinData`)
foi importado. Os dois workflows estão **inativos**. Não foram enviados mensagens
nem documentos à OpenAI durante a configuração.

## Adaptações

- API: `http://host.docker.internal:5123` passou a `http://backend:8080`.
- Nós Evolution: instância `maester` passou a `teste`.
- Uma consulta antiga com `atestados_medicos` foi ajustada para `atestadosmedicos`,
  nome da tabela do projeto atual.
- IDs dos workflows e referências de credenciais foram preservados somente no
  banco novo, mantendo a chamada ao subworkflow sem depender da instalação antiga.
- Os arquivos temporários com credenciais descriptografadas foram removidos após
  a importação. As credenciais ficam armazenadas de forma criptografada no n8n.

## Acessar

- n8n: http://localhost:5680 — usar o administrador criado nesta instalação.
- Aplicação: http://localhost:8088 — a modal WhatsApp já consulta a instância nova.
- Evolution Manager: http://localhost:8089/manager — chave no arquivo privado
  `deploy/.env.whatsappdocs-teste`, variável `EVOLUTION_API_KEY`.

## Ativação posterior

1. Conferir os dois workflows no editor e suas três credenciais.
2. Publicar `VerificarDocs` e `Atestados Whatsapp`.
3. Habilitar o webhook da instância `teste` no Evolution Manager, preservando a
   URL interna que já foi configurada e o envio em Base64.
4. Conectar um número de teste pelo QR Code na aplicação. Não conectar o mesmo
   número simultaneamente à matriz e ao ambiente de teste.
5. Cadastrar uma pessoa com o celular de teste no banco novo antes de enviar um
   atestado, conforme a regra de consulta de cadastro ativo do workflow existente.

Uma execução real poderá responder ao WhatsApp e consumir a conta OpenAI
configurada. A conferência feita nesta etapa foi da importação e configuração;
o processamento completo de documentos ainda não foi executado.

### Base64 no webhook — Evolution 2.3.7

O endpoint de configuração recebe `webhook.base64` e `webhook.byEvents`.
Na consulta, os nomes retornados são `webhookBase64` e `webhookByEvents`.
O script foi ajustado para usar os campos de escrita e conferir a persistência.

Nesta versão, o processamento de mensagens carrega as opções locais de webhook
ao conectar a instância. Depois de alterar o envio de Base64 com o WhatsApp já
conectado, pode ser necessário reiniciar o serviço Evolution para recarregá-las.
O reinício interrompe brevemente a conexão e utiliza a sessão persistida.
Conferir com uma imagem nova: reexecutar uma execução antiga no n8n reutiliza
o payload anterior e não adiciona o Base64 que estava ausente.

## Reutilização na VPS

Os scripts `Prepare-N8nImport.cjs` e `Configure-EvolutionTest.cjs` registram as
transformações feitas, mas não contêm credenciais nem substituem os exports.
Para uma nova transferência, exportar os dois workflows e suas credenciais do
n8n de teste para uma área privada temporária e importar na instalação destino.
Credenciais exportadas descriptografadas devem ser tratadas como segredos e
apagadas após a importação; não publicar ou versionar esses arquivos.

Antes da importação, instalar a extensão correspondente no n8n de destino:

```bash
docker compose --env-file deploy/.env.whatsappdocs-teste -p whatsappdocs-teste -f compose.test.yml exec -T n8n sh -c 'mkdir -p /home/node/.n8n/nodes && cd /home/node/.n8n/nodes && npm install --omit=dev --ignore-scripts --no-audit --no-fund n8n-nodes-evolution-api@1.0.4'
```

Reiniciar o n8n de destino para carregar a extensão depois da instalação.
Para recriar a instalação em outra máquina, os volumes não são transferidos
automaticamente pelo Compose: copiar configuração/exports de forma separada.
