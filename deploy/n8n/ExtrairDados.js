function extrairJson(output) {
  if (typeof output !== 'string') {
    return { erro: 'Resposta da IA fora do formato esperado' };
  }
  const jsonMatch = output.match(/({[\s\S]*})/);
  if (!jsonMatch) return { erro: 'Nenhum JSON encontrado', conteudo: output };
  try {
    const dados = JSON.parse(jsonMatch[1].trim());
    if (!dados || typeof dados !== 'object' || Array.isArray(dados)) {
      return { erro: 'JSON fora do formato esperado' };
    }
    return dados;
  } catch {
    return { erro: 'Falha ao parsear JSON', conteudo: output };
  }
}

function preenchido(valor) {
  if (valor === null || valor === undefined) return false;
  if (typeof valor !== 'string' && typeof valor !== 'number') return false;
  const texto = String(valor).trim().toLocaleLowerCase('pt-BR');
  return !['', 'null', 'undefined', 'n/a', 'na', 'não informado',
    'nao informado', 'não encontrado', 'nao encontrado', 'ilegível',
    'ilegivel', 'não identificado', 'nao identificado'].includes(texto);
}

function calcularStatus(dados) {
  // Sem o nome do paciente, o status sempre e 3.
  if (!preenchido(dados.paciente)) return 3;

  const demaisCampos = [
    dados.profissional?.nome,
    dados.profissional?.cr,
    dados.profissional?.uf,
    dados.hospital,
    dados.data_emissao,
    dados.cid,
    dados.afastamento?.inicio
  ];
  const duracao = dados.afastamento?.duracao_dias;
  const duracaoValida = preenchido(duracao)
    && Number.isFinite(Number(duracao)) && Number(duracao) > 0;

  // Com paciente identificado, qualquer campo ausente resulta em 2.
  return demaisCampos.every(preenchido) && duracaoValida ? 1 : 2;
}

const output = $input.first().json.output;
const jsonExtraido = extrairJson(output);

// Documentos rejeitados e erros de conversao seguem o caminho existente.
if (!jsonExtraido.erro && jsonExtraido.atestado !== false) {
  jsonExtraido.status = calcularStatus(jsonExtraido);
}

return {
  jsonExtraido,
  celular: $('Imagem').first().json.celular
};
