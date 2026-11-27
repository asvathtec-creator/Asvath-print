# apps/server: backend (Express + Prisma + Neon)

Recebe, valida e guarda os eventos de impressão enviados pelos agentes. Fase 1: sem autenticação de utilizadores (só credencial de agente).

## Pré-requisitos
Node.js ≥ 26 e um PostgreSQL: local em Docker (`npm run db:up`, recomendado em desenvolvimento) ou, no fim do projeto, o Neon (ligações agrupada e direta).

## Configuração
Variáveis no `.env` da raiz (ver `.env.example`, já com os URL locais): `DATABASE_URL` (aplicação; no Neon, a agrupada), `DIRECT_URL` (só migrações; no Neon, a direta), `DATABASE_URL_TEST` (testes de integração), `DB_ADAPTER` (opcional), `PORT`, `NODE_ENV`, `MAX_BODY_KB`, `STORE_RAW_EVENT`.

**Driver:** hosts `*.neon.tech` usam `@prisma/adapter-neon`; os restantes (ex.: PostgreSQL local) usam `@prisma/adapter-pg`. Pode forçar-se com `DB_ADAPTER=neon|pg`. O servidor **não arranca** se `DATABASE_URL` faltar ou for inválida.

## Comandos (na raiz do repositório)
| Comando | Função |
|---|---|
| `npm run db:up` / `db:down` / `db:reset` | PostgreSQL local (docker-compose) |
| `npm run db:verify` | Valida migração + camada Prisma na base de **testes** (só toca em `DATABASE_URL_TEST`) |
| `npm run db:generate` | Gera o cliente Prisma (obrigatório antes de arrancar) |
| `npm run db:migrate:deploy` | Aplica as migrações (usa `DIRECT_URL`) |
| `npm run db:studio` | Prisma Studio (ver dados) |
| `npm run server:dev` / `server:start` | Arranca o servidor |
| `npm run agent:create -- --hostname NOME --name "Descrição"` | Cria computador + agente; mostra o token **uma única vez** |
| `npm run server:test` | Testes automáticos |

## API
- `GET /health`: estado do servidor e da base de dados (`200` ok, `503` BD em erro).
- `POST /api/v1/events/print-jobs`: um evento ou lista (máx. 50). Cabeçalho `Authorization: Bearer <token>`.
  - `201` pelo menos um criado · `200` todos já recebidos · `400` validação · `401` credencial · `413` corpo grande · `500` erro interno.
  - Resposta: `{ results: [{ index, eventKey, status: created|duplicate|invalid, errors? }], summary }`.
  - O computador e o agente vêm da credencial, nunca do corpo. O `eventKey` tem de começar por `HOSTNAME:`.
- `POST /api/v1/agents/heartbeat`: atualiza `lastSeenAt`.

Erros: `{ "error": { "code", "message", "details"? } }`.

## Testes
`node --test` (ver o README da raiz). Os testes HTTP precisam do Express instalado. O de integração com PostgreSQL real corre com `npm run db:verify` e **recusa-se** a correr fora de uma base de dados claramente de teste (local, ou nome com "test"). Há também um teste estático que compara `schema.prisma` com `migration.sql`.

## Dependências (justificação)
- `express`, `helmet`: pedidos e cabeçalhos de segurança (aprovadas).
- `prisma`, `@prisma/client`: ORM e migrações (aprovadas).
- `@prisma/adapter-neon`: driver adapter para o Neon (produção), o indicado pela documentação do Neon.
- `@prisma/adapter-pg`, `pg`: driver adapter para o PostgreSQL local; o do Neon não liga a um PostgreSQL normal.
- `tsx`: o Prisma 7 gera o cliente em TypeScript; o `tsx` permite executá-lo a partir de JavaScript.
