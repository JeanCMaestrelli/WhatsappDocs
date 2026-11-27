# Mensagens de erro da API

- Em cadastro e edição de pessoas, normalizar celulares com `Services/CelularNormalizer.cs`: DDI 55 + DDD + nove dígitos, sem pontuação. Inserir o nono dígito depois do DDD quando o número local tiver 10 dígitos. Validar obrigatoriedade e duplicidade após normalizar, antes de persistir.

- Em respostas de erro para o frontend, usar português simples e orientar o usuário sobre o que pode fazer.
- Traduzir erros do banco pelo helper `Services/DatabaseErrorMessages.cs`. Usar `PostgresException.SqlState` e `ConstraintName`, percorrendo as exceções internas do Entity Framework.
- Nunca retornar `Exception.Message`, `InnerException.Message`, stack trace, SQL, nomes de constraints ou detalhes da conexão diretamente ao usuário. Registrar a exceção técnica com `ILogger` no servidor.
- Padrões: duplicidade de celular, CPF, matrícula ou nome deve informar qual dado já foi cadastrado; campos obrigatórios devem pedir preenchimento; limites de tamanho devem pedir revisão; vínculos devem orientar a verificar os registros relacionados.
- Erros sem tradução específica devem retornar uma mensagem genérica apropriada à operação e ser registrados no servidor.
- Manter as constraints e as regras de integridade do banco; a tradução altera a mensagem, não a validação.
