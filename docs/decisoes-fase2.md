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
