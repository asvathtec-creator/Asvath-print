# Decisões da Fase 2

Tomadas sem perguntar, como pedido. Cada uma indica o motivo e o que a pode fazer mudar.

## Autenticação e sessões
| Decisão | Escolha | Motivo |
|---|---|---|
| Sessão | Token **opaco** aleatório (`usr_` + 32 bytes), guardado na BD só como hash SHA-256 (tabela `Session`), com expiração absoluta (`SESSION_TTL_HOURS`, 12 h por omissão) | Revogável de imediato (terminar sessão, desativar utilizador, repor palavra-passe). Sem JWT, não há chave de assinatura a gerir: por isso **não existe** `SESSION_SECRET` (o pedido falava de "chave de assinatura se existir"). |
| Hash de palavras-passe | **scrypt** do módulo `crypto` do Node (N=32768, r=8, p=1, sal de 16 bytes, parâmetros guardados no hash) | Zero dependências nativas (bcrypt/argon2 exigem compilação no Windows). Comparação com `timingSafeEqual`. |
| Papéis | `ADMIN` (tudo, incl. utilizadores) e `VIEWER` (só consulta). Guardado como texto (`role`), validado na aplicação | O teste de consistência schema/migração não conhece `enum`; texto + validação é mais simples. Validado **no servidor** (`requireRole`). |
| Login | Mensagem igual para email inexistente, palavra-passe errada e conta inativa; verificação "fantasma" quando o email não existe; limite de 5 falhas por IP+email (e 20 por IP) em 15 min → 429 | Evita enumeração de contas e força bruta. **Limite:** em memória do processo; reinicia com o servidor e não é partilhado entre instâncias (ok para uma instância; com várias, passar para a BD). |
| Auto-proteção | Um administrador não se desativa nem muda o próprio papel (409) | Pedido. |
| Agentes vs utilizadores | Prefixos `asv_` e `usr_`, middlewares e tabelas separados | Um token de agente nunca acede à consulta e vice-versa. |
| Primeiro admin | `npm run user:create -- --email ... --name ... --role ADMIN`; palavra-passe pedida no terminal sem eco, nunca como argumento | Pedido. Sem terminal interativo, recusa. |
| CORS | Lista `CORS_ORIGINS`; por omissão só `localhost:4200` e `localhost:8100` fora de produção, **vazio em produção**; `*` e origens com caminho são rejeitados no arranque | Pedido. |
| Token no cliente | `sessionStorage` (morre com o separador) na web e na app | Simples e sem persistência entre sessões. Limite: qualquer XSS leria o token; mitigado pelo escape do Angular. Capacitor `Preferences`/Keychain só na Fase 3. |

## API e dados
- **Estatísticas calculadas em JavaScript** sobre linhas leves (`jobRows`), não em SQL agregado: o mesmo código serve o repositório em memória (testável aqui) e o Prisma, e respeita o fuso horário (Intl). Limite de linhas `MAX_STATS_ROWS` (200 000) → erro 422 claro. Para volumes maiores, passar a agregação para SQL.
- **Fuso horário** dos relatórios/evoluções: `DEFAULT_TIMEZONE` (Africa/Luanda), ou `tz` no pedido.
- **Páginas ausentes** nunca somam como zero silencioso: todas as respostas trazem `jobsWithoutPages`; a interface mostra "—" e o aviso.
- **CSV**: UTF-8 com BOM, separador `;`, CRLF; texto que começa por `= + - @` leva um apóstrofo (evita execução de fórmulas no Excel); campos ausentes ficam vazios.
- **Dados de exemplo**: reconhecidos pelo prefixo `DEMO-` do hostname (sem coluna nova); a API marca `synthetic: true` e `/meta` devolve `demoData`. O seed recusa bases não locais ou com nome de produção.
- **Migração nova** `20261129000000_users_and_sessions` (a inicial não foi alterada). O teste de consistência passou a ler **todas** as migrações (alteração legítima de um teste existente).

## Interfaces
- **Fora dos workspaces da raiz.** `apps/web` e `apps/mobile` têm `package.json` e `package-lock.json` próprios. Motivo: sem rede não consegui regenerar o `package-lock.json` da raiz; meter dependências novas nos workspaces faria o `npm ci` falhar. Consequência: `npm ci` na raiz não instala as apps (usar `npm run web:install` / `mobile:install`) e `npm test` da raiz continua a ser só o backend; `npm run test:all` corre tudo.
- **Sem biblioteca de gráficos**: um gráfico de barras SVG próprio (e tabela alternativa para leitores de ecrã).
- **Gestão de estado**: serviços + *signals* do Angular; sem NgRx. **Estrutura**: componentes *standalone*, rotas com carregamento tardio, `core/` (serviços), `shared/`, `features/`.
- **URL da API** em `public/config.json` (lido no arranque; muda-se sem recompilar).
- **Versões (POR VALIDAR)**: web com Angular `^21`, app com Angular `^20` + Ionic `^8`. Não consegui consultar a documentação (sem rede). A escolha do 20 na app é prudente: o Ionic 8 documenta suporte a versões anteriores do Angular. Se o `npm install` acusar conflito de dependências, **não mudar o Node**: ajustar a versão do Angular da app para a mais alta que o `@ionic/angular` indicar e registar aqui. O suporte do Node 26.13.0 por Angular/Ionic também **não foi verificado**.
- **Datas de filtro**: campos de data nativos (sem `MatDatepicker`) para evitar adaptadores de data; enviadas em ISO com fuso.
- **Sem ícones** (Material Symbols/Ionicons exigem fontes/registo extra): menus só com texto.
- **Modo escuro**: não implementado (a app fica em claro fixo; o pedido só o aceitava "de graça").
- **Capacitor**: não usado. Para o telemóvel real, ver o guia (navegador do telemóvel na rede local).

## Dependências novas (fora da lista da secção 3 do pedido)
| Pacote | Onde | Justificação |
|---|---|---|
| `@angular/cdk`, `@angular/animations`, `rxjs`, `zone.js`, `tslib` | web/mobile | Dependências obrigatórias do Angular/Material. |
| `vitest`, `jsdom` | web/mobile (dev) | Executor de testes do builder `@angular/build:unit-test`. |
| `ionicons` | mobile | Dependência do `@ionic/angular`. |
Backend: **nenhuma dependência nova** (scrypt, CORS, CSV e fusos feitos com módulos do Node).

## Scripts de instalação a aprovar
O `allowScripts` da raiz **mantém-se** (prisma, @prisma/engines, esbuild). Nas apps, o `esbuild` (e possivelmente `@parcel/watcher`/`lmdb`, usados pelo Angular) podem pedir aprovação. Se o npm avisar, listar com `npm install-scripts list` e aprovar pacote a pacote com `npm install-scripts approve`. Não foi contornada nenhuma proteção.

---

# Fecho da Fase 2 — decisões adicionais

## Versões da app móvel (e porquê) — mudou em relação ao plano inicial

- **Decisão:** a app passa de Angular 20 + Ionic 8 para **Angular 21 + Ionic 9**, iguais ao dashboard.
- **Porquê:** o pedido previa "manter versões separadas se o Ionic não suportar o Angular da web". **Suporta.** O Ionic 9 foi lançado em agosto de 2026 e declara suporte a Angular 18–22 (ionic.io/blog, 19/08/2026; ionicframework.com/docs/updating/9-0). Assim há uma só versão de Angular, TypeScript e Vitest em todo o projeto.
- **O que muda no código do Ionic 9 (da documentação de migração):** os componentes *standalone* passam a importar-se de `@ionic/angular` (no Ionic 8 era `@ionic/angular/standalone`) e o padrão passa a ser *zoneless*. A app mantém o Zone.js com `provideZoneChangeDetection()` (opção documentada) por prudência. **Isolei todas as importações do Ionic em `apps/mobile/src/app/core/ionic.ts`**: se a versão instalada divergir, só esse ficheiro muda.
- **Não foi um *upgrade* às cegas:** nada foi instalado nem compilado com o Ionic real (ver "Por validar"). O que mudaria numa versão anterior (Ionic 8) é só o caminho das importações e a configuração de deteção de alterações.
- **Node 26.13.0:** não foi alterado. O dashboard (Angular 21) já compila nesse Node no Windows do utilizador; o Capacitor 8 pede Node ≥ 22 (**por validar** com `npx cap doctor`).

## Capacitor / Android

- **Capacitor 8** (`@capacitor/core`, `android`, `app`, `splash-screen`; `@capacitor/cli` em desenvolvimento). Requisitos: Android Studio Otter 2025.2.1+ e Node ≥ 22 (capacitorjs.com, *environment setup* e *updating/8-0*).
- **appId `ao.asvath.printmonitor` — PROVISÓRIO.** Depois de distribuída, mudá-lo equivale a uma app nova.
- **Origem do WebView e CORS:** `androidScheme` fixado explicitamente (`https` em produção, `http` só no modo de desenvolvimento), por isso a origem é determinística: `https://localhost` / `http://localhost`. As fontes que encontrei divergem sobre o valor *por omissão* entre versões, por isso **não dependo do valor por omissão** e fixo-o. **Por validar** a origem real no primeiro teste (`chrome://inspect`).
- **CORS no servidor:** novo `CORS_MOBILE_ORIGINS` (lista explícita, **vazia por omissão**, também em desenvolvimento; nunca `*`; validado como o `CORS_ORIGINS`). Preferi uma variável separada a alterar o valor por omissão de `CORS_ORIGINS`, para não mexer em testes existentes nem abrir nada sem ação explícita. Testes: origem permitida, origens negadas (incluindo o esquema oposto), `*`/caminhos/`capacitor://` rejeitados. Nota de risco: `https://localhost` autorizado em produção significa que qualquer página servida em `localhost` num dispositivo pode *tentar* chamar a API; como a autenticação é por *Bearer* (sem cookies), o risco é baixo.
- **HTTP só em desenvolvimento:** (1) manifest `src/debug` (só entra nas compilações *debug*); (2) `cap sync` em modo dev; (3) `check:release` que **falha** se restar qualquer exceção. Ver `docs/APK-android.md`.
- **Dois ambientes, dois `config.json`:** `config/dev` (IP do computador, ignorado pelo Git) e `config/prod` (HTTPS), escolhidos por configuração de *build* do Angular. A app **recusa** `localhost` na app nativa e HTTP sem `allowInsecureHttp`.

## Armazenamento seguro do token

- **Escolha:** `@aparajita/capacitor-secure-storage` 8.x (Android Keystore). Justificação: guarda em armazenamento cifrado com chave no Keystore (o `localStorage`/`@capacitor/preferences` guardam em claro) e tem versão para o Capacitor 8 (github.com/aparajita/capacitor-secure-storage).
- **Regras no código:** o plugin só é carregado na app **nativa** (no navegador esse plugin cairia em `localStorage` sem cifra, por isso **nunca** é carregado fora da app nativa; no navegador usa-se `sessionStorage`). O token nunca vai para o `localStorage`, nem para a consola. Terminar sessão, 401 e expiração apagam-no; ao retomar a app verifica-se a expiração.
- **Por validar:** a API exata do plugin (`get`/`set`/`remove`) está isolada em `session-store.ts` (`SecureStoragePlugin`).

## Ciclo de vida e botão Voltar
Botão Voltar do Android: nas rotas raiz **minimiza** a app (não fecha, não volta ao login); fora delas volta atrás. A sessão persiste ao minimizar (está no Keystore). (`@capacitor/app`.)

## Mensagens de erro
`describeError()` distingue **sem internet** (offline), **servidor inacessível**, **erro 5xx** (mensagem genérica, sem detalhes internos), **403** e erros de pedido (usa a mensagem em português do servidor). 401 leva ao login.

## `trust proxy` (só documentado)
Atrás de um proxy inverso (Railway), `req.ip` seria o IP do proxy: o limite de tentativas **por IP** passaria a contar todos os utilizadores juntos. Será preciso configurar `trust proxy` (o número de *hops* certo) **no deploy**. **Não está configurado agora**, de propósito.

## Intervalo de datas inválido
Servidor: `from > to` → 400 (já existia e tem teste). Dashboard: erro visível e botão desativado (Histórico, Estatísticas, Relatórios). App: não tem seleção livre de datas (só períodos predefinidos), portanto não pode produzir intervalo inválido.

## Dependências novas (uma frase cada)
- `@ionic/angular` 9 — a interface da app. · `@capacitor/core|android|cli` 8 — empacota a app para Android.
- `@capacitor/app` — botão Voltar e retoma da app. · `@capacitor/splash-screen` — ecrã de arranque com a identidade ASVATH.
- `@aparajita/capacitor-secure-storage` — token no Keystore. · `@fontsource-variable/inter` — Inter auto-alojada (igual ao dashboard).
- **Removidas da app:** `ionicons` (ícones próprios em SVG), `@angular/animations`.
- `@capacitor/assets` **não é dependência**: usa-se com `npx` só para gerar ícones.

## Notas sobre dados de exemplo e CSV
O seed produz o documento `DEMO - =Teste de fórmula`. Como **não começa por `=`**, o Excel mostra-o como texto de qualquer forma, e a neutralização (apóstrofo à frente) **não é exercitada** por esse registo. A neutralização está testada à parte com documentos que **começam** por `=`, `+`, `-`, `@` e TAB (`phase2.csv-excel.test.js`). No Excel, o registo do seed aparece como `DEMO - =Teste de fórmula`.

## Scripts de instalação a aprovar (npm 11.16+ avisa; npm 12 bloqueia por omissão)
Lista real tirada do `apps/web/package-lock.json` (todos de ferramentas de desenvolvimento): `esbuild@0.28.1` (**necessário** para compilar), `@parcel/watcher@2.6.0`, `lmdb@3.5.1`, `msgpackr-extract@3.0.7` (aceleradores opcionais do compilador) e `fsevents@2.3.3` (só macOS; irrelevante no Windows). Raiz: `prisma`, `@prisma/engines`, `esbuild`, `fsevents`. **App móvel: sem lockfile, lista por gerar** — corre `npm approve-scripts --allow-scripts-pending` depois de `mobile:install`. **Não foram aprovados por ninguém**: a aprovação é decisão do utilizador (`npm approve-scripts <pacote>`).

## Constantes importadas em componentes (regra, depois de dois defeitos no Vitest do Windows)

**Sintoma (duas vezes):** um campo da classe do componente inicializado a partir de uma constante importada
(`readonly DASH = DASH;` no cartão das páginas; `readonly roleLabel = ROLE_LABEL;` em Utilizadores) chegava `undefined` ao template:
o cartão mostrava vazio em vez de "—" e a lista de utilizadores rebentava com `Cannot read properties of undefined (reading 'ADMIN')`.
Os campos inicializados a partir de **funções** importadas (`readonly dt = formatDateTime`) funcionaram sempre, e a leitura de uma
constante dentro de uma função chamada mais tarde (`ICONS[...]` num `computed`) também. **A causa exata no Vitest 4.1.12 / Angular 21 / Node 26 não foi
determinada**: não consegui reproduzi-la fora do Windows (o mesmo código funciona no meu ambiente). A regra abaixo é empírica.

**Regra:** componentes **não importam constantes** (`ROLE_LABEL`, `DASH`, `ICONS`, …); importam **funções** (`roleLabel()`, `pagesOrDash()`, `iconPaths()`).
As constantes continuam a existir nos módulos `format.ts`/`icons.ts`, mas só são lidas lá dentro.

**Varrimento (AST do TypeScript, web e app móvel):** havia 1 campo de componente inicializado a partir de uma constante importada (`roleLabel`, em `users.ts`)
e 3 leituras diretas de constantes importadas dentro de funções de componentes (`shell.ts`, `account.ts` — `ROLE_LABEL`; `reports.ts` — `DASH`), mais `ICONS` em `icon.ts` (web e app).
Todas foram trocadas por funções. Já não há nenhuma; só ficam o `routes` e o `appConfig`, lidos no arranque.

**Como fica protegido:**
1. `components-init.spec.ts` (web e app): constrói **todos** os componentes e falha se **algum campo da instância for `undefined`** (aponta o nome do campo).
2. `scripts/components-coverage.test.js` (corre em `npm test`, na raiz): falha se um componente novo não estiver na lista do ponto 1 e se um componente importar
   uma constante em MAIÚSCULAS (tokens de injeção como `MAT_DIALOG_DATA` estão permitidos de forma explícita).
3. `format.spec.ts`: as constantes exportadas existem e as funções novas respondem.

**Limite do teste:** apanha campos `undefined` e a importação de constantes; **não** apanha uma função de componente que leia uma constante e devolva vazio.
