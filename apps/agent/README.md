# apps/agent: agente Windows (Node.js + PowerShell)

Lê os eventos **Event ID 307** de `Microsoft-Windows-PrintService/Operational`, normaliza-os e envia-os por HTTPS ao backend com a credencial do agente. Sem dependências além de `@asvath/shared`.

## Requisitos
Windows 10 ou 11 · Node.js ≥ 26 · PowerShell (`powershell.exe`, incluído no Windows) · registo de impressão ativo (ver `npm run agent:check-log`).

## Configuração (`apps/agent/.env`, a partir de `.env.example`)
`AGENT_BACKEND_URL` (HTTPS; `http://localhost:3000` só para testes locais), `AGENT_TOKEN`, `AGENT_HOSTNAME` (igual ao `--hostname` do `agent:create`), `AGENT_POLL_INTERVAL_SECONDS` (30), `AGENT_INITIAL_BACKFILL_HOURS` (24), `AGENT_BATCH_SIZE` (50). O `.env` não vai para o Git.

## Comandos (na raiz do repositório)
| Comando | Função |
|---|---|
| `npm run agent:check-log` | Diz se o registo está ativo; `-- --enable` (como Administrador) ativa-o |
| `npm run agent:inspect` | Só leitura: todas as propriedades dos eventos 307 + autovalidação + relatório em `docs/private/` |
| `npm run agent:dry-run` | Lê e normaliza **sem enviar** |
| `npm run agent:start` | Ciclo contínuo (`-- --once` para um único ciclo) |
| `npm run agent:test` | Testes automáticos |

## Como funciona
1. Lê eventos novos (RecordId acima do último guardado) via `scripts/Get-PrintEvents.ps1`.
2. **Autovalida** o mapeamento (`src/eventMapping.js`, estado `NAO_VERIFICADO`) contra o próprio computador. Se for suspeito, **recusa enviar**.
3. Normaliza e envia em lotes. O ponto de leitura (`state/state.json`, escrita atómica) só avança depois da confirmação do backend.
4. Rede ou `5xx`: regista e repete no ciclo seguinte. `4xx` de validação: regista o evento como rejeitado e segue. `401/403`: regista e não avança.
5. Logs em ecrã e em `logs/agent.log` (sem tokens nem nomes de documentos).

## Segurança
O PowerShell é chamado sem shell e com argumentos separados e inteiros validados. HTTP só é aceite para `localhost`.

## Limitações da Fase 1
Sem fila persistente offline (Fase 3): se o backend estiver em baixo, o ponto de leitura fica parado e os eventos são relidos do registo do Windows no ciclo seguinte (desde que o Windows ainda os tenha). Sem arranque automático (Fase 3). Os scripts PowerShell **não foram executados** no desenvolvimento (sem Windows): por validar.
