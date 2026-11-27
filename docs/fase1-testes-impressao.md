# Fase 1 · Testes de impressão reais (plano e registo)

> **Nenhum teste foi executado.** Todos os estados estão "por executar". Um teste só passa a "aprovado" com o resultado real preenchido por ti.

**Dois ambientes:** (1) **local** (backend em `http://localhost:3000` e PostgreSQL local, no teu computador; guia, secção C) para ensaiar os cenários 1 a 10; (2) **produção** (Railway + Neon, impressoras reais da empresa; guia, secção D), onde os cenários têm de ser repetidos e onde se faz o 11. **O M1 só conta com o registo em produção.** Na tabela de registo, indica o ambiente nas observações.

Pré-requisitos (produção): backend no Railway com `GET /health` ok · agente criado (`agent:create`) e configurado · mapeamento do evento 307 validado (ver `fase1-validacao-eventos.md`) · `npm run agent:start` a correr no computador.

Como confirmar um registo (Neon → SQL Editor, ou `scripts/local-db/ultimas-impressoes.sql` na base local):

```sql
SELECT j."printedAt", c."hostname", p."name" AS impressora, j."documentName", j."windowsUser", j."pages", j."copies", j."sizeBytes"
FROM "PrintJob" j
JOIN "Computer" c ON c."id" = j."computerId"
JOIN "Printer"  p ON p."id" = j."printerId"
ORDER BY j."printedAt" DESC
LIMIT 20;
```

## Plano

| # | Cenário | Como executar | Resultado esperado | Estado |
|---|---|---|---|---|
| 1 | 1 documento de 1 página | Imprimir um documento de 1 página. Esperar um ciclo (até 30 s). | 1 registo na BD | por executar |
| 2 | Documento com várias páginas | Imprimir um PDF de 5 páginas. | `pages` correto, se o evento fornecer | por executar |
| 3 | Várias cópias | Imprimir com 3 cópias. | Registo conforme o evento; `copies` pode vir nulo | por executar |
| 4 | Segunda impressora (outra marca/modelo) | Imprimir noutra impressora. | Impressora criada e associada ao computador | por executar |
| 5 | Outro utilizador Windows | Iniciar sessão com outro utilizador e imprimir. | `windowsUser` correto, se disponível | por executar |
| 6 | Reiniciar o agente a meio | Imprimir; Ctrl+C no agente; imprimir mais; `npm run agent:start`. | Sem perda e sem duplicados | por executar |
| 7 | Reenviar o mesmo evento | Parar o agente; no `apps/agent/state/state.json` baixar `lastRecordId` em 1 ou 2; arrancar. | Log com `duplicate`; nº de registos na BD igual | por executar |
| 8 | Token inválido / agente inativo | (a) Alterar o último carácter do `AGENT_TOKEN`; (b) `UPDATE "Agent" SET "active"=false WHERE ...`, e repor depois. | `401`; log "credencial recusada"; nenhum registo novo | por executar |
| 9 | Payload inválido | Enviar `{"eventKey":"PC:1:1"}` com `curl.exe` (guia, passo 14). | `400` com mensagem clara; nenhum registo | por executar |
| 10 | Backend indisponível durante uma impressão | Desligar a rede; imprimir; religar. | Erro em log; enviado no ciclo seguinte, sem duplicar | por executar |
| 11 | Windows 10 e Windows 11 | Repetir 1 e 6 em cada versão. | Comportamento registado em cada um | por executar |

## Registo (uma linha por execução)

| # | Data | Computador | Versão do Windows | Impressora | Resultado (aprovado / falhou / parcial) | Observações |
|---|---|---|---|---|---|---|
| 1 | | | | | | |
| 2 | | | | | | |
| 3 | | | | | | |
| 4 | | | | | | |
| 5 | | | | | | |
| 6 | | | | | | |
| 7 | | | | | | |
| 8 | | | | | | |
| 9 | | | | | | |
| 10 | | | | | | |
| 11 (Win 10) | | | | | | |
| 11 (Win 11) | | | | | | |

## Limitações por impressora e por Windows

| Impressora / versão do Windows | O que não foi possível registar | Nota |
|---|---|---|
| | | |
