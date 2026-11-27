# Inventario do Docker Desktop — 01/11/2026

Escopo: Docker Desktop local. Nenhuma conexao ou alteracao na VPS.
Limpeza autorizada e concluida em 01/11/2026.

## Manter o ambiente de referencia

Projeto `whatsappdocs-teste`: 7 containers em execucao e o `migrate` encerrado
com codigo 0. Manter os 8 containers, a rede `whatsappdocs-teste_app` e os volumes:

- `whatsappdocs-teste_postgres-services`
- `whatsappdocs-teste_postgres-app`
- `whatsappdocs-teste_n8n`
- `whatsappdocs-teste_evolution`
- `whatsappdocs-teste_redis`

## Containers antigos removidos

Todos estavam desligados no inventario:

| Container | Ambiente | Dados persistentes |
| --- | --- | --- |
| `n8n` | matriz antiga, projeto Compose `docker` | configuracao dentro do container; workflows no Postgres antigo |
| `evolution-whats` | matriz antiga, projeto Compose `docker` | arquivos internos e banco antigo |
| `postgres_alt` | banco do n8n/Evolution antigos | `docker_postgres_data` |
| `redis` | Redis da matriz antiga | `e2725600aadc59e29772d9f5b8d24ffbc6ae1b30c1c52315c7c16f72ffef1dc6` |
| `postgres-cadastros` | banco antigo da aplicacao | `39b9ebcfaa363e2e894b1488d68a3d0d34eaec025cf0e26415277fd143e762f1` |

Os cinco containers foram removidos sem a opcao de exclusao de volumes.
A rede `docker_default` foi removida depois de confirmar que estava sem usuarios.
Os cinco workflows antigos que nao foram migrados continuam no banco arquivado.

## Outros projetos: preservar

- `mysql-questor` e volume `mysql_data`.
- `onestoque-postgres` e volume `onestoque_data`.
- O container `nostalgic_hellman` (`redis:latest`, desligado) foi removido posteriormente,
  por autorizacao especifica do usuario. Seu volume
  `d226ffbb187d96397ccd30c349f51b5ad19f9ce8ac30398e914e51b0d2d6389f`
  foi preservado e sua existencia conferida apos a remocao.

Estarem desligados nao comprova que podem ser descartados.

## Imagens e cache

O cache de build ocupa aproximadamente 746 MB e pode ser recriado nos builds
seguintes; limpa-lo torna o proximo build mais lento. Havia quatro imagens sem
tag e sem containers, todas geradas nos builds do projeto. Suas camadas sao em
grande parte compartilhadas, entao a soma dos tamanhos nao e espaco recuperavel.

As tags `whatsappdocs-api:teste` e `jeanmaestrelli/whatsappdocs:backend-1.0.0`
apontam para a mesma imagem. O mesmo vale para as duas tags do frontend.
Essas tags nao representam duas copias completas ocupando o dobro de espaco.
As imagens Postgres, Redis, Evolution e n8n sao compartilhadas com o ambiente atual.

## Backup preparado

Diretorio local privado: `deploy/backups/legacy-docker-20261101-103638/`.
Inclui configuracao dos containers, arquivos internos do n8n/Evolution, Compose
antigo e copia fisica dos tres volumes associados aos candidatos a remocao.
Os bancos de origem estavam desligados durante a copia.

Arquivos principais:

- `n8n-state.tar` (inclui a chave necessaria para ler as credenciais antigas).
- `evolution-instances.tar`.
- Arquivos `volume-*.tar.gz` com os bancos e Redis antigos.
- `containers-private.json` com configuracoes de recuperacao.
- `SHA256SUMS.txt` com os hashes dos arquivos.

O backup contem segredos e dados pessoais: nao publicar ou versionar. Nao foi
executada uma restauracao completa. Por isso a proposta inicial preserva tambem
os volumes originais no Docker.

## Resultado da limpeza

### Limpeza adicional autorizada

Depois da autorizacao explicita do usuario, foram removidos os quatro volumes
antigos listados no inventario: `docker_postgres_data`, `39b9ebcf...`,
`e2725600...` e `d226ffbb...`. Os nomes completos permanecem nas secoes acima.
Antes da exclusao, foram conferidos os hashes SHA256 dos quatro backups,
a leitura dos arquivos TAR e a ausencia de containers associados. O Redis
`d226ffbb...` tambem foi copiado para o mesmo diretorio privado de backup.
Nao foi realizada uma restauracao completa dos bancos.

Foram removidas seis imagens sem uso: os builds `786be60c4f7e`, `dc50eb174a6e`,
`fb3bc7d06d60`, `817e0aebad5f` e as imagens base .NET ASP.NET/Runtime 8.0.

Resultado final: 7 imagens em uso, 7 volumes em uso, cache de build zerado.
Os 7 servicos de atestados, o MySQL do Questor e o PostgreSQL do Onestoque
continuam em execucao. O `migrate` permanece encerrado com codigo 0.
Os backups locais foram mantidos. A VPS nao foi alterada.

### Primeira etapa (antes da limpeza adicional)

- Identidades dos containers e hashes dos backups conferidos antes da remocao.
- Cinco containers antigos e a rede `docker_default` removidos.
- Cache de build limpo: Docker informou 766,9 MB recuperados; cache final de 0 B.
- Todos os 11 volumes preservados, incluindo os tres volumes antigos.
- Os 7 servicos do projeto `whatsappdocs-teste` continuam em execucao;
  `migrate` permanece encerrado com codigo 0.
- `mysql-questor` e `onestoque-postgres` foram preservados. O Redis
  `nostalgic_hellman` foi removido posteriormente conforme registrado acima.
- Nenhuma imagem foi removida explicitamente.

Nao usar limpeza global de containers ou volumes: ela incluiria recursos de outros
projetos e o container `migrate` do ambiente de referencia.
