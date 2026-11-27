# ASVATH Print Monitor

Sistema centralizado, em cloud, para monitorizar os trabalhos de impressão feitos nos computadores Windows da ASVATH.

> **Estado:** Fase 1 com o código e os testes automáticos escritos. **Nada foi ainda executado em Windows, no Neon ou no Railway.** O Marco M1 só fecha depois de seguires [`docs/FASE1-TAREFAS-DO-UTILIZADOR.md`](docs/FASE1-TAREFAS-DO-UTILIZADOR.md).

## Arquitetura (fluxo principal)

```
Computadores Windows → Agente (Node.js + PowerShell) → HTTPS → Backend (Railway) → Neon PostgreSQL
```

### Limites da monitorização

O sistema acompanha apenas trabalhos enviados através do sistema de impressão do Windows. Cópias e digitalizações feitas no painel físico das multifunções não fazem parte do âmbito.

## Estrutura

| Pasta | Conteúdo | Estado |
|---|---|---|
| `apps/server` | Backend (Node.js + Express + Prisma) | Fase 1 |
| `apps/agent` | Agente Windows (Node.js + PowerShell) | Fase 1 |
| `apps/web` | Dashboard (Angular + Angular Material) | Fase 2 (vazio) |
| `apps/mobile` | Aplicação móvel (Ionic + Angular) | Fase 2 (vazio) |
| `shared` | Constantes e esquema do evento partilhados | Fase 1 |
| `docs` | Relatórios e decisões | Todas |

## Pré-requisitos

- Windows 10 ou 11 (agente) e PowerShell
- Node.js 26 ou superior (`node -v`)
- Git
- Conta no GitHub, Railway e Neon (a partir do Passo 1.2)

## Como começar

```powershell
git clone https://github.com/asvathtec-creator/Asvath-print.git
cd Asvath-print
npm install
npm test
```

O guia completo (Neon, Railway, agente, testes reais) está em [`docs/FASE1-TAREFAS-DO-UTILIZADOR.md`](docs/FASE1-TAREFAS-DO-UTILIZADOR.md).

## Scripts (na raiz)

| Comando | O que faz |
|---|---|
| `npm test` | Todos os testes automáticos |
| `npm run db:generate` | Gera o cliente Prisma |
| `npm run db:migrate:deploy` | Aplica as migrações no Neon (ligação direta) |
| `npm run db:studio` | Prisma Studio |
| `npm run server:dev` / `server:start` / `server:test` | Backend |
| `npm run agent:create -- --hostname NOME --name "Descrição"` | Cria computador e agente; mostra o token uma vez |
| `npm run agent:check-log` | Verifica/ativa o registo de impressão do Windows |
| `npm run agent:inspect` | Mostra todas as propriedades do evento 307 e grava relatório |
| `npm run agent:dry-run` | Lê e normaliza sem enviar |
| `npm run agent:start` | Arranca o agente |
| `npm run m1:check` | Verifica os critérios técnicos do Marco M1 |

## Dependências (justificação)

| Pacote | Onde | Porquê |
|---|---|---|
| `express`, `helmet` | server | Aprovadas na stack |
| `prisma`, `@prisma/client` | server | Aprovadas (ORM e migrações) |
| `@prisma/adapter-neon` | server | Prisma 7 exige driver adapter; é o indicado pelo Neon |
| `tsx` | raiz e server | Executa o cliente Prisma 7 (gerado em TypeScript) a partir de JavaScript |

Sem `zod` (validação própria em `shared/`) e sem `dotenv` (usa-se `process.loadEnvFile`). Decisões completas em [`docs/decisoes-fase1.md`](docs/decisoes-fase1.md).

## Configuração e segredos

- Copiar `.env.example` para `.env` e preencher. O `.env` **nunca** vai para o Git.
- Nenhum token, palavra-passe ou ligação à base de dados deve aparecer no código ou no repositório.

## Convenções

- **Ramos:** `main` (estável), `feat/...`, `fix/...`, `docs/...`, `chore/...`.
- **Commits:** `tipo(âmbito): descrição curta`, por exemplo `feat(server): adicionar endpoint de eventos`.

## Fases

1. **Fase 1:** fundação, infraestrutura e monitorização (esta).
2. **Fase 2:** dashboard, aplicação móvel e autenticação.
3. **Fase 3:** notificações push, fila offline e arranque automático.
