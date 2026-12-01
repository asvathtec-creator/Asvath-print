# App móvel — ASVATH Print Monitor (Ionic 9 + Angular 21 + Capacitor 8, Android)

Consulta de informação (só leitura): Resumo, Histórico, Equipamentos (computadores, agentes, impressoras) e Conta.
Mesma identidade do dashboard (`docs/design-dashboard.md`): azul corporativo, Inter auto-alojada, ícones próprios, chips de estado.

> **Estado:** código escrito e testado com *stubs* do Ionic/Capacitor; **nunca instalado nem compilado com as dependências reais**
> (sem rede no ambiente de desenvolvimento do código). Ver `docs/decisoes-fase2.md` e `docs/FASE2-FECHO-TAREFAS-DO-UTILIZADOR.md`.

## Comandos (a partir da raiz do projeto, PowerShell)

| Comando | O que faz |
|---|---|
| `npm run mobile:install` | instala as dependências da app |
| `npm run mobile:config -- <IP-do-PC>` | escreve `apps/mobile/config/dev/config.json` com a API do computador (só desenvolvimento; ignorado pelo Git) |
| `npm run mobile:dev` | servidor de desenvolvimento em http://localhost:8100 |
| `npm run mobile:test` · `mobile:test:scripts` | testes da app · testes dos scripts de configuração/verificação |
| `npm run mobile:build` | compilação de **produção** (usa `config/prod/config.json`) |
| `npm run mobile:android:add` | cria a pasta `android/` (uma vez; exige `mobile:build` antes) |
| `npm run mobile:android:debug` | compila em modo desenvolvimento, sincroniza (HTTP permitido) e abre o Android Studio |
| `npm run mobile:android:release` | produção + sincroniza + **verificação** (`mobile:check-release`) + abre o Android Studio |

## Configuração por ambiente (nunca `localhost` no telemóvel)

- Desenvolvimento: `config/dev/config.json` (criado por `mobile:config`), com `allowInsecureHttp: true`.
- Produção: `config/prod/config.json`, **HTTPS obrigatório**. Tem um endereço de exemplo (`.invalid`) que o `check:release` recusa até ser substituído.
- A app recusa no arranque: `localhost` na app nativa, e HTTP sem `allowInsecureHttp`.

## Segurança

Token da sessão no **Android Keystore** (`@aparajita/capacitor-secure-storage`); `sessionStorage` só no navegador. Terminar sessão, 401 ou sessão expirada apagam-no.
