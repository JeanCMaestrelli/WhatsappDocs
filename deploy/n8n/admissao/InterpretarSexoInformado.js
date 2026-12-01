const estado = $input.first().json;
const entrada = $('Entrada da admissão').first().json;
const aguardando = estado.faltantes?.length === 1 && estado.faltantes[0] === 'sexo_reservista';
const texto = entrada.texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toUpperCase();
const sexoInformado = aguardando && entrada.tipoEntrada === 'texto'
  ? ({'1':'MASCULINO','MASCULINO':'MASCULINO','HOMEM':'MASCULINO','SOU HOMEM':'MASCULINO',
      '2':'FEMININO','FEMININO':'FEMININO','MULHER':'FEMININO','SOU MULHER':'FEMININO'}[texto] ?? null) : null;
return [{json: {...estado, sexoInformado}}];
