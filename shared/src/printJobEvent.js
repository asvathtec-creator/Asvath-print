import {
  EVENT_FIELDS,
  EVENT_KEY_PATTERN,
  ISO_8601_PATTERN,
  LIMITS,
  MAX_BATCH_SIZE,
  PRINT_JOB_STATUSES,
} from './constants.js';

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isAbsent = (v) => v === undefined || v === null;

function readString(value, field, max, errors, { min = 1 } = {}) {
  if (typeof value !== 'string') {
    errors.push({ field, message: 'deve ser texto' });
    return undefined;
  }
  const text = value.trim();
  if (text.length < min) {
    errors.push({ field, message: 'não pode estar vazio' });
    return undefined;
  }
  if (text.length > max) {
    errors.push({ field, message: `excede ${max} caracteres` });
    return undefined;
  }
  // O PostgreSQL não consegue guardar o carácter NUL em texto.
  if (text.includes('\u0000')) {
    errors.push({ field, message: 'contém caracteres inválidos' });
    return undefined;
  }
  return text;
}

/** Confirma que a data do calendário existe (o Date do JavaScript "arredonda" 31 de fevereiro). */
function isRealCalendarDate(text) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/.exec(text);
  if (!m) return false;
  const [year, month, day, hour, minute, second] = m.slice(1).map(Number);
  if (month < 1 || month > 12 || hour > 23 || minute > 59 || second > 59) return false;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return day >= 1 && day <= daysInMonth;
}

function readInteger(value, field, min, max, errors) {
  if (typeof value !== 'number' || !Number.isSafeInteger(value)) {
    errors.push({ field, message: 'deve ser um número inteiro' });
    return undefined;
  }
  if (value < min || value > max) {
    errors.push({ field, message: `deve estar entre ${min} e ${max}` });
    return undefined;
  }
  return value;
}

/**
 * Valida um evento de impressão.
 * Devolve { ok: true, value } (com printedAt como Date e opcionais a null)
 * ou { ok: false, errors: [{ field, message }] }.
 */
export function validatePrintJobEvent(input) {
  if (!isPlainObject(input)) {
    return { ok: false, errors: [{ field: '(evento)', message: 'deve ser um objeto' }] };
  }

  const errors = [];

  for (const key of Object.keys(input)) {
    if (!EVENT_FIELDS.includes(key)) {
      errors.push({ field: key, message: 'campo desconhecido' });
    }
  }

  // --- obrigatórios ---
  let eventKey;
  if (isAbsent(input.eventKey)) {
    errors.push({ field: 'eventKey', message: 'obrigatório' });
  } else {
    eventKey = readString(input.eventKey, 'eventKey', LIMITS.eventKeyMax, errors, {
      min: LIMITS.eventKeyMin,
    });
    if (eventKey !== undefined && !EVENT_KEY_PATTERN.test(eventKey)) {
      errors.push({ field: 'eventKey', message: 'só pode ter letras, números, . : - _' });
      eventKey = undefined;
    }
  }

  let printedAt;
  if (isAbsent(input.printedAt)) {
    errors.push({ field: 'printedAt', message: 'obrigatório' });
  } else if (typeof input.printedAt !== 'string' || !ISO_8601_PATTERN.test(input.printedAt)) {
    errors.push({ field: 'printedAt', message: 'deve ser uma data ISO 8601 com fuso horário' });
  } else {
    const date = new Date(input.printedAt);
    if (Number.isNaN(date.getTime()) || !isRealCalendarDate(input.printedAt)) {
      errors.push({ field: 'printedAt', message: 'data inválida' });
    } else {
      printedAt = date;
    }
  }

  const printerName = isAbsent(input.printerName)
    ? (errors.push({ field: 'printerName', message: 'obrigatório' }), undefined)
    : readString(input.printerName, 'printerName', LIMITS.printerNameMax, errors);

  const documentName = isAbsent(input.documentName)
    ? (errors.push({ field: 'documentName', message: 'obrigatório' }), undefined)
    : readString(input.documentName, 'documentName', LIMITS.documentNameMax, errors);

  let status;
  if (isAbsent(input.status)) {
    errors.push({ field: 'status', message: 'obrigatório' });
  } else if (!PRINT_JOB_STATUSES.includes(input.status)) {
    errors.push({ field: 'status', message: `deve ser um de: ${PRINT_JOB_STATUSES.join(', ')}` });
  } else {
    status = input.status;
  }

  // --- opcionais (ausente ou null => null) ---
  const windowsUser = isAbsent(input.windowsUser)
    ? null
    : readString(input.windowsUser, 'windowsUser', LIMITS.windowsUserMax, errors) ?? null;

  const pages = isAbsent(input.pages)
    ? null
    : readInteger(input.pages, 'pages', 0, LIMITS.pagesMax, errors) ?? null;

  const copies = isAbsent(input.copies)
    ? null
    : readInteger(input.copies, 'copies', 1, LIMITS.copiesMax, errors) ?? null;

  const sizeBytes = isAbsent(input.sizeBytes)
    ? null
    : readInteger(input.sizeBytes, 'sizeBytes', 0, Number.MAX_SAFE_INTEGER, errors) ?? null;

  let rawEvent = null;
  if (!isAbsent(input.rawEvent)) {
    if (!isPlainObject(input.rawEvent)) {
      errors.push({ field: 'rawEvent', message: 'deve ser um objeto' });
    } else if (JSON.stringify(input.rawEvent).length > LIMITS.rawEventMaxBytes) {
      errors.push({ field: 'rawEvent', message: `excede ${LIMITS.rawEventMaxBytes} caracteres` });
    } else {
      rawEvent = input.rawEvent;
    }
  }

  if (errors.length > 0) return { ok: false, errors };

  return {
    ok: true,
    value: {
      eventKey,
      printedAt,
      printerName,
      documentName,
      windowsUser,
      pages,
      copies,
      sizeBytes,
      status,
      rawEvent,
    },
  };
}

/**
 * Validação estrutural do corpo do pedido: um evento (objeto) ou uma lista (1 a MAX_BATCH_SIZE).
 * Não valida o conteúdo de cada evento (isso é feito evento a evento).
 */
export function validatePrintJobsBody(body, maxBatch = MAX_BATCH_SIZE) {
  if (isAbsent(body)) {
    return { ok: false, errors: [{ field: '(corpo)', message: 'corpo JSON obrigatório' }] };
  }
  if (Array.isArray(body)) {
    if (body.length === 0) {
      return { ok: false, errors: [{ field: '(corpo)', message: 'a lista não pode estar vazia' }] };
    }
    if (body.length > maxBatch) {
      return {
        ok: false,
        errors: [{ field: '(corpo)', message: `máximo de ${maxBatch} eventos por pedido` }],
      };
    }
    return { ok: true, isBatch: true, items: body };
  }
  if (!isPlainObject(body)) {
    return {
      ok: false,
      errors: [{ field: '(corpo)', message: 'deve ser um evento (objeto) ou uma lista de eventos' }],
    };
  }
  return { ok: true, isBatch: false, items: [body] };
}
