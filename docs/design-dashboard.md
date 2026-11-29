# Design do dashboard — ASVATH Print Monitor

Linguagem visual do dashboard Angular (`apps/web`), escrita para a app Ionic poder seguir a mesma. Só aparência e estrutura:
rotas, API, permissões e lógica não mudaram.

## 1. Ideia visual: "marca de registo"

Em gráfica, a *marca de registo* (círculo com cruz) e as *marcas de corte* alinham as cores e o papel. O dashboard usa-as com contenção:

1. **Logótipo** `<asv-logo>`: quadrado azul-escuro com uma marca de registo (círculo, cruz e ponto de acento).
2. **Barra de acento** no topo dos cartões (`.card.accent`): 3 px azul-escuro com um segmento curto de azul de acento à esquerda, como uma marca de corte.
3. **Grelha rigorosa**: espaçamento 4/8 px, números tabulares em destaque, linhas finas em vez de sombras. No login, o painel azul tem uma grelha ténue e um círculo de registo parcialmente visível.

## 2. Tokens (`apps/web/src/styles/_tokens.scss`)

| Grupo | Token | Valor | Uso |
|---|---|---|---|
| Azul | `--asv-navy` | `#0b2a55` | principal: cabeçalho, botão primário, títulos, números |
| Azul | `--asv-accent` | `#1a5fbf` | acento: links, foco, ícones ativos |
| Azul | `--asv-accent-bar` | `#2f6fbf` | barras de gráfico e mini barras |
| Azul | `--asv-ice` | `#eaf1fb` | azul-gelo: item de menu ativo, hover de linha |
| Neutro 1 | `--asv-ink` | `#151a22` | texto |
| Neutro 2 | `--asv-ink-2` | `#4a5565` | texto secundário |
| Neutro 3 | `--asv-line` | `#d6dde7` | bordas |
| Neutro 4 | `--asv-surface-2` | `#f4f6fa` | zebra, cabeçalhos de tabela |
| Neutro 5 | `--asv-page` | `#f7f9fc` | fundo da página (cartões: `--asv-surface` `#fff`) |
| Semântica | ok / warn / err / mute | `#146c2e` · `#8a4b00` · `#b3261e` · `#4a5565` | texto de chips e alertas (fundos `-bg` suaves) |

- **Tipografia:** *Inter* (variável), auto-alojada, com fallback `Segoe UI, system-ui, sans-serif`. Escala: 12 / 13 / 14 (corpo) / 16 / 18 (h2) / 24 (h1) / 32 (números). Rótulos pequenos em maiúsculas espaçadas (`.eyebrow`, cabeçalhos de tabela). Números: `tabular-nums`.
- **Espaçamento:** `--s-1..--s-7` = 4, 8, 12, 16, 24, 32, 48 px. **Forma:** cantos 8 px (6 px em controlos pequenos), bordas finas (sem sombras nos cartões). **Linha de tabela:** 44 px em todas as tabelas.
- **Tema Material único** em `styles/_theme.scss` (`mat.theme` + `*-overrides`). Nenhum componente redefine tokens do Material.
- **Modo escuro:** *não implementado*. Os tokens estão isolados em `:root` para um futuro bloco `prefers-color-scheme: dark`.

## 3. Ícones

Conjunto único de **24 × 24, traço 1,75, extremos redondos**, desenhado para o projeto e embutido em `shared/icons.ts` (componente `<asv-icon name="…">`).
Escolha: **zero pedidos externos e zero dependências**, tamanho mínimo (só os ícones usados), mesmo traço em todo o lado. Todos são `aria-hidden`;
um botão só com ícone leva `aria-label`. Mapa: dashboard (Visão geral), history (Histórico), monitor (Computadores), printer (Impressoras), chart (Estatísticas), file (Relatórios), activity (Agentes), users/shield (Utilizadores/Administrador), logout, filter, search, download, eye (detalhe/Consulta), alert, info, flask (dados de exemplo), check/x/minus/help-circle (estados).

## 4. Regras de uso

- **Chips de estado** (`<asv-chip>`): cor semântica **+ ícone + texto** (a cor nunca é a única pista). *Ligado* (verde), *Inativo* (vermelho), ***Nunca comunicou*** (cinzento, ícone "?"), *Desativado* (cinzento, ícone "−"), *Exemplo* (âmbar, frasco). "Nunca comunicou" = nenhuma comunicação registada; "Inativo" = já comunicou, mas há demasiado tempo.
- **Tabelas** (`.tbl` dentro de `.table-wrap`): cabeçalho fixo, zebra suave, *hover*, texto à esquerda, números à direita e tabulares, padding horizontal 16 px (nada colado). Barras de utilização inline: `.meter-cell`.
- **Datas:** sempre com ano de 4 dígitos (`28/11/2026`); em listas de atividade, tempo relativo ("há 2 h") com a data completa em *tooltip*.
- **Ausências:** "—" (nunca "null" nem "0" enganador). **Estados vazios/erro/carregamento:** `<app-state>` (ilustração SVG, mensagem, sugestão/ação; *skeleton* a carregar).
- **Botões:** um primário (`mat-flat-button`) por zona; secundário `mat-stroked-button`; "Limpar" é secundário/texto. Botões desativados explicam porquê (*tooltip* + texto).
- **Movimento:** transições ≤ 250 ms; desligadas com `prefers-reduced-motion`.

## 5. Contraste (WCAG AA)

Verificado com `python3 docs/tools/contraste-design.py` (fórmula de luminância relativa WCAG 2.x). Texto ≥ 4,5:1; componentes e foco ≥ 3:1. Resultado: **24 pares, 0 falhas.**

| | Razão | Mínimo | Par |
|---|---|---|---|
| ✔ | 17.46:1 | 4.5:1 | Texto principal / branco (`#151A22 em #FFFFFF`) |
| ✔ | 16.55:1 | 4.5:1 | Texto principal / página (`#151A22 em #F7F9FC`) |
| ✔ | 7.56:1 | 4.5:1 | Texto secundário / branco (`#4A5565 em #FFFFFF`) |
| ✔ | 6.99:1 | 4.5:1 | Texto secundário / zebra (`#4A5565 em #F4F6FA`) |
| ✔ | 7.17:1 | 4.5:1 | Texto secundário / página (`#4A5565 em #F7F9FC`) |
| ✔ | 14.22:1 | 4.5:1 | Azul principal / branco (botão, links) (`#0B2A55 em #FFFFFF`) |
| ✔ | 14.22:1 | 4.5:1 | Branco / azul principal (botão primário) (`#FFFFFF em #0B2A55`) |
| ✔ | 6.12:1 | 4.5:1 | Azul de acento / branco (links, ícones) (`#1A5FBF em #FFFFFF`) |
| ✔ | 12.51:1 | 4.5:1 | Azul principal / azul-gelo (item ativo) (`#0B2A55 em #EAF1FB`) |
| ✔ | 6.65:1 | 4.5:1 | Texto secundário / azul-gelo (`#4A5565 em #EAF1FB`) |
| ✔ | 5.75:1 | 4.5:1 | Chip OK (`#146C2E em #E6F4EA`) |
| ✔ | 6.19:1 | 4.5:1 | Chip aviso / exemplo (`#8A4B00 em #FFF3DC`) |
| ✔ | 5.59:1 | 4.5:1 | Chip erro / inativo (`#B3261E em #FCE9E7`) |
| ✔ | 6.62:1 | 4.5:1 | Chip neutro (desativado/nunca comunicou) (`#4A5565 em #EDF0F5`) |
| ✔ | 12.51:1 | 4.5:1 | Chip info / papel (`#0B2A55 em #EAF1FB`) |
| ✔ | 14.22:1 | 4.5:1 | Branco / painel de login (azul) (`#FFFFFF em #0B2A55`) |
| ✔ | 10.04:1 | 4.5:1 | Azul-gelo / painel de login (`#C9DAF5 em #0B2A55`) |
| ✔ | 6.12:1 | 3.0:1 | Anel de foco / branco (não-texto, mín. 3) (`#1A5FBF em #FFFFFF`) |
| ✔ | 7.84:1 | 3.0:1 | Anel de foco / azul principal (cabeçalho, mín. 3) (`#9CC2FF em #0B2A55`) |
| ✔ | 5.06:1 | 3.0:1 | Barra do gráfico / branco (não-texto, mín. 3) (`#2F6FBF em #FFFFFF`) |
| ✔ | 14.22:1 | 3.0:1 | Barra máxima do gráfico / branco (não-texto, mín. 3) (`#0B2A55 em #FFFFFF`) |
| ✔ | 14.22:1 | 4.5:1 | Texto no cabeçalho azul (`#FFFFFF em #0B2A55`) |
| ✔ | 10.04:1 | 4.5:1 | Texto secundário no cabeçalho (`#C9DAF5 em #0B2A55`) |
| ✔ | 6.80:1 | 4.5:1 | Texto sobre barra de aviso (nota KPI) (`#8A4B00 em #FFFFFF`) |

Contorno dos campos de formulário: `#6b7686` sobre branco = 4,6:1 (≥ 3:1, WCAG 1.4.11). **Não verifiquei contraste em ecrã real** (só por cálculo); confirma o foco e o texto sobre as barras no teu monitor.

## 6. Lista de verificação visual (percorrer ecrã a ecrã)

Para cada ecrã: **(a)** sem serifas; **(b)** foco visível ao tabular; **(c)** nada colado nem cortado a 1280 px; **(d)** datas com 4 dígitos.

**Geral (todos os ecrãs com menu)**
- [ ] Cabeçalho azul com logótipo, "ASVATH Print Monitor", selo âmbar "Dados de exemplo" (se houver dados sintéticos) e avatar com iniciais.
- [ ] Menu de utilizador abre (nome, email, papel) e "Terminar sessão" funciona.
- [ ] Menu lateral agrupado (Atividade / Equipamentos / Análise / Administração); item ativo com barra à esquerda e fundo azul-gelo.
- [ ] Botão ☰ recolhe para ícones; com o menu recolhido, passar o rato/foco mostra o nome (tooltip). Abaixo de 1280 px já abre recolhido.
- [ ] "Administração" só aparece a ADMIN (testar com um utilizador de Consulta).

**1. Login** — [ ] painel azul com logótipo e frase; [ ] mostrar/ocultar palavra-passe; [ ] erro claro com credenciais erradas (igual para email inexistente e palavra-passe errada); [ ] aviso âmbar com `?expired=1`.
**2. Visão geral** — [ ] 4 cartões com ícone e número grande; [ ] "Páginas impressas" mostra "—" se nenhum trabalho tem páginas e a nota âmbar com ⚠; [ ] gráfico: barras arredondadas, grelha, eixo com datas, máximo destacado em azul-escuro; [ ] dica ao passar o rato **e** ao focar com Tab (setas ←/→, Home/End); [ ] Dia/Semana/Mês muda o gráfico; [ ] atividade recente com "há X" e data completa no tooltip.
**3. Histórico** — [ ] cartão de filtros recolhível com selo "N ativos"; [ ] data inicial > final mostra erro e desativa "Aplicar"; [ ] cabeçalho fixo ao fazer scroll; [ ] ordenação por coluna; [ ] "Páginas" separado de "Cópias"; [ ] ícone de olho abre o detalhe; [ ] vazio com "Limpar filtros".
**4. Computadores** — [ ] chips Ligado / Inativo / **Nunca comunicou** (PC-04) distintos; [ ] "Páginas" não cola em "Último trabalho".
**5. Impressoras** — [ ] ícone de impressora, "*" com tooltip quando há trabalhos sem páginas.
**6. Estatísticas** — [ ] gráfico igual ao da Visão geral; [ ] três tabelas com mini barra proporcional em "Trabalhos".
**7. Relatórios** — [ ] passos 1 → 2 → 3; [ ] botões desativados mostram o motivo ("Escolha as datas…"); [ ] pré-visualização e exportar CSV; [ ] "—" nas páginas quando nenhuma existe.
**8. Estado dos agentes** — [ ] mesma linguagem de chips; [ ] última comunicação relativa + tooltip com data completa.
**9. Utilizadores** (ADMIN) — [ ] papéis com chip (Administrador sólido / Consulta); [ ] linha "Você" com controlos desativados e tooltip a explicar; [ ] **sem barra de scroll horizontal** a 1280 px; [ ] criar utilizador e repor palavra-passe continuam a funcionar.
