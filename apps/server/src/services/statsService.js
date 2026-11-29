import { DEMO_HOSTNAME_PREFIX } from '@asvath/shared';
import { bucketKey, nextBucketKey } from '../lib/time.js';

export const isSyntheticHostname = (hostname) => typeof hostname === 'string' && hostname.startsWith(DEMO_HOSTNAME_PREFIX);

const hasPages = (row) => row.pages !== null && row.pages !== undefined;

/** Totais. As páginas só somam onde existem; os trabalhos sem páginas contam-se à parte (nunca "0" silencioso). */
export function totals(rows) {
  let pages = 0;
  let jobsWithPages = 0;
  for (const row of rows) {
    if (hasPages(row)) {
      pages += row.pages;
      jobsWithPages += 1;
    }
  }
  return { jobs: rows.length, pages, jobsWithPages, jobsWithoutPages: rows.length - jobsWithPages };
}

/** Estado de um agente: disabled (desativado), connected (ligado) ou inactive (inativo / nunca comunicou). */
export function agentStatus(agent, { now, inactiveAfterSeconds }) {
  if (!agent.active) return 'disabled';
  if (!agent.lastSeenAt) return 'inactive';
  return now.getTime() - new Date(agent.lastSeenAt).getTime() <= inactiveAfterSeconds * 1000 ? 'connected' : 'inactive';
}

export function presentAgent(agent, ctx) {
  return {
    id: agent.id,
    name: agent.name,
    computerId: agent.computerId,
    hostname: agent.hostname,
    synthetic: isSyntheticHostname(agent.hostname),
    active: agent.active,
    status: agentStatus(agent, ctx),
    lastSeenAt: agent.lastSeenAt ? new Date(agent.lastSeenAt).toISOString() : null,
    createdAt: new Date(agent.createdAt).toISOString(),
    version: null, // o agente ainda não comunica a versão (campo reservado)
  };
}

export function presentJob(row) {
  const size = row.sizeBytes;
  return {
    id: row.id,
    printedAt: new Date(row.printedAt).toISOString(),
    receivedAt: new Date(row.receivedAt).toISOString(),
    computerId: row.computerId,
    hostname: row.hostname,
    printerId: row.printerId,
    printerName: row.printerName,
    windowsUser: row.windowsUser ?? null,
    documentName: row.documentName,
    pages: row.pages ?? null,
    copies: row.copies ?? null,
    // BigInt não é JSON: número se for seguro, texto se for maior.
    sizeBytes: size === null || size === undefined ? null : Number(size) <= Number.MAX_SAFE_INTEGER ? Number(size) : String(size),
    status: row.status,
    synthetic: isSyntheticHostname(row.hostname),
  };
}

const GROUPERS = {
  user: (r) => ({ id: r.windowsUser ?? null, label: r.windowsUser ?? null }),
  computer: (r) => ({ id: r.computerId, label: r.hostname }),
  printer: (r) => ({ id: r.printerId, label: `${r.printerName}` , extra: { computerId: r.computerId, hostname: r.hostname } }),
};

/** Agrupa por utilizador Windows, computador ou impressora. A chave null = "sem utilizador" (a interface mostra "—"). */
export function groupBy(rows, by) {
  const keyOf = GROUPERS[by];
  const groups = new Map();
  for (const row of rows) {
    const g = keyOf(row);
    const mapKey = g.id ?? '\u0000none';
    let entry = groups.get(mapKey);
    if (!entry) {
      entry = { id: g.id, label: g.label, ...(g.extra ?? {}), jobs: 0, pages: 0, jobsWithoutPages: 0 };
      groups.set(mapKey, entry);
    }
    entry.jobs += 1;
    if (hasPages(row)) entry.pages += row.pages;
    else entry.jobsWithoutPages += 1;
  }
  return [...groups.values()].sort((a, b) => b.jobs - a.jobs || String(a.label ?? '').localeCompare(String(b.label ?? ''), 'pt'));
}

/** Evolução por dia/semana/mês no fuso indicado, com os períodos vazios a zero trabalhos (é um facto, não um valor em falta). */
export function timeline(rows, granularity, timeZone) {
  const buckets = new Map();
  for (const row of rows) {
    const key = bucketKey(new Date(row.printedAt), granularity, timeZone);
    let b = buckets.get(key);
    if (!b) {
      b = { period: key, jobs: 0, pages: 0, jobsWithoutPages: 0 };
      buckets.set(key, b);
    }
    b.jobs += 1;
    if (hasPages(row)) b.pages += row.pages;
    else b.jobsWithoutPages += 1;
  }
  const keys = [...buckets.keys()].sort();
  if (keys.length === 0) return [];
  const out = [];
  for (let key = keys[0], guard = 0; key <= keys[keys.length - 1] && guard < 5000; key = nextBucketKey(key, granularity), guard += 1) {
    out.push(buckets.get(key) ?? { period: key, jobs: 0, pages: 0, jobsWithoutPages: 0 });
  }
  return out;
}

/** Resumo para a visão geral. `recent` são os últimos trabalhos (já ordenados); `agents` já apresentados. */
export function summary({ rows, agents, printersCount, recent }) {
  const t = totals(rows);
  const activeComputers = new Set(agents.filter((a) => a.status === 'connected').map((a) => a.computerId));
  return {
    jobs: t.jobs,
    pages: t.pages,
    jobsWithPages: t.jobsWithPages,
    jobsWithoutPages: t.jobsWithoutPages,
    activeComputers: activeComputers.size,
    printers: printersCount,
    demoJobs: rows.filter((r) => isSyntheticHostname(r.hostname)).length,
    recent: recent.map(presentJob),
  };
}
