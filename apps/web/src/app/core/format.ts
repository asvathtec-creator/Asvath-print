// Formatação comum. Sem dependências do Angular (testável com qualquer executor).
export const DASH = '—';

/** Campo opcional ausente => "—" (nunca "null", "undefined" nem um "0" enganador). */
export function dash(value: unknown): string {
  return value === null || value === undefined || value === '' ? DASH : String(value);
}

export function formatNumber(value: number | null | undefined): string {
  return value === null || value === undefined ? DASH : new Intl.NumberFormat('pt-PT').format(value);
}

/** Data e hora no fuso do navegador, formato português. */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return DASH;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return DASH;
  return new Intl.DateTimeFormat('pt-PT', { dateStyle: 'short', timeStyle: 'medium' }).format(date);
}

export function formatBytes(bytes: number | string | null | undefined): string {
  if (bytes === null || bytes === undefined) return DASH;
  const n = Number(bytes);
  if (!Number.isFinite(n)) return String(bytes);
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let value = n;
  let i = 0;
  while (value >= 1024 && i < units.length - 1) { value /= 1024; i += 1; }
  return `${new Intl.NumberFormat('pt-PT', { maximumFractionDigits: i === 0 ? 0 : 1 }).format(value)} ${units[i]}`;
}

/**
 * Páginas de um grupo: se NENHUM trabalho tem páginas, mostra "—" (a soma 0 enganaria);
 * se alguns não têm, a soma refere-se só aos que têm (ver `pagesNote`).
 */
export function pagesCell(row: { jobs: number; pages: number; jobsWithoutPages: number }): string {
  return row.jobs > 0 && row.jobs === row.jobsWithoutPages ? DASH : formatNumber(row.pages);
}

/**
 * Total de páginas de um resumo: "—" se NENHUM trabalho tem páginas (o 0 da soma enganaria), senão o total.
 * Função pura que devolve sempre uma string; o ecrã não depende de nenhum campo da classe para mostrar o "—".
 */
export function pagesTotal(summary: { pages: number; jobsWithPages: number }): string {
  return summary.jobsWithPages === 0 ? DASH : formatNumber(summary.pages);
}

export function pagesNote(jobsWithoutPages: number): string {
  if (jobsWithoutPages <= 0) return '';
  return jobsWithoutPages === 1 ? '1 trabalho sem número de páginas' : `${jobsWithoutPages} trabalhos sem número de páginas`;
}

/** "AAAA-MM-DD" (campo de data do navegador) => ISO com fuso (início do dia local). */
export function startOfDayIso(date: string): string | undefined {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  return m ? new Date(+m[1], +m[2] - 1, +m[3], 0, 0, 0, 0).toISOString() : undefined;
}
/** Fim do dia local (23:59:59.999). */
export function endOfDayIso(date: string): string | undefined {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  return m ? new Date(+m[1], +m[2] - 1, +m[3], 23, 59, 59, 999).toISOString() : undefined;
}

export const AGENT_STATUS_LABEL: Record<string, string> = {
  connected: 'Ligado', inactive: 'Inativo', disabled: 'Desativado', none: 'Sem agente',
};
export const ROLE_LABEL: Record<string, string> = { ADMIN: 'Administrador', VIEWER: 'Consulta' };
