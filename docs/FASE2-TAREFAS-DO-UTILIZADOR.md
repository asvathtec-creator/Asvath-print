# Fase 2 — O que tens de fazer (PowerShell, Windows)

Tudo o que dependia de ti. O M2 só fecha depois de percorreres isto. Corre os comandos **da pasta do projeto** (pode ter espaços e acentos; usa sempre `cd "caminho"` entre aspas).

> **Antes de começar:** o ficheiro `.env` (não vai para o Git) tem de ter as variáveis novas do `.env.example` (secção "Fase 2"). Se já tens `.env`, acrescenta `CORS_ORIGINS`, `SESSION_TTL_HOURS`, `AGENT_INACTIVE_AFTER_SECONDS`, `LOGIN_MAX_ATTEMPTS`, `LOGIN_WINDOW_MINUTES` e `DEFAULT_TIMEZONE`. Todas têm valor por omissão, por isso não é obrigatório para arrancar.
>
> **Atenção à porta da base de dados:** o teu `.env.example` local aponta para a porta **5434**, mas o `docker-compose.yml` publica a **5432**. Confirma que coincidem (`docker ps` mostra a porta) antes do passo 2.

## 1. Atualizar e verificar o backend
```powershell
git pull
nvm use 26.13.0
```
```powershell
node -v
```
Esperado: `v26.13.0`.
```powershell
npm ci
npm test
```
Esperado: sem falhas (os testes HTTP novos, que ficaram saltados no meu ambiente, correm agora). Se `npm ci` falhar por scripts de instalação, vê `docs/decisoes-fase2.md` (aprovação de scripts) e não contornes a proteção.

Instalar as duas apps (cada uma tem o seu `package-lock.json`):
```powershell
npm run web:install
npm run mobile:install
```
**Se falhar com conflito de versões do Angular/Ionic ou aviso de versão do Node:** copia a mensagem, não mudes o Node, e regista o problema (passo 9). É a parte que não consegui validar.
```powershell
npm run test:all
```
Esperado: testes do backend + da web + da app sem falhas. Se algum teste das apps falhar por motivo de configuração (builder de testes), anota o erro exato.

## 2. Base de dados local e migrações
```powershell
npm run db:up
npm run db:generate
npm run db:migrate:deploy
npm run db:diff
```
Esperado: a migração `20261129000000_users_and_sessions` é aplicada; `db:diff` sem diferenças. (Escrevi o SQL à mão sem acesso a PostgreSQL: se o `db:diff` mostrar diferenças, copia a saída.)
```powershell
npm run db:verify
```

## 3. Primeiro administrador
```powershell
npm run user:create -- --email o.teu@email.pt --name "O Teu Nome" --role ADMIN
```
Pede a palavra-passe duas vezes, **sem a mostrar** (mínimo 10 caracteres). Esperado: `Utilizador criado: ... (ADMIN).` Se pedires com `--password`, recusa de propósito.

## 4. Dados de exemplo (sintéticos)
```powershell
npm run seed:demo
```
Esperado: "Dados de exemplo (SINTÉTICOS) criados". Recusa-se se a base não for local.

## 5. Arrancar tudo (3 janelas do PowerShell)
```powershell
npm run server:dev
```
```powershell
npm run web:dev
```
```powershell
npm run mobile:dev
```
Backend em `http://localhost:3000`, dashboard em `http://localhost:4200`, app em `http://localhost:8100`.

### Lista de verificação — Dashboard (http://localhost:4200)
- **Login:** palavra-passe errada → mensagem "Email ou palavra-passe incorretos." (a mesma para email inexistente). Entrar com o admin → Visão geral.
- **Selo "Dados de exemplo"** visível na barra superior; linhas de exemplo com a etiqueta "Exemplo".
- **Visão geral:** total de trabalhos, páginas (com aviso "N trabalhos sem número de páginas"), computadores ativos (só os de exemplo com comunicação recente: PC-01 e PC-02), impressoras (4), evolução (alterna dia/semana/mês), atividade recente.
- **Histórico:** paginação; ordenar por colunas; filtros (datas, computador, impressora, utilizador, texto — incluindo `Orçamento`); "Detalhe". Os trabalhos de exemplo **sem páginas/utilizador/cópias** mostram **"—"** (nunca `null` nem `0`).
- **Computadores:** DEMO-PC-01/02 "Ligado", DEMO-PC-03 "Inativo", DEMO-PC-04 "Inativo" com "—" na última comunicação.
- **Impressoras:** lista por computador, com utilização e `*` onde faltam páginas.
- **Estatísticas:** por utilizador (inclui o grupo sem utilizador, mostrado como "—"), computador, impressora, evolução.
- **Relatórios:** escolhe datas e agrupamento, "Pré-visualizar", "Exportar CSV".
- **Estado dos agentes:** ligado/inativo, última comunicação, versão "—" (o agente ainda não a envia).
- **Utilizadores** (só ADMIN): criar um utilizador `VIEWER`; desativar/ativar; mudar papel; repor palavra-passe. Na tua própria linha, papel e "Desativar" estão desativados.

### Lista de verificação — App (http://localhost:8100)
- Login e "Sair". **Resumo:** indicadores, aviso de páginas em falta, atividade recente, puxar para atualizar.
- **Histórico:** pesquisa por nome, filtro Hoje/7/30 dias, rolagem infinita, detalhe ao tocar (campos ausentes com "—").
- **Equipamentos:** computadores, agentes e impressoras.

## 6. Permissões e rotas protegidas
1. Sai e entra com o utilizador `VIEWER` criado: **não** deve ver "Utilizadores" no menu, e abrir `http://localhost:4200/utilizadores` deve levar à Visão geral.
2. Sem sessão (janela anónima), `http://localhost:4200/historico` deve levar ao login.
3. No PowerShell (sem token → `401`):
```powershell
try { Invoke-RestMethod http://localhost:3000/api/v1/print-jobs } catch { $_.Exception.Response.StatusCode.value__ }
```
Esperado: `401`.
4. Com sessão `VIEWER`, `GET /api/v1/users` deve dar `403` (podes ver no separador Rede do navegador ao forçar a URL, ou confiar nos testes HTTP do passo 1).
5. Falhar o login 5 vezes seguidas com o mesmo email → à 6.ª aparece "Demasiadas tentativas" (429).

## 7. Exportar o CSV e abrir no Excel
Em **Relatórios**: período dos últimos 30 dias, agrupar por "Detalhe" → **Exportar CSV**. Abre o ficheiro com duplo clique no Excel. Confirma: acentos corretos (ex.: "Orçamento vinil perfurado"), colunas separadas, o documento `DEMO - Relatório mensal, versão "final"` numa só célula, `DEMO - =Teste de fórmula` mostrado como texto (com `'` à frente, não calculado), coluna "Dados de exemplo" = `sim`, campos ausentes vazios. Repete com "Por dia" e confere que os totais coincidem com os do ecrã.

## 8. A app em modo telemóvel e no telemóvel real (sem push)
- No navegador: F12 → modo de dispositivo (ícone de telemóvel) → recarrega `http://localhost:8100`.
- **No telemóvel real (opcional):** o PC e o telemóvel na mesma rede Wi-Fi. Descobre o IP do PC (`ipconfig`, "Endereço IPv4"). Arranca a app com `npm run mobile:dev -- --host 0.0.0.0` e o backend acessível; em `apps/mobile/public/config.json` põe `apiUrl` com `http://IP-DO-PC:3000/api/v1` e acrescenta `http://IP-DO-PC:8100` a `CORS_ORIGINS` no `.env` (reinicia o backend). Abre `http://IP-DO-PC:8100` no navegador do telemóvel. Pode ser preciso permitir as portas 3000 e 8100 na firewall do Windows (rede privada). **Desfaz estas alterações depois** (não commits o `config.json` com o teu IP). Push e Capacitor nativo são da Fase 3.

## 9. Registar problemas
Usa este formato (sem dados sensíveis, sem tokens nem palavras-passe):
```
Ecrã:
O que fiz:
O que esperava:
O que aconteceu:
```

## 10. Limpar os dados de exemplo antes de ligar dados reais
```powershell
npm run seed:demo:clear
```
Esperado: "Dados de exemplo removidos". Só apaga `DEMO-*`; dados reais ficam. O selo "Dados de exemplo" deixa de aparecer.

## 11. Fecho
Preenche e apresenta `docs/FASE2-FECHO.md` à direção.
