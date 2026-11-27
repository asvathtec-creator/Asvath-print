# Fase 1 · Validação do Event ID 307 (modelo para preencher)

> Estado: **por preencher**. Nada neste ficheiro foi verificado em computadores reais.
> O mapeamento em `apps/agent/src/eventMapping.js` está marcado `NAO_VERIFICADO` até este relatório estar preenchido com dados reais.

## Como preencher

1. No computador: `npm run agent:check-log` (o registo tem de estar **Ativo**; se não, `npm run agent:check-log -- --enable` como Administrador).
2. Imprimir um documento de teste.
3. `npm run agent:inspect` (grava o relatório JSON em `docs/private/`, que **não** vai para o Git).
4. Copiar para a tabela abaixo o que o `inspect` mostrou, sem colar nomes de documentos sensíveis.

Se a autovalidação mostrar **suspeito** ou **não encontrado**: guardar o JSON e a tabela de autovalidação, e pedir o ajuste de `eventMapping.js` (só esse ficheiro muda).

## Resultado por computador e impressora

Preencher uma linha por combinação computador + impressora + utilizador.

| Data | Computador | Windows (versão/build) | Impressora (marca/modelo, tipo de ligação) | Evento 307 apareceu? | Utilizador | Documento | Impressora | Páginas | Cópias | Tamanho | Autovalidação (OK / suspeito / não encontrado) | Observações |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| | | | | sim / não | veio? | veio? | veio? | veio? | veio? | veio? | | |
| | | | | | | | | | | | | |
| | | | | | | | | | | | | |

## Mapeamento confirmado (preencher depois de validar)

Confirmar ou corrigir, índice a índice (do `agent:inspect`).

| Campo normalizado | Índice na hipótese de partida | Índice confirmado | Confirmado em (computador/impressora) |
|---|---|---|---|
| jobId | 0 | | |
| documentName | 1 | | |
| windowsUser | 2 | | |
| clientMachine | 3 | | |
| printerName | 4 | | |
| port | 5 | | |
| sizeBytes | 6 | | |
| pages | 7 | | |
| copies | (não existe na hipótese) | | |

- Número de propriedades por evento observado: ______
- O campo "cópias" existe em algum evento? ______
- Decisão: ☐ mapeamento por omissão confirmado  ☐ mapeamento corrigido (indicar alteração feita)

## Limitações observadas

| Impressora / Windows | Limitação (ex.: sem páginas, utilizador vazio, evento não gerado) |
|---|---|
| | |
