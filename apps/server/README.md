# apps/server: backend (Express + Prisma + Neon)

Recebe, valida e guarda os eventos de impressão enviados pelos agentes. Fase 1: sem autenticação de utilizadores (só credencial de agente).

## Pré-requisitos
Node.js ≥ 26, uma base de dados PostgreSQL no Neon (ligações agrupada e direta).

## Configuração
Variáveis no `.env` da raiz (ver `.env.example`): `DATABASE_URL` (agrupada), `DIRECT_URL` (direta, só migrações), `PORT`, `NODE_ENV`, `MAX_BODY_KB`, `STORE_RAW_EVENT`. O servidor **não arranca** se `DATABASE_URL` faltar ou for inválida.

## Comandos (na raiz do repositório)
| Comando | Função |
|---|---|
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
`node --test` (ver o README da raiz). Os testes HTTP precisam do Express instalado; o de integração com BD real precisa de `DATABASE_URL_TEST` (uma BD de teste, **nunca** a de produção).

## Dependências (justificação)
- `express`, `helmet`: pedidos e cabeçalhos de segurança (aprovadas).
- `prisma`, `@prisma/client`: ORM e migrações (aprovadas).
- `@prisma/adapter-neon`: o Prisma 7 exige um driver adapter; é o indicado pela documentação do Neon.
- `tsx`: o Prisma 7 gera o cliente em TypeScript; o `tsx` permite executá-lo a partir de JavaScript.
