// Formatação comum. Sem dependências do Angular (testável com qualquer executor).
import type { IconName } from '../shared/icons';
export const DASH = '—';

/** Campo opcional ausente => "—" (nunca "null", "undefined" nem um "0" enganador). */
export function dash(value: unknown): string {
  return value === null || value === undefined || value === '' ? DASH : String(value);
}

export function formatNumber(value: number | null | undefined): string {
  return value === null || value === undefined ? DASH : new Intl.NumberFormat('pt-PT').format(value);
}

const DATE_TIME = new Intl.DateTimeFormat('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });
const DATE_ONLY = new Intl.DateTimeFormat('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' });

/** Data e hora no fuso do navegador, formato português com ANO DE 4 DÍGITOS (28/11/2026, 14:05:09). */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return DASH;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return DASH;
  return DATE_TIME.format(date);
}

/** Só a data (28/11/2026). */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return DASH;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? DASH : DATE_ONLY.format(date);
}

const RELATIVE = new Intl.RelativeTimeFormat('pt-PT', { numeric: 'auto', style: 'short' });

/** Tempo relativo curto ("há 2 h", "ontem"); passados 7 dias mostra a data. O valor completo vai em tooltip. */
export function formatRelative(iso: string | null | undefined, now: number = Date.now()): string {
  if (!iso) return DASH;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return DASH;
  const diffSec = Math.round((t - now) / 1000);
  const abs = Math.abs(diffSec);
  if (abs < 45) return 'agora mesmo';
  if (diffSec > 0 || abs >= 7 * 86400) return DATE_ONLY.format(new Date(t));
  if (abs < 3600) return RELATIVE.format(Math.round(diffSec / 60), 'minute');
  if (abs < 86400) return RELATIVE.format(Math.round(diffSec / 3600), 'hour');
  return RELATIVE.format(Math.round(diffSec / 86400), 'day');
}

/** Rótulo de um período da evolução: dia/semana "AAAA-MM-DD" => 28/11/2026; mês "AAAA-MM" => 11/2026. */
export function formatPeriod(label: string, granularity: 'day' | 'week' | 'month' = 'day'): string {
  let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(label);
  if (m) return granularity === 'week' ? `Semana de ${m[3]}/${m[2]}/${m[1]}` : `${m[3]}/${m[2]}/${m[1]}`;
  m = /^(\d{4})-(\d{2})$/.exec(label);
  return m ? `${m[2]}/${m[1]}` : label;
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

/** Páginas de um total ou de uma linha de relatório: "—" se nenhum trabalho tem páginas (a soma 0 enganaria). */
export function pagesOrDash(t: { jobs: number; jobsWithoutPages: number; pages: number }): string {
  return t.jobs === t.jobsWithoutPages ? DASH : formatNumber(t.pages);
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

/** Nome do papel em português. FUNÇÃO (e não a constante) para os componentes: ver docs/decisoes-fase2.md, "Constantes importadas em componentes". */
export function roleLabel(role: string | null | undefined): string {
  return ROLE_LABEL[role ?? ''] ?? '';
}

export type StatusKind = 'ok' | 'warn' | 'err' | 'mute';
export interface StatusChip { label: string; kind: StatusKind; icon: IconName }

/**
 * Chip de estado de um agente/computador. "Nunca comunicou" (sem nenhuma comunicação registada) é distinto de "Inativo"
 * (já comunicou, mas há demasiado tempo). Deriva do estado e da última comunicação que a API já devolve.
 */
export function agentChip(status: string, lastSeenAt: string | null | undefined): StatusChip {
  if (status === 'none') return { label: 'Sem agente', kind: 'mute', icon: 'minus-circle' };
  if (status === 'disabled') return { label: 'Desativado', kind: 'mute', icon: 'minus-circle' };
  if (!lastSeenAt) return { label: 'Nunca comunicou', kind: 'mute', icon: 'help-circle' };
  if (status === 'connected') return { label: 'Ligado', kind: 'ok', icon: 'check-circle' };
  return { label: 'Inativo', kind: 'err', icon: 'x-circle' };
}
