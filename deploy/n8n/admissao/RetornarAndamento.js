// A pergunta de sexo pode sair diretamente da mensagem determinística,
// enquanto a coleta completa pode acrescentar o link depois do acolhimento.
if ($('Montar mensagem com link').isExecuted) return $('Montar mensagem com link').all();
if ($('Finalizar resposta ao usuário').isExecuted) return $('Finalizar resposta ao usuário').all();
return $('Montar resposta').all();
