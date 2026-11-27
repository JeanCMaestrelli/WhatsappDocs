# Convenções do frontend

- Em toda tela nova ou alterada, campos textuais de cadastro devem usar `src/components/TextInput.vue`. O padrão é converter o valor real para caixa alta em português do Brasil durante a digitação e colagem; não usar apenas `text-transform` em CSS.
- CPF, matrícula, celular e campos numéricos ficam fora da conversão para caixa alta. Usar `MaskedInput` para CPF e celular; preservar o valor original da matrícula e dos campos numéricos. Se `TextInput` for usado em uma exceção, passar `:uppercase="false"`.

- Em toda tela nova ou alterada, campos de CPF e celular devem usar `src/components/MaskedInput.vue` com `v-model` e `mask="cpf"` ou `mask="celular"`.
- O componente exibe a máscara e emite somente dígitos no `v-model`. Não implementar máscaras locais em formulários, nem enviar pontuação para a API.
- As funções compartilhadas estão em `src/utils/inputMasks.ts`. Máscaras devem aceitar digitação parcial, colagem, edição e exclusão. Celulares usam DDD + número, limitados a 11 dígitos (15 caracteres formatados). Ao colar um número brasileiro com DDI 55, removê-lo da exibição; o DDI é adicionado no envio. Não ampliar automaticamente a máscara para aceitar mais dígitos.
- Máscara é formatação, não validação. Validar obrigatoriedade, tamanho e duplicidade conforme o contrato do endpoint.
- Em cadastros de pessoa, usar `src/utils/celular.ts` para persistir celulares como `55` + DDD + nove dígitos (ex.: `5541999998888`). Para números locais de 10 dígitos, inserir o nono dígito após o DDD; adicionar o DDI 55 apenas uma vez. Validar duplicidade após normalizar. Preservar a máscara local durante a digitação.
- O cadastro de pessoa exige ao menos um celular válido; linhas adicionais vazias podem ser ignoradas. Não permitir remover a última linha de celular.
- Reutilizar os formatadores de `src/formatters.ts` para dados somente de leitura.
- Mensagens de erro devem usar português simples. Tratar respostas técnicas legadas com `src/utils/apiErrors.ts` na camada de API; nunca mostrar SQL, constraints, stack traces ou detalhes de conexão nas telas. Preservar mensagens amigáveis já traduzidas pelo backend.
