# apps/mobile

Aplicação do administrador (Ionic + Angular). Fase 2.

**Estado honesto:** o código foi escrito sem acesso à rede, por isso **nunca foi instalado, compilado nem testado** (só a lógica de `core/format.ts` foi verificada com Node/tsc). As versões do Angular e do Ionic são **por validar** (ver `docs/decisoes-fase2.md`).

Fora dos workspaces da raiz: tem `package.json` e `package-lock.json` próprios.

```powershell
npm run mobile:install
npm run mobile:dev
npm run mobile:test
npm run mobile:build
```
Corre em `http://localhost:8100`. O URL da API está em `public/config.json` (`apiUrl`); nunca no código.

Estrutura: `src/app/core` (config, sessão, interceptor, API, formatação), `src/app/pages`.
Sem Capacitor nativo nem push (Fase 3).
