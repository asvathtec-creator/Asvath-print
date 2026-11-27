// npm run m1:check  -  verificação automática dos critérios técnicos do Marco M1.
// Lê DATABASE_URL e M1_BACKEND_URL (do ambiente ou do .env na raiz). Nunca mostra segredos.
// Escreve o resumo em docs/FASE1-FECHO.md (entre os marcadores M1CHECK).
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const START_MARK = '<!-- M1CHECK:START -->';
export const END_MARK = '<!-- M1CHECK:END -->';

/** GET /health por HTTPS. */
export async function checkHealth(baseUrl, fetchImpl = fetch) {
  let url;
  try {
    url = new URL(baseUrl);
  } catch {
    return { ok: false, detail: 'M1_BACKEND_URL inválido ou em falta' };
  }
  if (url.protocol !== 'https:') return { ok: false, detail: 'o backend tem de ser acedido por HTTPS' };
  try {
    const res = await fetchImpl(`${url.origin}/health`, { signal: AbortSignal.timeout(15_000) });
    const body = await res.json().catch(() => ({}));
    return res.status === 200 && body.status === 'ok' && body.db === 'ok'
      ? { ok: true, detail: `HTTPS 200, base de dados "${body.db}"` }
      : { ok: false, detail: `resposta ${res.status}, estado "${body.status ?? '?'}", db "${body.db ?? '?'}"` };
  } catch (error) {
    return { ok: false, detail: `sem resposta (${error.cause?.code ?? error.name})` };
  }
}

/** Constrói o resumo em Markdown a partir dos números recolhidos. */
export function buildSummary(d, now = new Date()) {
  const mark = (ok) => (ok ? 'OK' : 'FALHA');
  const rows = [
    ['Backend por HTTPS (/health)', d.health.ok, d.health.detail],
    ['Computadores registados', d.computers > 0, `${d.computers}`],
    ['Agentes ativos', d.activeAgents > 0, `${d.activeAgents} ativos de ${d.agents}`],
    ['Impressões gravadas (PrintJob)', d.printJobs > 0, `${d.printJobs}`],
    ['eventKey duplicados', d.duplicateKeys === 0, `${d.duplicateKeys}`],
  ];
  const lines = [
    `**Última execução:** ${now.toISOString()}`,
    '',
    '| Verificação | Resultado | Detalhe |',
    '|---|---|---|',
    ...rows.map(([name, ok, detail]) => `| ${name} | ${mark(ok)} | ${detail} |`),
    '',
    `Impressoras identificadas: ${d.printers}. Registos sem páginas: ${d.jobsWithoutPages}. Registos sem utilizador: ${d.jobsWithoutUser}.`,
  ];
  if (d.perComputer?.length) {
    lines.push('', '| Computador | Impressões | Primeira | Última |', '|---|---|---|---|');
    for (const c of d.perComputer) lines.push(`| ${c.hostname} | ${c.count} | ${c.first ?? '-'} | ${c.last ?? '-'} |`);
  }
  lines.push(
    '',
    'Nota: este resumo conta TODAS as linhas de PrintJob da base de dados indicada; confirme que é a de produção/validação e que não há dados de teste misturados. "Reais" é uma confirmação humana (ver testes de impressão).',
  );
  const allOk = rows.every(([, ok]) => ok);
  return { markdown: lines.join('\n'), allOk };
}

/** Substitui o bloco entre os marcadores (ou acrescenta-o ao fim se não existirem). */
export function injectSummary(markdown, summary) {
  const block = `${START_MARK}\n${summary}\n${END_MARK}`;
  const a = markdown.indexOf(START_MARK);
  const b = markdown.indexOf(END_MARK);
  if (a !== -1 && b !== -1 && b > a) {
    return markdown.slice(0, a) + block + markdown.slice(b + END_MARK.length);
  }
  return `${markdown.trimEnd()}\n\n${block}\n`;
}

async function collect(prisma) {
  const [computers, agents, activeAgents, printJobs, printers, jobsWithoutPages, jobsWithoutUser] = await Promise.all([
    prisma.computer.count(),
    prisma.agent.count(),
    prisma.agent.count({ where: { active: true } }),
    prisma.printJob.count(),
    prisma.printer.count(),
    prisma.printJob.count({ where: { pages: null } }),
    prisma.printJob.count({ where: { windowsUser: null } }),
  ]);
  const dup = await prisma.$queryRaw`SELECT "eventKey" FROM "PrintJob" GROUP BY "eventKey" HAVING COUNT(*) > 1`;
  const grouped = await prisma.printJob.groupBy({
    by: ['computerId'],
    _count: { _all: true },
    _min: { printedAt: true },
    _max: { printedAt: true },
  });
  const comps = await prisma.computer.findMany({ select: { id: true, hostname: true } });
  const perComputer = grouped.map((g) => ({
    hostname: comps.find((c) => c.id === g.computerId)?.hostname ?? '?',
    count: g._count._all,
    first: g._min.printedAt?.toISOString(),
    last: g._max.printedAt?.toISOString(),
  }));
  return { computers, agents, activeAgents, printJobs, printers, jobsWithoutPages, jobsWithoutUser, duplicateKeys: dup.length, perComputer };
}

async function main() {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  try {
    process.loadEnvFile(join(root, '.env'));
  } catch {
    /* sem .env: usar o ambiente */
  }
  const { DATABASE_URL, M1_BACKEND_URL } = process.env;
  if (!DATABASE_URL) {
    console.error('DATABASE_URL em falta (ligação agrupada do Neon). Defina-a no .env da raiz.');
    process.exit(1);
  }

  const health = await checkHealth(M1_BACKEND_URL ?? '');
  const { createPrismaClient } = await import('../apps/server/src/db/prismaClient.js');
  const prisma = await createPrismaClient(DATABASE_URL);
  let data;
  try {
    data = { health, ...(await collect(prisma)) };
  } finally {
    await prisma.$disconnect();
  }

  const { markdown, allOk } = buildSummary(data);
  console.log(markdown);

  const file = join(root, 'docs', 'FASE1-FECHO.md');
  let current = '';
  try {
    current = readFileSync(file, 'utf8');
  } catch {
    /* ficheiro novo */
  }
  writeFileSync(file, injectSummary(current, markdown), 'utf8');
  console.log(`\nResumo escrito em ${file}`);
  console.log(allOk ? '\nVerificações técnicas: TODAS OK.' : '\nVerificações técnicas: HÁ FALHAS (ver acima).');
  process.exit(allOk ? 0 : 1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
