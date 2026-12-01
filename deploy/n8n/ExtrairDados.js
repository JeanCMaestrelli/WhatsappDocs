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

function normalizarData(valor) {
  if (typeof valor !== 'string') return null;
  const texto = valor.trim();
  const partes = texto.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  const iso = partes ? `${partes[3]}-${partes[2]}-${partes[1]}` : texto;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || Number(iso.slice(0, 4)) < 1) return null;
  const data = new Date(iso + 'T00:00:00Z');
  return !Number.isNaN(data.getTime()) && data.toISOString().slice(0, 10) === iso ? iso : null;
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
    && Number.isInteger(Number(duracao)) && Number(duracao) > 0;

  // Com paciente identificado, qualquer campo ausente resulta em 2.
  return demaisCampos.every(preenchido) && duracaoValida ? 1 : 2;
}

const output = $input.first().json.output;
const jsonExtraido = extrairJson(output);

// Documentos rejeitados e erros de conversao seguem o caminho existente.
if (!jsonExtraido.erro && jsonExtraido.atestado !== false) {
  jsonExtraido.data_emissao = normalizarData(jsonExtraido.data_emissao);
  if (jsonExtraido.afastamento && typeof jsonExtraido.afastamento === 'object' && !Array.isArray(jsonExtraido.afastamento)) {
    jsonExtraido.afastamento.inicio = normalizarData(jsonExtraido.afastamento.inicio);
  }
  jsonExtraido.status = calcularStatus(jsonExtraido);
}

return {
  jsonExtraido,
  celular: $('Entrada da mensagem').first().json.celular
};
