# Gerar o APK Android (Windows)

> **Estado:** escrito, **não executado**. O ambiente onde o código foi escrito não tinha rede, Android Studio nem telemóvel.
> Todos os comandos, caminhos e versões marcados **(por validar)** têm de ser confirmados na tua máquina. Se algo divergir, regista-o (guia, passo 9).

Aplicação: `ao.asvath.printmonitor` — o **appId é provisório**. Depois de distribuída, mudá-lo equivale a uma app nova (os utilizadores teriam de instalar outra).

## 0. Versões e requisitos (fontes consultadas)

| Peça | Versão / requisito | Fonte |
|---|---|---|
| Capacitor | **8** (`@capacitor/*` `^8`) | capacitorjs.com/docs/updating/8-0 |
| Node.js | Capacitor 8 pede Node **22 ou superior**; o teu 26.13.0 cumpre. **(por validar com `npx cap doctor`)** | capacitorjs.com (environment setup) |
| Android Studio | **Otter 2025.2.1 ou superior** | capacitorjs.com (environment setup) |
| JDK | usa o que vem com o Android Studio (*JetBrains Runtime*), não instales outro. Versão exigida **(por validar)** | — |
| Ionic / Angular | **Ionic 9** com **Angular 21** (iguais ao dashboard) | ionicframework.com/docs/updating/9-0 |
| Armazenamento seguro | `@aparajita/capacitor-secure-storage` **8.x** | github.com/aparajita/capacitor-secure-storage |

## 1. Preparar

```powershell
node -v                              # 26.13.0
cd "C:\caminho\do\projeto"           # o caminho tem espaços: usa sempre aspas
npm run mobile:install
npm run mobile:test                  # testes da app
npm run mobile:test:scripts          # testes dos scripts de configuração/verificação
```

Instala o **Android Studio** (https://developer.android.com/studio), abre-o uma vez e deixa-o instalar o **Android SDK** (SDK Platform e Platform-Tools).
Define as variáveis (PowerShell, utilizador atual; reabre o terminal depois):

```powershell
[Environment]::SetEnvironmentVariable("ANDROID_HOME", "$env:LOCALAPPDATA\Android\Sdk", "User")
[Environment]::SetEnvironmentVariable("JAVA_HOME", "C:\Program Files\Android\Android Studio\jbr", "User")   # (por validar o caminho)
```

## 2. A API a partir do telemóvel (desenvolvimento)

Dentro do telemóvel, `localhost` é o próprio telemóvel. A app recusa-o. Usa o **IP do computador** na rede (computador e telemóvel no **mesmo Wi-Fi**):

```powershell
Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -match '^(192\.168|10\.|172\.(1[6-9]|2\d|3[01]))' } | Select-Object InterfaceAlias, IPAddress
npm run mobile:config -- 192.168.1.50          # o teu IP; escreve apps/mobile/config/dev/config.json (não vai para o Git)
```

**Firewall** (PowerShell **como administrador**; só rede privada):

```powershell
New-NetFirewallRule -DisplayName "ASVATH API (desenvolvimento)" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow -Profile Private
```

**Backend:** o servidor já escuta em `0.0.0.0`. Autoriza a origem da app no CORS (`.env` do servidor, depois reinicia `server:dev`):

```
CORS_MOBILE_ORIGINS=http://localhost
```

(`http://localhost` é a origem do WebView do Capacitor com `androidScheme: http`, usado só no APK de debug. Em produção é `https://localhost`. **(por validar)**: confirma a origem real com `chrome://inspect` no Chrome do computador, no separador *Network* do WebView, cabeçalho `Origin`.)

Teste rápido no telemóvel (navegador): `http://192.168.1.50:3000/health` deve responder `ok`. Se não responder, é a firewall ou a rede.

## 3. HTTP só em desenvolvimento — e como não vai para produção

O Android bloqueia HTTP simples. A exceção existe **apenas** nas compilações *debug*, por duas vias independentes:

1. **Manifest só de debug:** `apps/mobile/android-overlays/debug/AndroidManifest.xml` é copiado para `android/app/src/debug/`. O Gradle só o junta às compilações *debug*; o APK *release* nunca o contém.
2. **Capacitor em modo dev:** `npm run mobile:android:debug` faz `cap sync` com `androidScheme: http` + `cleartext`. O modo normal (`mobile:sync`, `mobile:android:release`) é sempre produção (`https`, sem exceções).

Rede de segurança antes de distribuir: `npm run mobile:check-release` **falha** se encontrar HTTP/localhost/endereço de exemplo na configuração, `cleartext`, `androidScheme` ≠ `https`, `server.url`, `allowMixedContent`, `usesCleartextTraffic="true"` ou `debuggable="true"` no manifest principal. (Testado com ficheiros de exemplo; **não testado com um projeto Android real**.)

## 4. APK de debug

```powershell
npm run mobile:build:dev                                   # compila a app (modo desenvolvimento)
npm run mobile:android:add                                 # SÓ na primeira vez: cria apps\mobile\android
New-Item -ItemType Directory -Force "apps\mobile\android\app\src\debug" | Out-Null
Copy-Item "apps\mobile\android-overlays\debug\AndroidManifest.xml" "apps\mobile\android\app\src\debug\AndroidManifest.xml"
npm run mobile:android:debug                               # build dev + cap sync (modo dev) + abre o Android Studio
```

No Android Studio: espera o *Gradle sync* terminar → menu **Build ▸ Build Bundle(s) / APK(s) ▸ Build APK(s)**. O ficheiro fica em
`apps\mobile\android\app\build\outputs\apk\debug\app-debug.apk` **(por validar)**.

### Ícone e ecrã de arranque (splash)
Os originais estão em `apps/mobile/assets/` (`icon-only`, `icon-foreground`, `icon-background`, `splash`, em SVG e PNG; marca de registo ASVATH, sem imagens externas). Para os gerar em todos os tamanhos Android, **depois** de `android:add`:

```powershell
cd apps\mobile
npx @capacitor/assets generate --android      # (por validar: nome do comando e da pasta "assets" na versão atual)
```

## 5. Instalar no telemóvel

**Cabo (adb):** no telemóvel ativa **Opções de programador** (Definições ▸ Acerca do telefone ▸ tocar 7× em *Número da compilação*) e **Depuração USB**; liga o cabo e aceita o pedido.

```powershell
& "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" devices        # deve listar o telemóvel
& "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" install -r "apps\mobile\android\app\build\outputs\apk\debug\app-debug.apk"
```

**Sem cabo:** copia o `app-debug.apk` para o telemóvel (USB, email ou nuvem), abre-o e permite *Instalar apps desconhecidas* a essa aplicação quando o Android pedir.

Abre a app, entra com o administrador (ou um utilizador Consulta) e confirma que aparecem os dados de exemplo.

## 6. APK assinado para distribuição

1. **Endereço de produção:** edita `apps/mobile/config/prod/config.json` com o URL **HTTPS** real do servidor. No servidor: `CORS_MOBILE_ORIGINS=https://localhost`.
2. **Keystore (uma vez).** Guarda-o **fora do Git e do projeto** (ex.: `D:\Chaves\asvath\asvath-release.jks`):

```powershell
& "C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe" -genkeypair -v -keystore "D:\Chaves\asvath\asvath-release.jks" -alias asvath -keyalg RSA -keysize 2048 -validity 10000
```

   - O comando pede as palavras-passe e os dados do certificado: **escolhe-as tu e guarda-as num gestor de palavras-passe**.
   - **Faz cópia de segurança do `.jks` e das palavras-passe em, pelo menos, dois sítios fora do computador.** **Se os perderes, não consegues publicar atualizações da mesma app** (terias de a distribuir como app nova).
   - Nunca coloques o `.jks`, as palavras-passe ou um `keystore.properties` no repositório (o `.gitignore` já os exclui, mas não substitui o cuidado).
3. **Compilar para produção e verificar:**

```powershell
npm run mobile:android:release      # build de produção + cap sync + check:release + abre o Android Studio
```

   Se o `check:release` falhar, **não avances**: corrige o que indica.
4. **Assinar** (recomendado: assistente do Android Studio, que não grava palavras-passe no projeto):
   **Build ▸ Generate Signed App Bundle / APK… ▸ APK** → escolhe o `.jks`, escreve as palavras-passe na janela (deixa **Remember passwords desmarcado**) → variante **release** → *Finish*.
   O APK fica em `apps\mobile\android\app\release\app-release.apk` **(por validar)**.
5. Instala-o como na secção 5 (`adb install -r`).

## 7. Atualizar a versão

Em `apps/mobile/android/app/build.gradle`, bloco `defaultConfig`:

```gradle
versionCode 2          // inteiro que SOBE em cada versão distribuída (1, 2, 3, …); o Android recusa atualizar para um valor igual ou menor
versionName "0.3.0"    // texto visível ao utilizador
```

Mantém `versionName` coerente com `apps/mobile/package.json`. Depois: `mobile:android:release` e assinar de novo **com o mesmo keystore**.

## 8. Problemas frequentes

| Sintoma | Causa provável | O que fazer |
|---|---|---|
| Ecrã branco com "Não foi possível iniciar a aplicação…" | `config.json` em falta/inválido (`localhost`, HTTP sem `allowInsecureHttp`, URL mal escrito) | Lê a mensagem; corre `npm run mobile:config -- <IP>` e volta a compilar |
| "Não foi possível contactar o servidor" | IP errado, firewall, telemóvel noutra rede, backend desligado | Abre `http://IP:3000/health` no navegador do telemóvel; confere o IP (muda com o Wi-Fi) e a regra da firewall |
| Falha de CORS / pedido bloqueado | `CORS_MOBILE_ORIGINS` em falta ou origem diferente | Vê o `Origin` em `chrome://inspect`; põe exatamente essa origem no `.env` e reinicia o servidor |
| "Cleartext HTTP traffic not permitted" | Falta o manifest de debug, ou instalaste um APK de release com API em HTTP | Copia o overlay (secção 4); em produção usa HTTPS |
| `cap sync` pede a pasta de saída | Falta correr o build antes | `npm run mobile:build:dev` e repete |
| `npx cap doctor` aponta Node/Android | Versões fora do requisito | Segue as mensagens; não mudes o Node sem confirmar |
| *Gradle sync failed* | JDK errado ou SDK em falta | Usa o JDK do Android Studio (`File ▸ Settings ▸ Build ▸ Gradle ▸ Gradle JDK`); instala as ferramentas pedidas |
| `INSTALL_FAILED_UPDATE_INCOMPATIBLE` | O APK instalado foi assinado com outra chave (ex.: debug vs release) | Desinstala a app do telemóvel e instala de novo |
| `INSTALL_FAILED_VERSION_DOWNGRADE` | `versionCode` menor que o instalado | Sobe o `versionCode` |
| Sessão perdida ao minimizar | não esperado: o token fica no Keystore | Regista o caso (guia, passo 9); a sessão só expira pela duração definida no servidor |
