import { BLOCKING_FIELDS, EXPECTED_PROPERTY_COUNT, FIELD_INDEX } from './eventMapping.js';
import { asText, propertyValue } from './normalize.js';

const OK = 'OK';
const SUSPECT = 'suspeito';
const NOT_FOUND = 'não encontrado';

const lower = (v) => String(v ?? '').trim().toLowerCase();
const stripDomain = (v) => lower(v).replace(/^.*\\/, '');
const stripSlashes = (v) => lower(v).replace(/^\\+/, '');
const isDigits = (v) => /^\d+$/.test(String(v ?? '').trim());

/**
 * Autovalidação do mapeamento: cruza os valores lidos com dados verificáveis do próprio computador.
 * context = { computerName, currentUser, printers[] }.
 * Devolve { rows, blocking, sampleSize, blockingReasons }.
 */
export function validateMapping(events, context, mapping = FIELD_INDEX) {
  const printers = (context.printers ?? []).map(lower);
  const hostname = lower(context.computerName);
  const me = stripDomain(context.currentUser);
  const values = (name) => events.map((e) => propertyValue(e, mapping[name]));
  const rows = [];
  const row = (field, status, detail) =>
    rows.push({ field, index: mapping[field], status, detail, blocking: BLOCKING_FIELDS.includes(field) });

  if (events.length === 0) {
    return { rows, blocking: false, sampleSize: 0, blockingReasons: [], noSample: true };
  }

  // Número de propriedades
  const counts = [...new Set(events.map((e) => (e.properties ?? []).length))];
  const countOk = counts.length === 1 && counts[0] === EXPECTED_PROPERTY_COUNT;

  // printerName: tem de coincidir com uma impressora instalada (Get-Printer) em pelo menos um evento.
  {
    const vals = values('printerName').map(lower);
    const hits = vals.filter((v) => v && printers.includes(v)).length;
    if (hits > 0) row('printerName', OK, `${hits}/${events.length} coincidem com impressoras instaladas`);
    else if (printers.length === 0) row('printerName', NOT_FOUND, 'lista de impressoras do Windows indisponível; não foi possível confirmar');
    else row('printerName', SUSPECT, 'nenhum valor coincide com as impressoras instaladas');
  }

  // documentName: texto, que não seja nome de impressora, do computador, nem só número igual ao jobId.
  {
    const ids = values('jobId').map((v) => lower(v));
    const good = values('documentName').filter((v, i) => {
      const t = lower(v);
      return t && !printers.includes(t) && t !== hostname && t !== ids[i];
    }).length;
    if (good > 0) row('documentName', OK, `${good}/${events.length} com texto plausível`);
    else row('documentName', SUSPECT, 'vazio ou igual a impressora/computador/identificador');
  }

  // sizeBytes e pages: numéricos em todos os eventos.
  for (const field of ['sizeBytes', 'pages']) {
    const vals = values(field);
    const numeric = vals.filter((v) => (typeof v === 'number' && Number.isInteger(v) && v >= 0) || isDigits(v)).length;
    if (numeric === vals.length) row(field, OK, `${numeric}/${vals.length} numéricos`);
    else if (vals.every((v) => v === undefined)) row(field, NOT_FOUND, 'propriedade inexistente neste índice');
    else row(field, SUSPECT, `${vals.length - numeric}/${vals.length} não numéricos`);
  }

  // windowsUser (não bloqueia): comparar com o utilizador atual.
  {
    const vals = values('windowsUser');
    const matches = vals.filter((v) => stripDomain(v) === me && me).length;
    const odd = vals.filter((v) => {
      const t = lower(v);
      return !t || isDigits(t) || t === hostname || printers.includes(t);
    }).length;
    if (matches > 0) row('windowsUser', OK, `${matches}/${events.length} coincidem com o utilizador atual`);
    else if (odd > 0) row('windowsUser', SUSPECT, 'valores vazios, numéricos ou iguais a computador/impressora');
    else row('windowsUser', NOT_FOUND, 'nenhum evento do utilizador atual; não foi possível confirmar (imprimir com este utilizador)');
  }

  // clientMachine (não bloqueia): normalmente o nome do computador, com "\\" à frente.
  {
    const matches = values('clientMachine').filter((v) => stripSlashes(v) === hostname).length;
    if (matches > 0) row('clientMachine', OK, `${matches}/${events.length} coincidem com o nome do computador`);
    else row('clientMachine', SUSPECT, 'não coincide com o nome do computador (pode ser um servidor de impressão)');
  }

  // jobId (não bloqueia)
  {
    const vals = values('jobId');
    const n = vals.filter((v) => isDigits(v)).length;
    row('jobId', n === vals.length ? OK : SUSPECT, `${n}/${vals.length} numéricos`);
  }

  const failing = rows.filter((r) => r.blocking && r.status !== OK);
  return {
    rows,
    blocking: failing.length > 0,
    sampleSize: events.length,
    propertyCounts: counts,
    propertyCountAsExpected: countOk,
    blockingReasons: failing.map((r) => `${r.field} (índice ${r.index}): ${r.status} - ${r.detail}`),
  };
}

export function formatValidationTable(validation) {
  const pad = (s, n) => String(s).padEnd(n);
  const lines = [`${pad('campo', 15)}${pad('índice', 8)}${pad('estado', 16)}detalhe`];
  for (const r of validation.rows) {
    lines.push(`${pad(r.field, 15)}${pad(r.index ?? '-', 8)}${pad(r.status, 16)}${r.detail}${r.blocking ? '' : '  (não bloqueia)'}`);
  }
  return lines.join('\n');
}
