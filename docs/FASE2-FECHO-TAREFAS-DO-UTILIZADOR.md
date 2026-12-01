# Fecho da Fase 2 — o que tens de fazer (PowerShell, Windows)

Tudo o que só tu podes fazer: executar no teu Windows, instalar o Android Studio, ligar um telemóvel, abrir o Excel, aprovar. O M2 só fecha depois de percorreres isto
e de preencheres `docs/FASE2-FECHO.md`. O projeto tem **espaços no caminho**: usa sempre `cd "caminho"` entre aspas.

> **O que foi e não foi verificado antes de chegares aqui** (honestidade primeiro):
> - **Verificado:** backend 125/125 testes (os 115 anteriores + 10 novos de CORS móvel, permissões e CSV); scripts da app (5/5); compilação estrita e testes da app (35/35) **contra *stubs* do Ionic/Capacitor**; `styles.scss` compila.
> - **Nunca executado com as dependências reais:** `npm install`/`build`/`test` da app móvel, o plugin de armazenamento seguro, o Capacitor, o Android Studio, qualquer APK, qualquer telemóvel, o Excel, os 22 testes de integração com PostgreSQL (nesta ronda).
> - Tudo marcado **(por validar)** é uma suposição minha a confirmar.

## 1. Preparar

```powershell
cd "C:\caminho\do\projeto"
git fetch origin
git status
```
Esperado: árvore limpa (ou só ficheiros teus conhecidos). Aplica o patch num ramo novo (**o caminho do patch tem de estar entre aspas**):
```powershell
git switch -c fecho-fase2
git apply --check "C:\caminho\0001-fecho-fase-2.patch"
```
Esperado: nenhuma saída. **Se der erro**, o commit-base do patch é diferente do teu: não forces; regista o erro (passo 9). O commit-base usado está no relatório final.
```powershell
git apply "C:\caminho\0001-fecho-fase-2.patch"
nvm use 26.13.0
```
```powershell
node -v
```
Esperado: `v26.13.0`.
```powershell
npm ci
```
(só a raiz: a web e a app têm o seu próprio lockfile e instalam-se no passo 2). Se falhar por scripts de instalação (Prisma), vê o passo 2.

## 2. Instalar as apps, aprovar scripts e testar

O `apps/web/package-lock.json` **está desatualizado** (a dependência `@fontsource-variable/inter` é nova) e a app móvel **ainda não tem lockfile**. Por isso aqui usa-se `npm install` (que os gera), não `npm ci`:
```powershell
npm run web:install
npm run mobile:install
```
Esperado: instala sem `ERESOLVE`. **Se houver conflito de versões (Ionic 9 / Angular 21 / Capacitor 8) ou aviso do Node:** copia a mensagem completa, **não mudes o Node**, regista (passo 9).

**Scripts de instalação (npm 11.16+ avisa; npm 12 bloqueia).** Não aprovo por ti. Primeiro **vê a lista** em cada app:
```powershell
cd apps\web ; npm approve-scripts --allow-scripts-pending ; cd ..\..
cd apps\mobile ; npm approve-scripts --allow-scripts-pending ; cd ..\..
```
Da análise do lockfile da web (todos de **ferramentas de desenvolvimento**, nada corre no código de produção): `esbuild@0.28.1` (**necessário para compilar**), `@parcel/watcher@2.6.0`, `lmdb@3.5.1`, `msgpackr-extract@3.0.7` (aceleradores opcionais) e `fsevents@2.3.3` (só macOS; podes negar). Raiz: `prisma`, `@prisma/engines`, `esbuild`, `fsevents`. App móvel: **lista por gerar**; confirma-a com o comando acima.
Depois de **rever**, aprova só o que decidires (grava em `allowScripts` no `package.json`, que deves commitar):
```powershell
cd apps\web ; npm approve-scripts esbuild ; cd ..\..
```
(repete para cada pacote que aprovares; `npm deny-scripts <pacote>` recusa de forma explícita).

Testes e compilações:
```powershell
npm run web:test
npm run web:build
npm run mobile:test
npm run mobile:test:scripts
npm run mobile:build
```
Esperado: tudo verde. **Se falhar no móvel, copia o erro**: é o código que nunca correu com o Ionic real. O ponto mais provável é o caminho das importações do Ionic (`apps/mobile/src/app/core/ionic.ts`, único sítio a ajustar) ou a ligação das folhas de estilo do Ionic em `apps/mobile/angular.json` **(por validar)**.
Confirma que os dois lockfiles foram criados/atualizados (`git status` mostra `apps/web/package-lock.json` e `apps/mobile/package-lock.json`) e **inclui-os no commit** (passo 8).

Auditoria (precisa de rede; **não** uses `--force`):
```powershell
cd apps\web ; npm audit ; cd ..\..
cd apps\mobile ; npm audit ; cd ..\..
```
Anota o resumo. Quase tudo costuma ser de ferramentas de desenvolvimento; o que chega ao código de produção (Angular, Ionic, Capacitor, plugins) é o que importa. Não corri `npm audit` (sem rede).

## 3. Base de dados e backend

Abre o **Docker Desktop**. A porta da base de dados no `.env` tem de coincidir com a do `docker-compose.yml` (a tua local é a **5434**).
```powershell
npm run db:up
npm run db:migrate:deploy
```
**Só um backend na porta 3000** (outros projetos podem tê-la ocupada):
```powershell
Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue | Select-Object OwningProcess
```
Esperado: nada (ou só o teu backend). Acrescenta ao `.env` do servidor a origem da app (desenvolvimento, `androidScheme http`): `CORS_MOBILE_ORIGINS=http://localhost`.
```powershell
npm run user:create
npm run seed:demo
npm run server:dev
```
Noutro terminal:
```powershell
Invoke-RestMethod http://localhost:3000/health
```
Esperado: resposta `ok`. Testes de integração com PostgreSQL (opcional, mas recomendado): `npm run test:integration` → esperado 22 testes a passar.

## 4. Testes manuais do dashboard

```powershell
npm run web:dev
```
Abre http://localhost:4200 e percorre os 9 módulos com `docs/design-dashboard.md` §6.

- **CSV no Excel:** em *Relatórios*, escolhe o período, **Exportar CSV**, abre no **Excel**. Confirma: acentos corretos (não "Ã©"), colunas separadas, e a linha do documento de exemplo. **Atenção:** o seed gera `DEMO - =Teste de fórmula` (começa por "DEMO", não por `=`): no Excel deve aparecer **exatamente esse texto**, sem erro nem resultado de fórmula. A neutralização de células que **começam** por `=`, `+`, `-` ou `@` está coberta por testes automáticos (`phase2.csv-excel.test.js`); se quiseres vê-la no Excel, imprime um documento cujo nome comece por `=` e confirma que sai como `'=...` em texto.
- **Utilizador Consulta:** cria um com `npm run user:create` (papel `VIEWER`), entra com ele e confirma que **não aparece "Utilizadores"** no menu e que abrir `http://localhost:4200/utilizadores` não mostra a gestão. (O servidor devolve 403 nessas rotas: testado automaticamente.)
- **Limite de tentativas com email inexistente:**
```powershell
1..7 | ForEach-Object { try { Invoke-RestMethod -Method Post -Uri http://localhost:3000/api/v1/auth/login -ContentType 'application/json' -Body '{"email":"naoexiste@asvath.pt","password":"x"}' | Out-Null; "$_ : 200" } catch { "$_ : $($_.Exception.Response.StatusCode.value__)" } }
```
Esperado: tentativas 1 a 5 → `401`; 6 e 7 → `429`. (Confirmado em memória; confirma contra a tua instância.)

## 5. App no navegador

```powershell
npm run mobile:config -- 192.168.1.50      # o IP do teu computador (ipconfig); ou 127.0.0.1 NÃO: é recusado de propósito
npm run mobile:dev
```
Abre http://localhost:8100, **F12 ▸ modo telemóvel**. Percorre: Login (erro com palavra-passe errada), Resumo ("—" em Páginas se nenhum trabalho as tem; nota âmbar), Histórico (pesquisa, períodos, rolagem infinita, detalhe), Equipamentos (Ligado / Inativo / **Nunca comunicou** / Desativado), Conta (terminar sessão). Para testar o selo "Dados de exemplo", mantém o `seed:demo` ativo. Para ver os erros: desliga o backend (erro de servidor) e usa *Network ▸ Offline* (sem internet): as mensagens têm de ser diferentes.
> No navegador a origem é `http://localhost:8100` (já está em `CORS_ORIGINS` por omissão).

## 6. Android (APK de debug)

Segue `docs/APK-android.md` secções 1 a 5: instalar Android Studio e SDK, `mobile:config` com o IP, regra da firewall (porta 3000, rede privada), `mobile:android:add`, copiar o manifest de debug, `mobile:android:debug`, **Build ▸ Build APK(s)** e instalar com `adb`. No telemóvel (mesmo Wi-Fi): abrir `http://IP:3000/health` no navegador **primeiro**; depois abrir a app, **entrar com o administrador** e confirmar que aparecem os dados de exemplo e o selo.
Verifica também: minimizar e reabrir (a sessão mantém-se); botão Voltar nas abas (minimiza, não volta ao login); desativar o Wi-Fi (mensagem "Sem ligação à internet"); **Terminar sessão** e reabrir a app (volta ao login).

## 7. APK assinado

`docs/APK-android.md` secção 6. **Cria o keystore fora do Git e faz cópia de segurança (dois sítios, com as palavras-passe): se o perderes, não podes atualizar a app.** Antes de assinar, `npm run mobile:android:release` tem de terminar com `[release] OK`; se não, **não distribuis**.

## 8. Gravar no Git

```powershell
git status
git add -A
git status
```
Confirma na segunda listagem que **NÃO** entram: `.env`, `*.keystore`/`*.jks`, `node_modules`, `apps/mobile/config/dev/config.json`, `docs/private`, relatórios com dados reais, `*.apk`. **Devem** entrar: `apps/web/package-lock.json`, `apps/mobile/package-lock.json`, o `android/` (sem `build/`, sem `local.properties`).
```powershell
git commit -m "feat: fecho da fase 2 (app Ionic + Capacitor, CORS móvel, testes)"
git fetch origin
git push -u origin fecho-fase2
```

## 9. Registar problemas
Formato: **ecrã** · **o que fiz** · **o que esperava** · **o que aconteceu** (sem palavras-passe, tokens, nomes reais de documentos ou dados sensíveis). Para erros de compilação, cola a mensagem completa.

## 10. Limpar os dados de exemplo (antes de ligar dados reais)
```powershell
npm run seed:demo:clear
```
Confirma no dashboard que o selo "Dados de exemplo" desapareceu e que as listas ficaram vazias.

## 11. Apresentar à direção
Preenche `docs/FASE2-FECHO.md` (estado de cada critério, problemas, limitações) e apresenta-o. A decisão de avançar para a Fase 3 é da direção.
