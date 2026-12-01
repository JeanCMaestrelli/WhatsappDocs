# Checkpoint 1.2.0 — 01/12/2026

## Conteúdo

- CTPS Digital em PDF, dados complementares do titular e dependentes na conferência.
- Título de eleitor obrigatório e certificado militar para sexo masculino, solicitado por último.
- Confirmação de documentos recebidos baseada na gravação e consulta, sem repetir a orientação.
- Preservação de correções humanas nos reenvios, proteção de solicitações encerradas e ajustes de atestados/URA.
- Alternância das opções de dependentes e rolagem integral das fotos após rotação/zoom.

Imagens: `jeanmaestrelli/whatsappdocs:frontend-1.2.0` e `backend-1.2.0`.

- Frontend: `sha256:12be2e51c92b5781a08f7fc827d3ddf7f3dc005aeffa69fe7869bd70387fb16c`.
- Backend: `sha256:5b6f1adeb1392e845f7aaf9ee64928a528d598a00eda966a650e545f47623c39`.

## Publicação

`Prepare-Release-1.2.0.py` recebe exportações local/VPS e prepara um payload
privado. Mantém as credenciais existentes da VPS, limpa dados fixados/estado
local e reúne as migrações 10, 11 e 12 em uma transação. Recusa credenciais
ausentes ou ambíguas. Nunca copiar credenciais locais ou documentos de teste.

`Deploy-Release-1.2.0.sh` aplica o payload em `/opt/whatsappdocs`, com backup dos
bancos, workflows e configurações; pausa a entrada, aguarda execuções, atualiza
banco/aplicações/fluxos e confere a preservação das contagens antes de reativar.
Não executa limpeza de dados. Mantém a conferência em `https://whatsdocs.sfwi.com.br`.

Em caso de falha, verificar o backup e o ponto de parada informado. Não reativar
o webhook nem restaurar banco automaticamente sobre dados novos. As mudanças
de estrutura são aditivas, mas restaurar a lógica antiga exige avaliar as coletas
abertas e os novos documentos antes de importar os workflows anteriores.

O checkpoint de código não inclui `.env`, chaves, credenciais, sessões,
documentos, bancos nem backups. Validações isoladas não substituem um atendimento
real após o deploy. Deduplicação completa e fila por pessoa continuam como
melhorias de operação descritas nos READMEs dos fluxos.
