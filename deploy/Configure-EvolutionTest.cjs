// Executado dentro do container Evolution, que já possui sua chave no ambiente.
const fs = require('node:fs');
async function main() {
  const config = JSON.parse(fs.readFileSync('/tmp/whatsappdocs-integration.json', 'utf8'));
  const key = process.env.AUTHENTICATION_API_KEY;
  if (!key) throw new Error('Chave do Evolution não configurada.');
  async function request(route, method = 'GET', body) {
    const response = await fetch(`http://127.0.0.1:8080${route}`, {
      method, headers: { apikey: key, 'Content-Type': 'application/json' },
      ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error(`Evolution respondeu HTTP ${response.status} em ${route.split('/')[1]}.`);
    return response.json();
  }
  const instances = await request('/instance/fetchInstances');
  if (!Array.isArray(instances)) throw new Error('Resposta inesperada ao consultar instâncias.');
  if (!instances.some(item => (item.name || item.instance?.instanceName) === config.instanceName)) {
    await request('/instance/create', 'POST', {
      instanceName: config.instanceName, integration: 'WHATSAPP-BAILEYS', qrcode: false,
    });
  }
  await request(`/webhook/set/${encodeURIComponent(config.instanceName)}`, 'POST', {
    webhook: {
      enabled: false, url: config.webhookUrl, byEvents: false,
      base64: true, events: ['MESSAGES_UPSERT'],
    },
  });
  // Na escrita, a API usa base64/byEvents; a leitura retorna webhookBase64/webhookByEvents.
  const saved = await request(`/webhook/find/${encodeURIComponent(config.instanceName)}`);
  if (saved.webhookBase64 !== true) throw new Error('O Evolution não persistiu o envio de Base64.');
  console.log('Instância de teste preparada. Webhook configurado e desativado até a ativação dos workflows.');
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
