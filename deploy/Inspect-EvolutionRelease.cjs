// Executar no container Evolution; nunca imprime a chave da API.
const fs = require('node:fs');
async function main() {
  const [mode, instance, target] = process.argv.slice(2);
  if (!['inspect','pause','activate','restore'].includes(mode) || !instance) throw new Error('Parâmetros inválidos.');
  const key = process.env.AUTHENTICATION_API_KEY;
  if (!key) throw new Error('Credencial Evolution ausente.');
  const request = async (route, body) => {
    const r = await fetch('http://127.0.0.1:8080'+route, {
      method: body ? 'POST' : 'GET', headers: {apikey:key,'Content-Type':'application/json'},
      ...(body ? {body:JSON.stringify(body)} : {}), signal:AbortSignal.timeout(15000),
    });
    if (!r.ok) throw new Error('Evolution HTTP '+r.status);
    return r.json();
  };
  const suffix = encodeURIComponent(instance);
  const backup = '/tmp/whatsappdocs-release-webhook.json';
  if (mode === 'inspect') {
    const saved = await request('/webhook/find/'+suffix);
    fs.writeFileSync(backup, JSON.stringify(saved), {mode:0o600});
    const state = await request('/instance/connectionState/'+suffix);
    console.log(JSON.stringify({instance,state:state.instance?.state,enabled:saved.enabled,url:saved.url,base64:saved.webhookBase64}));
    return;
  }
  const saved = mode === 'restore' ? JSON.parse(fs.readFileSync(backup,'utf8')) : await request('/webhook/find/'+suffix);
  const webhook = {enabled:saved.enabled,url:saved.url,byEvents:saved.webhookByEvents??false,
    base64:saved.webhookBase64??true,events:saved.events??['MESSAGES_UPSERT']};
  if (mode === 'pause') webhook.enabled=false;
  if (mode === 'activate') {
    if (!/^http:\/\/n8n:5678\/webhook\/[a-zA-Z0-9-]+$/.test(target??'')) throw new Error('Destino do webhook inválido.');
    Object.assign(webhook,{enabled:true,url:target,base64:true,byEvents:false,events:['MESSAGES_UPSERT']});
  }
  await request('/webhook/set/'+suffix,{webhook});
  const actual=await request('/webhook/find/'+suffix);
  if (actual.enabled!==webhook.enabled || actual.url!==webhook.url || (webhook.base64 && !actual.webhookBase64)) throw new Error('Configuração não persistida.');
  console.log(JSON.stringify({enabled:actual.enabled,url:actual.url,base64:actual.webhookBase64}));
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
