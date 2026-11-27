// Incorporado aos nós de interpretação pelo preparador; sem bibliotecas externas.
function extrairComplementares(doc) {
  const texto = (v, max = 200) => typeof v === 'string' && v.trim() && v.trim().length <= max
    && !/^(null|n\/a|não informado|nao informado|não encontrado|nao encontrado|ilegível|ilegivel)$/i.test(v.trim()) ? v.trim().toLocaleUpperCase('pt-BR') : null;
  const normal = v => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toUpperCase();
  const enumValor = (v, valores) => valores.find(x => normal(x) === normal(v)) ?? null;
  const data = texto(doc.data_nascimento, 10);
  const partes = data?.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  const iso = partes ? `${partes[3]}-${partes[2]}-${partes[1]}` : data;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(iso ?? '') ? new Date(iso + 'T00:00:00Z') : null;
  const dataValida = date && !Number.isNaN(date.getTime()) && date.toISOString().slice(0,10) === iso
    && iso >= '1900-01-01' && date.getTime() <= Date.now();
  const sexo = {M:'MASCULINO',F:'FEMININO',MASCULINO:'MASCULINO',FEMININO:'FEMININO'}[normal(doc.sexo)] ?? null;
  const estados = ['SOLTEIRO','CASADO','SEPARADO JUDICIALMENTE','DIVORCIADO','VIÚVO','UNIÃO ESTÁVEL','OUTRO'];
  let estado = texto(doc.estado_civil,40);
  if (['SOLTEIRA','CASADA','DIVORCIADA','VIUVA'].includes(normal(estado))) estado = estado.slice(0,-1) + 'O';
  const ufs = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO EX'.split(' ');
  return { data_nascimento: dataValida ? iso : null, sexo, nacionalidade: texto(doc.nacionalidade,100),
    nome_mae: texto(doc.nome_mae), nome_pai: texto(doc.nome_pai),
    estado_civil: enumValor(estado,estados),
    grau_instrucao: enumValor(doc.grau_instrucao,['SEM INSTRUÇÃO','ENSINO FUNDAMENTAL INCOMPLETO','ENSINO FUNDAMENTAL COMPLETO','ENSINO MÉDIO INCOMPLETO','ENSINO MÉDIO COMPLETO','ENSINO SUPERIOR INCOMPLETO','ENSINO SUPERIOR COMPLETO','PÓS-GRADUAÇÃO','MESTRADO','DOUTORADO','OUTRO']),
    // Recebe apenas autodeclaração explicitamente escrita; nunca classifica fotos.
    raca: enumValor(doc.raca,['BRANCA','PRETA','PARDA','AMARELA','INDÍGENA']),
    cidade_nascimento: texto(doc.cidade_nascimento), uf_nascimento: enumValor(doc.uf_nascimento,ufs) };
}
