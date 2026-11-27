# Fase 1 · Tarefas que só tu podes fazer

Guia independente, por ordem. Todos os comandos são para **PowerShell** (Windows 10/11). Em cada passo: o que fazer, **o que deves ver** e **o que fazer se falhar**.

> **Honestidade sobre o estado:** tudo o que está aqui foi escrito com base no código entregue e na documentação atual do Neon, Prisma e Railway. **Nenhum destes passos foi executado** (o ambiente de desenvolvimento não tem Windows, nem acesso à tua conta, ao Neon ou ao Railway). Onde algo depende de verificação real aparece "**por validar**".
>
> **Segurança:** nunca coles tokens, ligações à base de dados ou o conteúdo do `.env` em chats, e-mails ou no Git.

Legenda dos computadores: **PC-DEV** = o teu computador de desenvolvimento · **PC-EMPRESA** = o computador da empresa com a impressora.

---

## A. Preparar o repositório (PC-DEV)

### 1. Obter o projeto fora do OneDrive

```powershell
mkdir $HOME\Dev -Force
Expand-Archive $HOME\Downloads\ASVATH-PRINT-MONITOR.zip -DestinationPath $HOME\Dev
cd $HOME\Dev\ASVATH-PRINT-MONITOR
git log --oneline
```

**Deves ver:** uma lista de commits (o zip já traz o histórico Git e o `origin` configurado).
**Se falhar:** se já tinhas uma pasta do projeto de um passo anterior, renomeia-a antes de extrair.
**Nota:** os commits foram criados com o autor "Claude". Podes deixá-los assim ou refazer o autor mais tarde.

### 2. Instalar e testar

```powershell
node -v
npm install
npm test
```

**Deves ver (esperado, por validar):**
- `node -v` → `v26.x`.
- `npm install` sem erros; cria `package-lock.json` (será necessário fazer commit dele no passo 4).
- `npm test` sem falhas. Nos testes do servidor, os 5 testes HTTP (Express) correm pela primeira vez aqui — **nunca foram executados antes**. Fica "skipped" apenas o teste de integração com BD real.

**Se falhar:** cola a saída exata do comando que falhou (sem segredos). Um erro nos testes HTTP é plausível por serem os primeiros a correr com Express real.

### 3. Pôr o repositório GitHub privado

GitHub → `asvathtec-creator/Asvath-print` → **Settings** → **General** → **Danger Zone** → **Change repository visibility** → **Make private**.

**Deves ver:** o ícone "Private" junto ao nome do repositório.

### 4. Fazer o push (um único)

```powershell
git remote -v
git add package-lock.json
git commit -m "chore: package-lock.json"
git push -u origin main
```

**Deves ver:** o Git Credential Manager abre o navegador para iniciares sessão; depois o push termina e o código aparece no GitHub.
**Se falhar com "rejected":** o repositório remoto não está vazio. Diz-me o que contém antes de forçares seja o que for.

---

## B. Criar a infraestrutura (painéis)

### 5. Neon: bases de dados de desenvolvimento e de produção

1. https://console.neon.tech → **New Project**.
2. Cria **dois projetos**: `asvath-print-dev` e `asvath-print-prod` (bases de dados distintas). Escolhe a região mais próxima do Railway (por exemplo Frankfurt, `aws-eu-central-1`; **por validar** qual a melhor para ti).
3. Em cada projeto, clica em **Connect** e copia as **duas** ligações:
   - **agrupada (pooled)**: o hostname tem `-pooler` → vai para `DATABASE_URL`;
   - **direta (unpooled)**: sem `-pooler` → vai para `DIRECT_URL`.

**Deves ver:** dois URL por projeto, ambos a começar por `postgresql://`.

### 6. `.env` local, migração e verificação (PC-DEV, base de DESENVOLVIMENTO)

```powershell
copy .env.example .env
notepad .env
```

No `.env`, preenche **só** `DATABASE_URL` e `DIRECT_URL` com as ligações do projeto **dev**. Depois:

```powershell
npm run db:generate
npm run db:migrate:deploy
```

**Deves ver (por validar):**
- `db:generate` a gerar o cliente Prisma em `apps/server/src/generated/prisma`.
- `db:migrate:deploy` a aplicar a migração `20261126000000_init`.

Confirma as tabelas no Neon → **SQL Editor** (projeto dev):

```sql
SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY 1;
```

**Deves ver:** `Agent`, `Computer`, `PrintJob`, `Printer` e `_prisma_migrations`.

Verificação extra (opcional): `cd apps/server; npx prisma migrate status; cd ../..` → "Database schema is up to date".

**Se falhar:**
- *"Cannot resolve environment variable / url"* → falta `DIRECT_URL` no `.env`.
- *Erro de bloqueio (advisory lock / P1002)* → a `DIRECT_URL` está a usar a ligação agrupada; usa a direta (sem `-pooler`).
- *Erro de sintaxe no SQL da migração* → a migração foi escrita à mão (sem Prisma disponível no desenvolvimento). Cola o erro.
- *`db:generate` falha a importar* → cola o erro (a configuração do gerador segue a documentação do Prisma 7, mas **não foi executada**).

Teste local do servidor (opcional):

```powershell
npm run server:dev
# noutra janela:
Invoke-RestMethod http://localhost:3000/health
```

**Deves ver:** `status: ok` e `db: ok`. Para o servidor com Ctrl+C.

### 7. Railway: criar o serviço e publicar

1. https://railway.com → **New Project** → **Deploy from GitHub repo** → autoriza o acesso ao repositório privado `Asvath-print` → escolhe-o.
2. No serviço, separador **Variables**, adiciona (valores do projeto Neon **prod**):

| Variável | Valor |
|---|---|
| `DATABASE_URL` | ligação **agrupada** (prod) |
| `DIRECT_URL` | ligação **direta** (prod) |
| `NODE_ENV` | `production` |
| `RAILPACK_NODE_VERSION` | `26` |
| `STORE_RAW_EVENT` | `false` |
| `MAX_BODY_KB` | `256` |

**Não definas `PORT`:** o Railway define-a sozinho.

3. Separador **Settings** do serviço (a configuração faz-se no painel; o `railway.json` está descontinuado e não foi usado):

| Campo | Valor |
|---|---|
| Root Directory | (vazio: raiz do repositório, porque é um monorepositório com workspaces; **por validar**) |
| Build Command | `npm run db:generate` |
| Pre-deploy Command | `npm run db:migrate:deploy` |
| Start Command | `npm run server:start` |
| Healthcheck Path | `/health` |
| Healthcheck Timeout | `300` |

4. **Settings → Networking → Generate Domain**. Copia o URL `https://....up.railway.app`.
5. Faz **Deploy** (ou espera pelo automático) e verifica:

```powershell
Invoke-RestMethod https://O-TEU-SERVICO.up.railway.app/health
```

**Deves ver:** `status: ok`, `db: ok`.
**Logs:** serviço → **Deployments** → deploy atual → **View logs** (separadores de build, pre-deploy e runtime).
**Se falhar:** copia as últimas linhas do log (sem segredos). Causas prováveis: variável em falta (o servidor imprime "Configuração inválida" e diz qual), Node numa versão antiga (confirma `RAILPACK_NODE_VERSION`), comando de build/pre-deploy mal escrito.

### 8. Criar o token do agente (produção)

O agente do PC-EMPRESA tem de existir na base de dados **prod**. No PC-DEV, só nesta janela do PowerShell (não grava nada no `.env`):

```powershell
$env:DATABASE_URL = "COLA-AQUI-A-LIGACAO-AGRUPADA-PROD"
npm run agent:create -- --hostname NOME-DO-PC --name "PC Gráfica - Balcão"
Remove-Item Env:DATABASE_URL
```

`NOME-DO-PC` tem de ser o nome real do computador da empresa (corre `hostname` lá para o confirmar).

**Deves ver:** "Computador criado", "Agente criado" e uma linha `asv_...` (o **token**, mostrado uma única vez).
**Guarda o token já** num gestor de palavras-passe. Se o perderes, cria outro agente (o anterior pode ser desativado na BD).
**Se falhar:** "Configuração inválida" → a variável não ficou definida; repete o comando na mesma janela.

---

## C. Validar os eventos no computador da empresa (PC-EMPRESA)

### 9. Instalar e configurar o agente

1. Instala **Node.js 26 (LTS)** (https://nodejs.org) e **Git**.
2. Obtém o projeto (inicia sessão no GitHub quando pedido):

```powershell
mkdir C:\ASVATH -Force
cd C:\ASVATH
git clone https://github.com/asvathtec-creator/Asvath-print.git
cd Asvath-print
npm install -w apps/agent -w shared
```

*(Se o `npm install -w ...` der erro, usa `npm install`; é mais pesado mas equivalente. **Por validar**.)*

3. Configura o agente:

```powershell
copy apps\agent\.env.example apps\agent\.env
notepad apps\agent\.env
```

Preenche `AGENT_BACKEND_URL` (o URL do Railway), `AGENT_TOKEN` (do passo 8) e `AGENT_HOSTNAME` (o nome do PC, igual ao do passo 8). **Este computador não precisa de `DATABASE_URL`.**

### 10. Verificar/ativar o registo e imprimir um teste

```powershell
npm run agent:check-log
```

**Deves ver:** "Ativo: True". Se estiver desativado, abre o PowerShell **como Administrador** e corre:

```powershell
cd C:\ASVATH\Asvath-print
npm run agent:check-log -- --enable
```

Depois imprime um documento de teste na impressora real (por exemplo: Definições → Impressoras e scanners → a impressora → **Imprimir página de teste**, ou um PDF).

> **Plano B (sem acesso ao PC-EMPRESA):** num Windows de teste, imprime para a impressora virtual **Microsoft Print to PDF**. Isto valida o agente e o caminho até à BD, mas **não prova** que as impressoras reais da ASVATH geram o evento 307, nem que trazem páginas, tamanho ou utilizador, nem o comportamento com impressoras de rede ou outros utilizadores. O M1 exige impressões reais da empresa.

**Se "Registo não encontrado":** diz-me a versão do Windows e cola a mensagem.

### 11. Inspecionar e fazer o dry-run

```powershell
npm run agent:inspect
npm run agent:dry-run
```

**Deves ver:**
- Impressoras instaladas, utilizador atual e os eventos 307 com **todas as propriedades e o seu índice**.
- A tabela de autovalidação (campo → índice → OK / suspeito / não encontrado).
- Um ficheiro em `docs\private\inspect-...json` (fora do Git).
- No dry-run, os eventos normalizados em JSON e **nada enviado**.

Preenche `docs\fase1-validacao-eventos.md` com o que viste (por computador e impressora).

### 12. Ponto de decisão

- Se a autovalidação mostrar **OK** nos campos obrigatórios (`printerName`, `documentName`, `sizeBytes`, `pages`) → segue para o passo 13.
- Se mostrar **suspeito** ou **não encontrado** → envia-me o JSON de `docs\private` e a tabela. Só o ficheiro `apps/agent/src/eventMapping.js` será ajustado. Depois repete o passo 11.

O agente **recusa enviar** enquanto os campos obrigatórios não forem OK (aparece "mapeamento ... NÃO VALIDADO" no log).

> Nota: se `windowsUser` aparecer "não encontrado", pode simplesmente não ter havido nenhum evento do utilizador atual; imprime com esse utilizador. Esse campo não bloqueia o envio.

---

## D. Ligação ponta a ponta e testes reais

### 13. Correr o agente contra o backend publicado

```powershell
npm run agent:start
```

**Deves ver:** "agente iniciado", depois "ciclo concluído" com `created` ≥ 1 (na primeira execução envia as últimas 24 h de impressões). Deixa a janela aberta. O log fica em `apps\agent\logs\agent.log`.

Confirma na BD **prod** (Neon → SQL Editor) com a consulta de `docs\fase1-testes-impressao.md`.

Se aparecer "credencial recusada (401/403)": token errado/agente inativo. Se aparecer erro de configuração: confirma o `AGENT_BACKEND_URL`.

### 14. Executar os testes de impressão (cenários 1 a 11)

Segue `docs\fase1-testes-impressao.md` e regista cada resultado. Comandos úteis:

**Teste 9: payload inválido** (esperado `400`, nenhum registo novo):

```powershell
Set-Content payload.json '{"eventKey":"NOME-DO-PC:1:1"}'
curl.exe -i -X POST "https://O-TEU-SERVICO.up.railway.app/api/v1/events/print-jobs" -H "Authorization: Bearer COLA-O-TOKEN" -H "Content-Type: application/json" --data-binary "@payload.json"
Remove-Item payload.json
```

**Teste 8: token inválido** (esperado `401`):

```powershell
curl.exe -i -X POST "https://O-TEU-SERVICO.up.railway.app/api/v1/events/print-jobs" -H "Authorization: Bearer asv_tokenerrado" -H "Content-Type: application/json" --data-binary "[]"
```

**Teste 8 (agente inativo):** no SQL Editor do Neon, `UPDATE "Agent" SET "active" = false WHERE "computerId" = (SELECT "id" FROM "Computer" WHERE "hostname" = 'NOME-DO-PC');` e **repõe** com `true` no fim.

**Teste 7 (reenvio do mesmo evento):** pára o agente (Ctrl+C), abre `apps\agent\state\state.json`, baixa `lastRecordId` em 1 ou 2, grava e arranca de novo. No log deve aparecer `duplicate` ≥ 1 e o número de registos na BD **não aumenta**.

**Teste 10 (backend indisponível):** desliga a rede, imprime, vê o erro no log ("envio falhou"), religa a rede e confirma que o evento chega no ciclo seguinte, sem duplicar.

### 15. Verificação automática do M1 (PC-DEV)

```powershell
$env:DATABASE_URL = "COLA-AQUI-A-LIGACAO-AGRUPADA-PROD"
$env:M1_BACKEND_URL = "https://O-TEU-SERVICO.up.railway.app"
npm run m1:check
Remove-Item Env:DATABASE_URL, Env:M1_BACKEND_URL
```

**Deves ver:** uma tabela com `/health`, computadores, agentes ativos, impressões gravadas e duplicados (esperado 0); o resumo é escrito em `docs\FASE1-FECHO.md`.

---

## E. Fecho

### 16. Limitações

Preenche as limitações observadas (por impressora e por Windows) em `docs\fase1-validacao-eventos.md`, `docs\fase1-testes-impressao.md` e `docs\FASE1-FECHO.md`.

### 17. Aprovação da direção

Apresenta `docs\FASE1-FECHO.md` à direção. Se aprovar, avança-se para a Fase 2.

### 18. Guardar o trabalho no GitHub

```powershell
git add docs
git commit -m "docs: resultados da validação e dos testes da Fase 1"
git push
```

Não faças commit de `docs\private\` (já está ignorado) nem de ficheiros `.env`.
