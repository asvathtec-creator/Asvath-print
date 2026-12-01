# Fase 2 — Fecho (Marco M2)

Para preencher depois de percorrer `docs/FASE2-FECHO-TAREFAS-DO-UTILIZADOR.md` (e, antes, `docs/FASE2-TAREFAS-DO-UTILIZADOR.md`). **Nada abaixo está confirmado até teres marcado.**

| Critério | Estado | Notas / data |
|---|---|---|
| `npm test` e `npm run test:all` sem falhas no Windows | ☐ | |
| Autenticação e papéis (backend, dashboard, app) | ☐ | |
| Histórico com filtros e paginação (dashboard e app) | ☐ | |
| Estatísticas e relatórios coerentes com a BD; CSV abre bem no Excel | ☐ | |
| Computadores, impressoras e estado dos agentes visíveis | ☐ | |
| "—" nos campos ausentes e selo "Dados de exemplo" | ☐ | |
| Migração `users_and_sessions` aplicada e `db:diff` limpo | ☐ | |
| Versões Angular/Ionic e Node 26 confirmadas (ver `decisoes-fase2.md`) | ☐ | |
| Dados de exemplo removidos (`seed:demo:clear`) | ☐ | |
| App Ionic instalada, compilada e testada no meu Windows (`mobile:test`, `mobile:build`) | ☐ | |
| **APK de debug gerado e instalado num telemóvel** (`docs/APK-android.md`) | ☐ | |
| App no telemóvel autentica contra o backend e mostra dados de exemplo | ☐ | |
| CSV aberto no Excel (acentos; `=Teste de fórmula` como texto) | ☐ | |
| Utilizador Consulta não vê "Utilizadores" nem consegue chamar rotas de administração | ☐ | |
| Revisão do administrador (boss) | ☐ | |

## Problemas encontrados
(usar o formato ecrã / o que fiz / o que esperava / o que aconteceu)

## Limitações conhecidas
- Dados reais do evento 307 ainda por confirmar (M1 aberto): `windowsUser`, `pages`, `copies` e `sizeBytes` são tratados como opcionais.
- Limite de tentativas de login em memória (uma instância).
- Estatísticas calculadas em JavaScript até 200 000 trabalhos por pedido.
- Sem notificações push, monitorização em tempo real, fila offline nem deploy (Fase 3).

## Decisão da direção
☐ Aprovar o M2 e avançar para a Fase 3 · ☐ Pedir ajustes: ______________________
Data: ____ / ____ / ______   Assinatura: ______________________
