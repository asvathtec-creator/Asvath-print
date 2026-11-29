import { ISO_8601_PATTERN } from '@asvath/shared';
import { badRequest } from './errors.js';
import { isValidTimeZone } from './time.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v) => typeof v === 'string' && UUID.test(v);

export const SORT_FIELDS = ['printedAt', 'documentName', 'pages', 'computer', 'printer'];
export const GRANULARITIES = ['day', 'week', 'month'];
export const REPORT_GROUPS = ['none', 'day', 'week', 'month', 'user', 'computer', 'printer'];
export const MAX_PAGE_SIZE = 100;

/**
 * Lê e valida os parâmetros de consulta. Rejeita parâmetros desconhecidos, repetidos e inválidos.
 * `allowed` indica o que cada rota aceita. Devolve só valores já validados.
 */
export function parseQuery(query, allowed, { defaultTimezone = 'Africa/Luanda' } = {}) {
  const errors = [];
  const fail = (field, message) => errors.push({ field, message });
  const out = {};

  for (const [key, value] of Object.entries(query ?? {})) {
    if (!allowed.includes(key)) fail(key, 'parâmetro desconhecido');
    else if (typeof value !== 'string') fail(key, 'indicar um único valor');
  }
  const get = (name) => {
    const v = query?.[name];
    return typeof v === 'string' && allowed.includes(name) ? v : undefined;
  };

  for (const name of ['from', 'to']) {
    const v = get(name);
    if (v === undefined) continue;
    if (!ISO_8601_PATTERN.test(v) || Number.isNaN(Date.parse(v))) fail(name, 'data ISO 8601 com fuso horário (ex.: 2026-11-01T00:00:00+01:00)');
    else out[name] = new Date(v);
  }
  if (out.from && out.to && out.from > out.to) fail('from', '"from" tem de ser anterior a "to"');

  for (const name of ['computerId', 'printerId']) {
    const v = get(name);
    if (v === undefined) continue;
    if (!isUuid(v)) fail(name, 'identificador inválido');
    else out[name] = v;
  }
  for (const [name, max] of [['user', 256], ['q', 200]]) {
    const v = get(name);
    if (v === undefined) continue;
    const text = v.trim();
    if (text.length === 0 || text.length > max) fail(name, `entre 1 e ${max} caracteres`);
    else out[name] = text;
  }

  const sortBy = get('sortBy');
  if (sortBy !== undefined) {
    if (!SORT_FIELDS.includes(sortBy)) fail('sortBy', `um de: ${SORT_FIELDS.join(', ')}`);
    else out.sortBy = sortBy;
  }
  const sortDir = get('sortDir');
  if (sortDir !== undefined) {
    if (!['asc', 'desc'].includes(sortDir)) fail('sortDir', 'asc ou desc');
    else out.sortDir = sortDir;
  }
  const intParam = (name, min, max) => {
    const v = get(name);
    if (v === undefined) return;
    if (!/^\d{1,9}$/.test(v) || +v < min || +v > max) fail(name, `inteiro entre ${min} e ${max}`);
    else out[name] = Number(v);
  };
  intParam('page', 1, 1_000_000);
  intParam('pageSize', 1, MAX_PAGE_SIZE);

  const oneOf = (name, list) => {
    const v = get(name);
    if (v === undefined) return;
    if (!list.includes(v)) fail(name, `um de: ${list.join(', ')}`);
    else out[name] = v;
  };
  oneOf('granularity', GRANULARITIES);
  oneOf('groupBy', REPORT_GROUPS);
  oneOf('format', ['json', 'csv']);

  const tz = get('tz');
  if (tz !== undefined) {
    if (!isValidTimeZone(tz)) fail('tz', 'fuso horário IANA inválido (ex.: Africa/Luanda)');
    else out.tz = tz;
  }

  if (errors.length > 0) throw badRequest(errors);
  out.tz ??= defaultTimezone;
  return out;
}

/** Subconjunto de filtros (os que vão para a base de dados). */
export function pickFilters(parsed) {
  const { from, to, computerId, printerId, user, q } = parsed;
  return { from, to, computerId, printerId, windowsUser: user, q };
}
