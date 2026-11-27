# Conexão do WhatsApp

A integração usa uma instância existente da Evolution API. A chave fica apenas no backend.

Configurar pelo User Secrets do projeto ou pelas variáveis de ambiente:

```text
Evolution__BaseUrl=http://localhost:8080
Evolution__InstanceName=maester
Evolution__ApiKey=<chave da sua Evolution API>
```

Não salvar a chave em arquivos versionados nem em variáveis VITE. Reiniciar a API após configurar variáveis de ambiente.

Rotas locais: `GET /api/WhatsApp/status` e `POST /api/WhatsApp/conectar`. Elas consultam, respectivamente, `GET /instance/connectionState/{instance}` e `GET /instance/connect/{instance}` com o header `apikey` no servidor.

Referência: https://github.com/EvolutionAPI/evolution-api/blob/main/src/api/routes/instance.router.ts

O frontend verifica o status a cada 5 segundos com a modal aberta e 30 segundos com ela fechada. Só solicita QR Code com a modal aberta, ao conectar ou renovar; não cria nem reinicia instâncias. O QR Code é descartado ao fechar a modal e renovado após 45 segundos enquanto aguarda a leitura.

`POST /api/WhatsApp/desconectar` chama `DELETE /instance/logout/{instance}` após confirmação na modal. A instância é preservada. Após desconectar, o polling continua consultando apenas o status; um novo QR Code depende de clicar em Conectar WhatsApp.
