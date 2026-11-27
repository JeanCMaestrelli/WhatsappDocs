const resposta = $input.first().json;
let classificacao = {};
try {
  const texto = (resposta.output ?? []).flatMap(item => item.content ?? [])
    .filter(item => typeof item.text === 'string').map(item => item.text).join('\n');
  const json = texto.match(/\{[\s\S]*\}/)?.[0];
  if (json) classificacao = JSON.parse(json);
} catch { /* Resposta fora do contrato exige esclarecimento, sem inventar intencao. */ }
const intencao = ['atestados', 'documentos'].includes(classificacao.intencao)
  && typeof classificacao.confianca === 'number' && classificacao.confianca >= 0.8 && classificacao.confianca <= 1
  ? classificacao.intencao : 'triagem';
const respostaTriagem = intencao === 'triagem' && typeof classificacao.resposta === 'string'
  ? classificacao.resposta.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, 350) : '';
return [{ json: { intencao, respostaTriagem } }];
