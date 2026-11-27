const base = $('Finalizar resposta ao usuário').first().json;
const retorno = $input.first().json;
const url = typeof retorno.url === 'string' && /^https?:\/\/[^/\s?#]+\/conferencia#[a-f0-9]{64}$/.test(retorno.url)
  ? retorno.url : null;
const mensagemResposta = url
  ? 'Recebemos seus documentos! Confira os dados e corrija o que for necessário neste link individual:\n\n' + url
    + '\n\nEle vale por 48 horas. Depois de confirmar, seus dados seguirão para análise da equipe. Não compartilhe este link.'
  : 'Recebemos seus documentos, mas não consegui gerar o link de conferência agora. Envie a palavra “link” para tentar novamente ou fale com o atendimento.';
return [{ json: { ...base, mensagemResposta } }];
