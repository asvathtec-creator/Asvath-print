import { toCsv } from '../lib/csv.js';
import { badRequest, ApiError } from '../lib/errors.js';
import { bucketKey, formatLocal } from '../lib/time.js';
import { isSyntheticHostname, totals } from './statsService.js';

const DETAIL_PREVIEW_ROWS = 500;

export const GROUP_LABELS = {
  day: 'Dia', week: 'Semana (segunda-feira)', month: 'Mês', user: 'Utilizador Windows', computer: 'Computador', printer: 'Impressora',
};

function groupKey(row, by, tz) {
  if (['day', 'week', 'month'].includes(by)) return { id: bucketKey(new Date(row.printedAt), by, tz), label: bucketKey(new Date(row.printedAt), by, tz) };
  if (by === 'user') return { id: row.windowsUser ?? null, label: row.windowsUser ?? null };
  if (by === 'computer') return { id: row.computerId, label: row.hostname };
  return { id: row.printerId, label: `${row.hostname} / ${row.printerName}` };
}

/** Constrói o relatório (JSON de pré-visualização) a partir das linhas já filtradas. */
export function buildReport({ rows, groupBy = 'day', tz, from, to, now = new Date() }) {
  const t = totals(rows);
  const base = {
    groupBy,
    timezone: tz,
    from: from ? from.toISOString() : null,
    to: to ? to.toISOString() : null,
    generatedAt: now.toISOString(),
    totals: { jobs: t.jobs, pages: t.pages, jobsWithoutPages: t.jobsWithoutPages },
    demoJobs: rows.filter((r) => isSyntheticHostname(r.hostname)).length,
  };

  if (groupBy === 'none') {
    const sorted = [...rows].sort((a, b) => new Date(b.printedAt) - new Date(a.printedAt));
    return {
      ...base,
      rows: sorted.slice(0, DETAIL_PREVIEW_ROWS).map((r) => ({
        printedAtLocal: formatLocal(new Date(r.printedAt), tz),
        hostname: r.hostname, printerName: r.printerName, windowsUser: r.windowsUser ?? null,
        documentName: r.documentName, pages: r.pages ?? null, copies: r.copies ?? null,
        sizeBytes: r.sizeBytes === null || r.sizeBytes === undefined ? null : Number(r.sizeBytes),
        status: r.status, synthetic: isSyntheticHostname(r.hostname),
      })),
      truncated: sorted.length > DETAIL_PREVIEW_ROWS,
      previewLimit: DETAIL_PREVIEW_ROWS,
      _all: sorted,
    };
  }

  const groups = new Map();
  for (const row of rows) {
    const g = groupKey(row, groupBy, tz);
    const k = g.id ?? '\u0000none';
    let e = groups.get(k);
    if (!e) { e = { group: g.label, jobs: 0, pages: 0, jobsWithoutPages: 0 }; groups.set(k, e); }
    e.jobs += 1;
    if (row.pages === null || row.pages === undefined) e.jobsWithoutPages += 1;
    else e.pages += row.pages;
  }
  const list = [...groups.values()];
  if (['day', 'week', 'month'].includes(groupBy)) list.sort((a, b) => String(a.group).localeCompare(String(b.group)));
  else list.sort((a, b) => b.jobs - a.jobs || String(a.group ?? '').localeCompare(String(b.group ?? ''), 'pt'));
  return { ...base, rows: list, truncated: false };
}

/** CSV do relatório. Campos ausentes ficam vazios (no Excel, uma célula vazia é mais correta do que "—"). */
export function reportToCsv(report) {
  if (report.groupBy === 'none') {
    const headers = ['Data/hora (' + report.timezone + ')', 'Computador', 'Impressora', 'Utilizador Windows', 'Documento', 'Páginas', 'Cópias', 'Tamanho (bytes)', 'Estado', 'Dados de exemplo'];
    const rows = report._all.map((r) => [
      formatLocal(new Date(r.printedAt), report.timezone), r.hostname, r.printerName, r.windowsUser ?? null,
      r.documentName, r.pages ?? null, r.copies ?? null, r.sizeBytes === null || r.sizeBytes === undefined ? null : Number(r.sizeBytes),
      r.status, isSyntheticHostname(r.hostname) ? 'sim' : '',
    ]);
    return toCsv(headers, rows);
  }
  const headers = [GROUP_LABELS[report.groupBy], 'Trabalhos', 'Páginas (só onde existem)', 'Trabalhos sem páginas'];
  return toCsv(headers, report.rows.map((r) => [r.group, r.jobs, r.pages, r.jobsWithoutPages]));
}

export function csvFilename(report) {
  const day = report.generatedAt.slice(0, 10);
  return `relatorio-impressoes-${report.groupBy}-${day}.csv`;
}

export function assertRowLimit(rows, limit) {
  if (rows.length > limit) {
    throw new ApiError(422, 'RANGE_TOO_LARGE', `O período tem mais de ${limit} trabalhos. Escolha um período mais curto.`);
  }
}
export { badRequest };
