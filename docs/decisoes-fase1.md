# Decisões técnicas da Fase 1

| # | Decisão | Motivo |
|---|---|---|
| 1 | **Prisma 7** (`@prisma/client`, `prisma` e `@prisma/adapter-neon` fixados em `^7`). | Em Novembro de 2026 a etiqueta `latest` do pacote `prisma` aponta para um pré-lançamento do Prisma 8 (indicado na documentação do Neon). |
| 2 | URL da migração em `prisma.config.ts` (`DIRECT_URL`); `schema.prisma` sem `url` nem `directUrl`. | No Prisma 7 o `datasource` já não aceita `url`/`directUrl` no schema (documentação do Neon e do Prisma). |
| 3 | Aplicação usa `DATABASE_URL` (agrupada) com o adaptador `@prisma/adapter-neon`. | É o padrão da guia atual do Neon para Prisma 7. |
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
