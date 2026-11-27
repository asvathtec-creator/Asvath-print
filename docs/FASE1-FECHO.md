# Fase 1 · Fecho (Marco M1)

> A Fase 1 só fecha quando **todas** as linhas abaixo estiverem comprovadas. O código e os testes automáticos foram entregues; **o M1 depende de passos que só tu podes executar** (ver `FASE1-TAREFAS-DO-UTILIZADOR.md`).

## Checklist do Marco M1

| # | Critério | Quem comprova | Estado | Prova (link, captura, resultado) |
|---|---|---|---|---|
| 1 | Monorepositório no GitHub com a estrutura acordada | Utilizador (push) | ☐ | |
| 2 | Backend no Railway com `GET /health` por HTTPS | Utilizador (deploy) | ☐ | |
| 3 | Neon configurado, migração aplicada, Prisma a gravar e a ler | Utilizador + `m1:check` | ☐ | |
| 4 | Relatório do Event ID 307 com dados reais de ≥ 1 computador | Utilizador | ☐ | |
| 5 | Agente a enviar eventos reais com credencial individual | Utilizador | ☐ | |
| 6 | Impressões reais na BD, sem duplicados | `m1:check` | ☐ | |
| 7 | Testes automáticos a passar e testes de impressão registados | Automáticos: `npm test` · Reais: utilizador | ☐ | |
| 8 | Limitações por impressora e por Windows documentadas | Utilizador | ☐ | |
| 9 | Decisão da direção para a Fase 2 | Direção | ☐ | |

## Verificação em PostgreSQL local (antes do deploy)

| Verificação | Estado | Prova |
|---|---|---|
| `npm run db:verify` (migração + `migrate diff` + integração) em PostgreSQL local | ☐ por executar | |
| Backend local + agente local gravam impressões na base de dados local | ☐ por executar | |

> Esta verificação **não fecha** nenhum critério do M1 por si só; reduz o risco antes do deploy.

## Resultado automático (`npm run m1:check`)

<!-- M1CHECK:START -->
Ainda não executado.
<!-- M1CHECK:END -->

## Limitações observadas

(preencher a partir de `fase1-validacao-eventos.md` e `fase1-testes-impressao.md`)

## Decisão da direção

☐ Aprovado o avanço para a Fase 2   ☐ Não aprovado (motivo): ____________

Data: ____________   Assinatura: ____________
