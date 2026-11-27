// npm run db:verify  -  valida a migração inicial e a camada Prisma contra um PostgreSQL REAL (local).
// Só toca na base de dados de TESTES (DATABASE_URL_TEST); nunca na de desenvolvimento nem na de produção.
//   1. gera o cliente Prisma
//   2. aplica as migrações à base de testes (prisma migrate deploy)
//   3. confirma que o schema.prisma e a base de dados coincidem (prisma migrate diff --exit-code)
//   4. corre o teste de integração (estrutura real da BD, idempotência, corridas, BigInt, UTF-8)
import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadEnvFiles } from '@asvath/shared';
import { checkTestDatabase } from '../src/db/safety.js';

const here = dirname(fileURLToPath(import.meta.url));
const serverDir = resolve(here, '..');

/** Descreve a BD sem palavra-passe: host:porta/nome. */
export function describeDb(url) {
  try {
    const u = new URL(url);
    return `${u.hostname}${u.port ? `:${u.port}` : ''}${u.pathname}`;
  } catch {
    return '(URL inválido)';
  }
}

/**
 * Constrói os passos. TODOS usam a base de TESTES: DIRECT_URL (lido pelo prisma.config.ts) é
 * substituído por DATABASE_URL_TEST em cada passo, para as migrações nunca tocarem noutra base de dados.
 */
export function buildSteps(env) {
  const testUrl = env.DATABASE_URL_TEST ?? '';
  const guard = checkTestDatabase(testUrl, env.DATABASE_URL ?? '');
  if (!guard.ok) return { ok: false, reason: guard.reason, steps: [] };
  const testEnv = { ...env, DIRECT_URL: testUrl, DATABASE_URL_TEST: testUrl };
  return {
    ok: true,
    target: describeDb(testUrl),
    steps: [
      { name: 'Gerar o cliente Prisma', args: ['run', 'db:generate'], env: testEnv },
      {
        name: 'Aplicar as migrações à base de testes (migrate deploy)',
        args: ['run', 'db:migrate:deploy'],
        env: testEnv,
        hint: 'Se a ligação foi recusada, arranque a base de dados: npm run db:up (e confirme as portas/credenciais do .env).',
      },
      {
        name: 'Esquema e base de dados coincidem (migrate diff --exit-code)',
        args: ['run', 'db:diff'],
        env: testEnv,
        hint: 'Código 2 = a base de dados difere do schema.prisma: a migração tem de ser corrigida (cole o resultado).',
      },
      { name: 'Teste de integração com PostgreSQL real', args: ['run', 'test:integration'], env: testEnv },
    ],
  };
}

/** Executa os passos por ordem; pára no primeiro que falhar. */
export function runSteps(steps, { spawn = spawnSync, log = console.log, cwd = serverDir } = {}) {
  const results = [];
  for (const [i, step] of steps.entries()) {
    log(`\n=== Passo ${i + 1}/${steps.length}: ${step.name} ===`);
    const r = spawn('npm', step.args, {
      cwd,
      env: step.env,
      stdio: 'inherit',
      shell: process.platform === 'win32', // npm.cmd precisa de shell no Windows; os argumentos são fixos (sem texto do utilizador)
    });
    const ok = r.status === 0;
    results.push({ name: step.name, ok, status: r.status });
    if (!ok) {
      log(`\nFALHOU (código ${r.status ?? r.error?.code ?? '?'}).${step.hint ? `\n${step.hint}` : ''}`);
      break;
    }
  }
  return results;
}

async function main() {
  loadEnvFiles([resolve(serverDir, '.env'), resolve(serverDir, '../../.env')]);
  const plan = buildSteps(process.env);
  if (!plan.ok) {
    console.error(`Recusado: ${plan.reason}`);
    console.error('Defina DATABASE_URL_TEST no .env (ver .env.example). Tem de ser uma base de dados de teste.');
    process.exit(1);
  }
  console.log(`Base de dados de testes: ${plan.target}`);
  const results = runSteps(plan.steps);
  console.log('\n=== Resumo ===');
  for (const r of results) console.log(`${r.ok ? 'OK    ' : 'FALHA '} ${r.name}`);
  const notRun = plan.steps.length - results.length;
  if (notRun > 0) console.log(`(${notRun} passo(s) não executado(s) por causa da falha anterior)`);
  const allOk = results.length === plan.steps.length && results.every((r) => r.ok);
  console.log(allOk ? '\nVERIFICAÇÃO COMPLETA: OK' : '\nVERIFICAÇÃO: FALHOU');
  process.exit(allOk ? 0 : 1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
