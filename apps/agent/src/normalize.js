import { PLACEHOLDER_DOCUMENT_NAME } from '@asvath/shared';
import { FIELD_INDEX } from './eventMapping.js';

export function propertyValue(rawEvent, index) {
  if (index === null || index === undefined) return undefined;
  const found = (rawEvent.properties ?? []).find((p) => p.index === index);
  return found ? found.value : undefined;
}

export function asText(value) {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  return text === '' ? null : text;
}

export function asCount(value) {
  if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0) return value;
  if (typeof value === 'string' && /^\d{1,15}$/.test(value.trim())) return Number(value.trim());
  return null;
}

/**
 * Converte um evento lido do Windows no formato comum enviado ao backend.
 * eventKey = HOSTNAME:RECORDID:SEGUNDOS (o tempo evita colisões se o registo for limpo e o RecordId reiniciar).
 * Devolve { ok: true, event } ou { ok: false, reason }. Nunca lança por campos em falta.
 */
export function normalizeEvent(rawEvent, { hostname, mapping = FIELD_INDEX, includeRaw = false }) {
  const recordId = rawEvent?.recordId;
  if (!Number.isSafeInteger(recordId) || recordId <= 0) {
    return { ok: false, reason: 'recordId inválido' };
  }
  const when = new Date(rawEvent.timeCreated);
  if (Number.isNaN(when.getTime())) {
    return { ok: false, reason: 'data do evento inválida' };
  }

  const get = (name) => propertyValue(rawEvent, mapping[name]);
  const printerName = asText(get('printerName'));
  if (!printerName) {
    return { ok: false, reason: 'nome da impressora ausente' };
  }

  const event = {
    eventKey: `${hostname}:${recordId}:${Math.floor(when.getTime() / 1000)}`,
    printedAt: when.toISOString(),
    printerName,
    // Campo obrigatório na BD: se o evento não trouxer nome, usa-se um texto explícito (não é um nome inventado).
    documentName: asText(get('documentName')) ?? PLACEHOLDER_DOCUMENT_NAME,
    windowsUser: asText(get('windowsUser')),
    pages: asCount(get('pages')),
    copies: mapping.copies === null ? null : asCount(get('copies')),
    sizeBytes: asCount(get('sizeBytes')),
    status: 'completed',
  };
  if (includeRaw) {
    event.rawEvent = { recordId, timeCreated: rawEvent.timeCreated, properties: rawEvent.properties ?? [] };
  }
  return { ok: true, event };
}
