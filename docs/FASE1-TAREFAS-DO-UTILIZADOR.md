# Fase 1 · Tarefas que só tu podes fazer

Guia independente, por ordem. Todos os comandos são para **PowerShell** (Windows 10/11). Em cada passo: o que fazer, **o que deves ver** e **o que fazer se falhar**.

**Ordem (alterada):** A. Preparar o repositório → B. Validar o evento 307 → C. Desenvolvimento local (PostgreSQL local) → **D. Deploy e fecho do M1** (Neon e Railway ficam para o fim do projeto).

> **Honestidade sobre o estado:** este guia foi escrito com base no código entregue e na documentação atual do Prisma, Neon e Railway. **Nada daqui foi executado por mim** num Windows, num Docker, num PostgreSQL real, no Neon ou no Railway (o ambiente de desenvolvimento não tem rede, nem Docker, nem PostgreSQL, nem Windows). O que foi executado e verificado está no relatório final. Onde algo depende de verificação real aparece "**por validar**".
>
> **Segurança:** nunca coles tokens, ligações a bases de dados remotas ou o conteúdo do `.env` em chats, e-mails ou no Git. As credenciais do PostgreSQL local (`asvath` / `asvath_dev`) são só locais: a porta só fica aberta em `127.0.0.1`.

Legenda: **PC-DEV** = o teu computador de desenvolvimento · **PC-EMPRESA** = o computador da empresa com a impressora (pode ser o mesmo, se tiver impressora).

---

## A. Preparar o repositório (PC-DEV)

### 1. Obter o projeto fora do OneDrive

```powershell
mkdir $HOME\Dev -Force
Expand-Archive $HOME\Downloads\ASVATH-PRINT-MONITOR.zip -DestinationPath $HOME\Dev
cd $HOME\Dev\ASVATH-PRINT-MONITOR
git log --oneline
```

**Deves ver:** a lista de commits, incluindo o teu `chore: aprovar scripts de instalacao do prisma e esbuild` e, por cima, os commits novos (PostgreSQL local, escolha do adaptador, testes).
**Se já tinhas uma pasta do projeto:** renomeia-a antes de extrair. Este zip continua o histórico que já tens.

### 2. Instalar e testar

```powershell
node -v
npm install
npm test
```

**Porque tens de voltar a correr `npm install`:** foram acrescentados `@prisma/adapter-pg` e `pg` ao `apps/server/package.json` (necessários para ligar a um PostgreSQL local). O `package-lock.json` entregue **ainda não os inclui** (não consegui gerá-lo sem rede); o `npm install` atualiza-o.

**Deves ver (esperado, por validar):**
- `npm install` sem erros. Se o npm pedir aprovação de scripts de instalação de algum pacote novo, diz-me qual (os de `prisma`, `@prisma/engines` e `esbuild` já estão aprovados em `allowScripts`, **com a versão fixada**: se o Prisma subir de versão, a chave `prisma@7.10.1` tem de ser atualizada).
- `npm test` sem falhas. Ficam "skipped" os testes HTTP (Express) **só se** o Express não estiver instalado; com o `npm install` feito devem correr pela primeira vez aqui (nunca foram executados antes). O teste de integração fica "skipped" (corre no passo 12).

Depois:

```powershell
git add package-lock.json
git commit -m "chore: atualizar package-lock.json (adapter-pg)"
```

**Se falhar:** cola a saída exata do comando (sem segredos).

### 3. Pôr o repositório GitHub privado

GitHub → `asvathtec-creator/Asvath-print` → **Settings** → **General** → **Danger Zone** → **Change repository visibility** → **Make private**.

### 4. Fazer o push

```powershell
git remote -v
git push -u origin main
```

**Deves ver:** o Git Credential Manager abre o navegador (se necessário) e o código aparece no GitHub.
**Se falhar com "rejected":** o repositório remoto tem commits que não tens. Diz-me o que contém antes de forçares seja o que for.

---

## B. Validar o evento 307 do Windows (PC-EMPRESA ou outro Windows com impressora)

Este passo condiciona o agente e **não precisa de Neon, Railway, nem de base de dados**: `inspect` e `dry-run` só leem e mostram.

### 5. Preparar o computador

Instala **Node.js 26 (LTS)** (https://nodejs.org) e **Git**. Obtém o projeto (se for outro computador, inicia sessão no GitHub quando pedido):

```powershell
mkdir C:\ASVATH -Force
cd C:\ASVATH
git clone https://github.com/asvathtec-creator/Asvath-print.git
cd Asvath-print
npm install -w apps/agent -w shared
```

*(Se o `npm install -w ...` der erro, usa `npm install`; é mais pesado mas equivalente. **Por validar**.)*

Se estiveres no PC-DEV, já tens o projeto e podes saltar para o passo 6.

### 6. Verificar/ativar o registo e imprimir um teste

```powershell
npm run agent:check-log
```

**Deves ver:** "Ativo: True". Se estiver desativado, abre o PowerShell **como Administrador** e corre:

```powershell
cd C:\ASVATH\Asvath-print
npm run agent:check-log -- --enable
```

Depois imprime um documento de teste na impressora real (Definições → Impressoras e scanners → a impressora → **Imprimir página de teste**, ou um PDF). Faz também uma impressão com **mais de uma página** e outra com **várias cópias**, para veres que campos vêm.

> **Plano B (sem acesso ao PC-EMPRESA):** imprime para a impressora virtual **Microsoft Print to PDF**. Valida o agente e o caminho até à base de dados, mas **não prova** que as impressoras reais da ASVATH geram o evento 307, nem que trazem páginas, tamanho ou utilizador, nem o comportamento com impressoras de rede ou outros utilizadores. O M1 exige impressões reais da empresa.

**Se "Registo não encontrado":** diz-me a versão do Windows e cola a mensagem.

### 7. Inspecionar e fazer o dry-run

```powershell
npm run agent:inspect
npm run agent:dry-run
```

**Deves ver:**
- Impressoras instaladas, utilizador atual e os eventos 307 com **todas as propriedades e o seu índice**.
- A tabela de autovalidação (campo → índice → OK / suspeito / não encontrado).
- Um ficheiro em `docs\private\inspect-...json` (fora do Git).
- No dry-run, os eventos normalizados e **nada enviado**.

Preenche `docs\fase1-validacao-eventos.md` (por computador e impressora).

### 8. Ponto de decisão

- Campos obrigatórios (`printerName`, `documentName`, `sizeBytes`, `pages`) em **OK** → segue para C.
- **suspeito** ou **não encontrado** → envia-me o JSON de `docs\private` e a tabela. Só `apps/agent/src/eventMapping.js` será ajustado. Depois repete o passo 7.

O agente **recusa enviar** enquanto os campos obrigatórios não forem OK. Se `windowsUser` aparecer "não encontrado", pode não ter havido evento do utilizador atual: imprime com esse utilizador (esse campo não bloqueia o envio).

---

## C. Desenvolvimento local (PC-DEV): PostgreSQL local

Tudo corre no teu computador: PostgreSQL local, backend em `http://localhost:3000` e agente a enviar para lá. Não precisas de Neon nem de Railway.

### 9. Instalar o PostgreSQL local

**Recomendado: Docker Desktop + `docker-compose`.** É um só comando para arrancar e outro para apagar tudo e recomeçar.

1. Instala o **Docker Desktop** (https://www.docker.com/products/docker-desktop). No Windows 10 precisa de WSL 2 e de virtualização ativa na BIOS; o instalador guia-te (pode pedir reinício). Confirma a licença para a tua empresa. **Por validar na tua máquina.**
2. Confirma:

```powershell
docker --version
docker compose version
```

**Alternativa sem Docker (9B): PostgreSQL nativo.** Usa-a se o Docker Desktop não correr no teu computador.

1. Instala o PostgreSQL 16 ou 17 (https://www.postgresql.org/download/windows/), com a palavra-passe do utilizador `postgres` à tua escolha e porta **5432**.
2. Cria o utilizador e as bases de dados (pede a palavra-passe do `postgres`; ajusta o número da versão no caminho):

```powershell
cd $HOME\Dev\ASVATH-PRINT-MONITOR
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -U postgres -f scripts\local-db\create-local-db.sql
```

3. Nos passos seguintes ignora os comandos `npm run db:up/db:down/db:reset` (são só do Docker).

### 10. Configurar o `.env`

```powershell
copy .env.example .env
```

O `.env.example` já traz os URL **locais** (`127.0.0.1:5432`, utilizador `asvath`, bases `asvath_print_dev` e `asvath_print_test`). Não precisas de editar nada. Se já tinhas um `.env` da versão anterior (com `DATABASE_URL=` vazio), apaga-o e copia de novo.

### 11. Arrancar o PostgreSQL (só Docker)

```powershell
npm run db:up
```

**Deves ver (por validar):** o contentor `asvath-print-db` a ficar "healthy" (o comando só termina quando está pronto). Para ver: `docker ps`.
**Se falhar:** *porta 5432 ocupada* → tens outro PostgreSQL a correr; pára-o ou usa a alternativa nativa. *Docker não responde* → abre o Docker Desktop e espera que fique a verde.

### 12. Validar a migração e a camada Prisma contra o PostgreSQL real (o passo mais importante)

```powershell
npm run db:verify
```

Este comando usa **só a base de testes** (`asvath_print_test`) e faz, por ordem: (1) gera o cliente Prisma; (2) aplica a migração inicial (`migrate deploy`); (3) confirma que o `schema.prisma` e a base de dados coincidem (`migrate diff --exit-code`); (4) corre o teste de integração (estrutura real das tabelas, idempotência, corridas simultâneas, `BigInt`, acentos, JSON, chaves únicas e chaves estrangeiras).

**Deves ver:** os 4 passos a passar e no fim `VERIFICAÇÃO COMPLETA: OK`.

**Se falhar — cola-me o resultado completo.** Pontos conhecidos por validar, porque nunca correram:
- *Passo 1:* se o `prisma generate` falhar ou o cliente não importar, é a configuração do gerador (Prisma 7).
- *Passo 2:* erro de sintaxe SQL → a migração foi escrita à mão e **não foi validada em PostgreSQL**; será corrigida a partir do teu resultado. (O teste estático do schema contra a migração passa, mas não substitui isto.)
- *Passo 3:* código 2 → a base de dados difere do schema.
- *Passo 4:* o teste `violação de chave única real é reconhecida` diz-me se o erro do adaptador tem o formato esperado; o `corrida: 25 pedidos simultâneos` valida a idempotência com PostgreSQL real.
- Se o `tsx --test` não funcionar com o cliente gerado, diz-me: há alternativa.

### 13. Aplicar a migração à base de desenvolvimento e ver as tabelas

```powershell
npm run db:migrate:deploy
```

Para ver as tabelas:

```powershell
npm run db:studio
```

(abre o Prisma Studio no navegador), ou, só com Docker:

```powershell
docker exec -it asvath-print-db psql -U asvath -d asvath_print_dev -c "\dt"
```

**Deves ver:** `Agent`, `Computer`, `PrintJob`, `Printer` e `_prisma_migrations`.

### 14. Arrancar o backend local

```powershell
npm run server:dev
```

Noutra janela:

```powershell
Invoke-RestMethod http://localhost:3000/health
```

**Deves ver:** `status: ok` e `db: ok`. Mantém a janela do servidor aberta.

### 15. Criar o agente local

```powershell
npm run agent:create -- --hostname NOME-DO-PC --name "PC local de teste"
```

`NOME-DO-PC` é o nome do computador onde o agente vai correr (`hostname`). Guarda o token que aparece (só é mostrado uma vez).

### 16. Correr o agente contra o backend local

Cria `apps\agent\.env` a partir de `apps\agent\.env.example` e preenche:

```
AGENT_BACKEND_URL=http://localhost:3000
AGENT_TOKEN=<o token do passo 15>
AGENT_HOSTNAME=NOME-DO-PC
```

(O `http` só é aceite para `localhost`; com um URL remoto o agente exige HTTPS.) Depois:

```powershell
npm run agent:start
```

**Deves ver:** "agente iniciado" e, depois, "ciclo concluído" com `created` ≥ 1 (a primeira execução envia as últimas 24 h de impressões). Confirma na base de dados local:

```powershell
Get-Content scripts\local-db\ultimas-impressoes.sql | docker exec -i asvath-print-db psql -U asvath -d asvath_print_dev
```

(nativo: `& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -U asvath -d asvath_print_dev -f scripts\local-db\ultimas-impressoes.sql`)

**Deves ver:** as impressões, e `eventkeys_duplicados = 0`.

### 17. Testes de impressão em local

Segue `docs\fase1-testes-impressao.md` para os cenários 1 a 10 contra o backend local (o 11 e as impressoras reais da empresa ficam para a secção D). Notas:
- **Teste 7** (reenvio): pára o agente, baixa `lastRecordId` em `apps\agent\state\state.json`, arranca; o log mostra `duplicate` e a contagem não aumenta.
- **Teste 8** (token inválido): altera o último carácter do `AGENT_TOKEN`; o log mostra "credencial recusada".
- **Teste 9** (payload inválido): `Set-Content payload.json '{"eventKey":"NOME-DO-PC:1:1"}'` e `curl.exe -i -X POST http://localhost:3000/api/v1/events/print-jobs -H "Authorization: Bearer <token>" -H "Content-Type: application/json" --data-binary "@payload.json"` → `400`.
- **Teste 10** (backend em baixo): pára o `server:dev`, imprime, volta a arrancar; o evento chega no ciclo seguinte, sem duplicar.

Recomeçar do zero (Docker): `npm run db:reset` (apaga **todos** os dados locais) e repete os passos 13 e 15.

**Resultado esperado desta secção:** a Fase 1 funciona ponta a ponta no teu computador. **Isto não fecha o M1** (exige Neon, Railway e impressões reais da empresa).

---

## D. Deploy e fecho do M1 (no fim do projeto)

Só nesta secção entram o Neon e o Railway. Como o desenvolvimento é local, precisas de **um** projeto Neon (produção).

### 18. Neon (produção)

1. https://console.neon.tech → **New Project** → `asvath-print-prod` (região perto do Railway, por exemplo Frankfurt; **por validar**).
2. **Connect** → copia as duas ligações: **agrupada (pooled)** (hostname com `-pooler`) e **direta** (sem `-pooler`).

**Nota sobre o driver:** para hosts `*.neon.tech` o servidor usa automaticamente o adaptador do Neon (`@prisma/adapter-neon`); para o PostgreSQL local usa `@prisma/adapter-pg`. O caminho do Neon **nunca foi testado**. Se houver erro de ligação no deploy, define `DB_ADAPTER=pg` no Railway (e diz-me o erro).

### 19. Railway: criar o serviço e publicar

1. https://railway.com → **New Project** → **Deploy from GitHub repo** → autoriza o repositório privado `Asvath-print`.
2. **Variables** do serviço:

| Variável | Valor |
|---|---|
| `DATABASE_URL` | ligação **agrupada** do Neon (prod) |
| `DIRECT_URL` | ligação **direta** do Neon (prod) |
| `NODE_ENV` | `production` |
| `RAILPACK_NODE_VERSION` | `26` |
| `STORE_RAW_EVENT` | `false` |
| `MAX_BODY_KB` | `256` |

**Não definas `PORT`** (o Railway define-a).

3. **Settings** do serviço (o `railway.json` está descontinuado e não foi usado):

| Campo | Valor |
|---|---|
| Root Directory | (vazio: raiz do repositório; **por validar**) |
| Build Command | `npm run db:generate` |
| Pre-deploy Command | `npm run db:migrate:deploy` |
| Start Command | `npm run server:start` |
| Healthcheck Path | `/health` |
| Healthcheck Timeout | `300` |

4. **Settings → Networking → Generate Domain**. Verifica:

```powershell
Invoke-RestMethod https://O-TEU-SERVICO.up.railway.app/health
```

**Deves ver:** `status: ok`, `db: ok`. Logs: **Deployments** → deploy atual → **View logs**.
**Se falhar:** copia as últimas linhas do log (sem segredos). Causas prováveis: variável em falta ("Configuração inválida"), Node antigo (confirma `RAILPACK_NODE_VERSION`), comando de build/pre-deploy, ou o driver do Neon (ver passo 18).

### 20. Criar o token do agente (produção)

No PC-DEV, só nesta janela (não grava nada no `.env`; a variável da sessão tem prioridade sobre o `.env`):

```powershell
$env:DATABASE_URL = "COLA-AQUI-A-LIGACAO-AGRUPADA-DO-NEON"
npm run agent:create -- --hostname NOME-DO-PC --name "PC Gráfica - Balcão"
Remove-Item Env:DATABASE_URL
```

`NOME-DO-PC` = nome real do computador da empresa (`hostname`). Guarda o token num gestor de palavras-passe (só aparece uma vez).

### 21. Agente no PC-EMPRESA contra o backend publicado

Em `apps\agent\.env` do PC-EMPRESA: `AGENT_BACKEND_URL=https://O-TEU-SERVICO.up.railway.app`, `AGENT_TOKEN`, `AGENT_HOSTNAME`. **Este computador não precisa de `DATABASE_URL`.**

```powershell
npm run agent:start
```

**Deves ver:** "ciclo concluído" com `created` ≥ 1. Confirma no **Neon → SQL Editor** com o conteúdo de `scripts\local-db\ultimas-impressoes.sql`.

### 22. Testes de impressão reais (cenários 1 a 11)

Repete em produção, com as impressoras reais da empresa, os cenários de `docs\fase1-testes-impressao.md` (incluindo o 11: Windows 10 e Windows 11) e regista os resultados. O 8 (agente inativo) faz-se no SQL Editor do Neon: `UPDATE "Agent" SET "active" = false WHERE "computerId" = (SELECT "id" FROM "Computer" WHERE "hostname" = 'NOME-DO-PC');` e **repõe** `true` no fim.

### 23. Verificação automática do M1 (PC-DEV)

```powershell
$env:DATABASE_URL = "COLA-AQUI-A-LIGACAO-AGRUPADA-DO-NEON"
$env:M1_BACKEND_URL = "https://O-TEU-SERVICO.up.railway.app"
npm run m1:check
Remove-Item Env:DATABASE_URL, Env:M1_BACKEND_URL
```

**Deves ver:** `/health`, computadores, agentes ativos, impressões gravadas e duplicados (esperado 0). O resumo é escrito em `docs\FASE1-FECHO.md`.

### 24. Limitações e aprovação da direção

Preenche as limitações (por impressora e por Windows) em `docs\fase1-validacao-eventos.md`, `docs\fase1-testes-impressao.md` e `docs\FASE1-FECHO.md`. Apresenta o `docs\FASE1-FECHO.md` à direção; se aprovar, avança-se para a Fase 2.

### 25. Guardar o trabalho

```powershell
git add docs
git commit -m "docs: resultados da validação e dos testes da Fase 1"
git push
```

Não faças commit de `docs\private\` (já ignorado) nem de ficheiros `.env`.
