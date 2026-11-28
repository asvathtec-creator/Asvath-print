# Decisões técnicas da Fase 1

| # | Decisão | Motivo |
|---|---|---|
| 1 | **Prisma 7** (`@prisma/client`, `prisma` e `@prisma/adapter-neon` fixados em `^7`). | Em Novembro de 2026 a etiqueta `latest` do pacote `prisma` aponta para um pré-lançamento do Prisma 8 (indicado na documentação do Neon). |
| 2 | URL da migração em `prisma.config.ts` (`DIRECT_URL`); `schema.prisma` sem `url` nem `directUrl`. | No Prisma 7 o `datasource` já não aceita `url`/`directUrl` no schema (documentação do Neon e do Prisma). |
| 3 | Em produção (Neon) a aplicação usa `DATABASE_URL` (agrupada) com `@prisma/adapter-neon`; em local usa `@prisma/adapter-pg` (ver 19). | É o padrão da guia atual do Neon para Prisma 7. |
| 4 | Variáveis: `DATABASE_URL` (agrupada) e `DIRECT_URL` (direta). | Os nomes pedidos no prompt. A guia do Neon usa `DATABASE_URL_UNPOOLED` para a direta; aqui mantém-se `DIRECT_URL`. |
| 5 | Cliente Prisma gerado em `apps/server/src/generated/prisma` (TypeScript, ignorado pelo Git) e executado com `tsx`. | O gerador `prisma-client` produz TypeScript. O `tsx` evita depender do suporte do Node a TypeScript nos ficheiros gerados. Alternativa a validar: executar com `node` simples. |
| 6 | **Sem `railway.json`/`railway.toml`.** Build, pre-deploy, arranque e healthcheck configurados no painel do Railway. | A documentação do Railway indica que a Config as Code está descontinuada e que serviços novos já não a podem usar. O Infrastructure as Code (`.railway/railway.ts`) é gerido pela CLI e está marcado como experimental; não foi usado. |
| 7 | `RAILPACK_NODE_VERSION=26` no Railway. | O Railway resolve a versão do Node de forma própria; um fórum recente mostra o `engines.node` a não bastar. Fixar por variável é o caminho documentado. |
| 8 | Validação de eventos escrita à mão em `shared/` (sem `zod`). | Zero dependências, partilhada entre agente e backend e executável aqui. Cobre campos, tipos, limites, datas ISO 8601 reais (rejeita 31 de fevereiro) e campos desconhecidos. |
| 9 | Sem `dotenv`: usa-se `process.loadEnvFile` do Node. | Menos uma dependência. |
| 10 | `eventKey = HOSTNAME:RECORDID:SEGUNDOS`. | O RecordId reinicia se o registo for limpo; o tempo do evento evita colisões. O backend só aceita chaves que comecem pelo hostname do agente autenticado (um agente não ocupa chaves de outro). |
| 11 | Hash do token: SHA-256 com `timingSafeEqual`; procura por hash único. | O token tem 256 bits aleatórios, por isso não precisa de sal nem de hash lento. |
| 12 | `sizeBytes` é `BigInt`. | Trabalhos de grande formato (gráfica) podem ultrapassar 2 GB. |
| 13 | Lote com resultado por evento: `201` (≥1 criado), `200` (só duplicados), `400` (todos inválidos). Lote misto: válidos gravados, inválidos assinalados. | Permite ao agente avançar sem ficar preso a um evento mau. |
| 14 | Evento sem nome de documento é enviado como "(documento sem nome)". | `documentName` é obrigatório no modelo. É um texto explícito, não um nome inventado. Evento sem impressora é rejeitado localmente e registado. |
| 15 | Primeira execução do agente envia as últimas 24 h (`AGENT_INITIAL_BACKFILL_HOURS`). | Para as impressões de teste feitas antes de arrancar o agente chegarem à BD. `0` = só eventos novos. |
| 16 | O agente RECUSA enviar se a autovalidação do mapeamento falhar nos campos obrigatórios. | Evita gravar dados trocados. |
| 17 | `rawEvent` desligado por omissão nos dois lados (`AGENT_SEND_RAW_EVENT`, `STORE_RAW_EVENT`). | Só para validação; exige decisão explícita. |
| 18 | Heartbeat implementado (`POST /api/v1/agents/heartbeat`). | Simples; atualiza `lastSeenAt`. |
| 19 | Adaptador escolhido pelo host: `*.neon.tech` → `neon`; restantes → `pg`. `DB_ADAPTER` força. | O adaptador do Neon usa o proxy WebSocket do Neon e não liga a um PostgreSQL local. O caminho do Neon continua por testar. |
| 20 | `@prisma/adapter-pg` fixado em `7.10.1` (igual ao Prisma já resolvido no lockfile) e `pg ^8`. | Evitar desalinhamento entre pacotes Prisma. O `package-lock.json` tem de ser atualizado com `npm install`. |
| 21 | **PostgreSQL local com docker-compose** (`postgres:17`), em alternativa documentada com instalação nativa (`scripts/local-db/create-local-db.sql`). | Um comando para arrancar/recomeçar, sem serviço permanente no Windows. A instalação nativa serve se o Docker Desktop não correr (precisa de WSL 2 e virtualização no Windows 10). |
| 22 | Porta exposta só em `127.0.0.1:5432`; URL com `127.0.0.1` em vez de `localhost`. | A base de dados local não fica acessível na rede; evita problemas de resolução IPv6 no Windows. As credenciais `asvath`/`asvath_dev` são só locais. |
| 23 | Duas bases locais: `asvath_print_dev` e `asvath_print_test`. | Os testes de integração não tocam nos dados de desenvolvimento. |
| 24 | `db:verify` aplica as migrações **só à base de testes** (substitui `DIRECT_URL` por `DATABASE_URL_TEST` em cada passo) e o teste de integração recusa bases que não sejam de teste. | Evita apagar ou migrar dados que não sejam de teste. |
| 25 | Teste estático `migration-consistency` (schema.prisma vs migration.sql). | Deteta desvios sem PostgreSQL. Verificado por mutação (5 alterações propositadas foram detetadas). **Não substitui** `db:verify`. |
| 26 | Neon e Railway passam para o fim do projeto (secção D do guia). Basta um projeto Neon (produção). | Pedido do utilizador: desenvolver e validar primeiro em local. |
| 27 | Mantido o commit do utilizador `aprovar scripts de instalacao do prisma e esbuild` (`allowScripts` com versões fixadas). | O npm exige aprovação explícita de scripts de instalação. As chaves têm a versão (`prisma@7.10.1`); se o Prisma subir de versão têm de ser atualizadas. |
| 28 | Caminhos de ficheiros derivados de `import.meta.url` usam sempre `fileURLToPath` (auxiliares `pathFromMeta` e `isMainModule` em `shared/src/paths.js`). Nunca `new URL(...).pathname`. | No Windows o `.pathname` dá `/C:/...` (daí `C:\C:\...`) e, em qualquer sistema, deixa `%20`/`%C3%A9` em pastas com espaços e acentos (ENOENT). Há testes de regressão com processos reais em pastas com espaços e acentos. |
| 29 | Todos os `package.json` (raiz incluída) declaram `"type": "module"`; os testes que copiam código para pastas temporárias copiam também o `package.json`. | Sem isso os `.js` só funcionam por deteção de sintaxe e falham com "Cannot use import statement outside a module" se um `package.json` ancestral (ex.: acima de `%TEMP%`) disser `commonjs`. Verificado com `TMPDIR` sob um `package.json` commonjs e com `--no-experimental-detect-module`. |
