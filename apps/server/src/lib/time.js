// Datas em fusos horários (IANA), sem bibliotecas: usa Intl.

const formatters = new Map();
function formatter(timeZone) {
  let f = formatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-CA', {
      timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    });
    formatters.set(timeZone, f);
  }
  return f;
}

export function isValidTimeZone(tz) {
  if (typeof tz !== 'string' || tz.length === 0 || tz.length > 64) return false;
  try {
    formatter(tz);
    return true;
  } catch {
    return false;
  }
}

/** { y, m, d, hh, mm, ss } (números) da data no fuso indicado. */
export function localParts(date, timeZone) {
  const parts = {};
  for (const { type, value } of formatter(timeZone).formatToParts(date)) parts[type] = value;
  return { y: +parts.year, m: +parts.month, d: +parts.day, hh: +parts.hour, mm: +parts.minute, ss: +parts.second };
}

const pad = (n, size = 2) => String(n).padStart(size, '0');
export const ymd = (y, m, d) => `${pad(y, 4)}-${pad(m)}-${pad(d)}`;

/** "AAAA-MM-DD HH:mm:ss" no fuso indicado. */
export function formatLocal(date, timeZone) {
  const p = localParts(date, timeZone);
  return `${ymd(p.y, p.m, p.d)} ${pad(p.hh)}:${pad(p.mm)}:${pad(p.ss)}`;
}

/** Chave do período: day "AAAA-MM-DD"; week = segunda-feira (ISO) "AAAA-MM-DD"; month "AAAA-MM". */
export function bucketKey(date, granularity, timeZone) {
  const { y, m, d } = localParts(date, timeZone);
  if (granularity === 'month') return `${pad(y, 4)}-${pad(m)}`;
  if (granularity === 'week') {
    const utc = new Date(Date.UTC(y, m - 1, d));
    utc.setUTCDate(utc.getUTCDate() - ((utc.getUTCDay() + 6) % 7));
    return ymd(utc.getUTCFullYear(), utc.getUTCMonth() + 1, utc.getUTCDate());
  }
  return ymd(y, m, d);
}

/** Próxima chave de período (para preencher períodos sem trabalhos). */
export function nextBucketKey(key, granularity) {
  const [y, m, d] = key.split('-').map(Number);
  if (granularity === 'month') {
    const next = new Date(Date.UTC(y, m, 1));
    return `${pad(next.getUTCFullYear(), 4)}-${pad(next.getUTCMonth() + 1)}`;
  }
  const next = new Date(Date.UTC(y, m - 1, d + (granularity === 'week' ? 7 : 1)));
  return ymd(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate());
}
