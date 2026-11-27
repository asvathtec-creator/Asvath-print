import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validatePrintJobEvent, validatePrintJobsBody, MAX_BATCH_SIZE } from '../src/index.js';

const valid = () => ({
  eventKey: 'PC-01:1234:1767261600',
  printedAt: '2026-01-01T10:00:00.000Z',
  printerName: 'Impressora Teste',
  documentName: 'Relatório de Vendas.pdf',
  windowsUser: 'utilizador',
  pages: 3,
  copies: null,
  sizeBytes: 12345,
  status: 'completed',
});

test('evento válido é aceite e opcionais ausentes ficam null', () => {
  const r = validatePrintJobEvent({
    eventKey: 'PC-01:1:1',
    printedAt: '2026-01-01T10:00:00Z',
    printerName: 'P',
    documentName: 'D',
    status: 'completed',
  });
  assert.equal(r.ok, true);
  assert.equal(r.value.windowsUser, null);
  assert.equal(r.value.pages, null);
  assert.equal(r.value.copies, null);
  assert.equal(r.value.sizeBytes, null);
  assert.equal(r.value.rawEvent, null);
  assert.ok(r.value.printedAt instanceof Date);
});

test('evento completo com acentos é aceite', () => {
  const r = validatePrintJobEvent(valid());
  assert.equal(r.ok, true);
  assert.equal(r.value.documentName, 'Relatório de Vendas.pdf');
  assert.equal(r.value.pages, 3);
});

test('campos obrigatórios em falta geram erros por campo', () => {
  const r = validatePrintJobEvent({});
  assert.equal(r.ok, false);
  const fields = r.errors.map((e) => e.field);
  for (const f of ['eventKey', 'printedAt', 'printerName', 'documentName', 'status']) {
    assert.ok(fields.includes(f), `deveria reclamar de ${f}`);
  }
});

test('tipos inválidos são rejeitados', () => {
  const cases = [
    { pages: '3' },
    { pages: 1.5 },
    { pages: -1 },
    { copies: 0 },
    { sizeBytes: 'grande' },
    { sizeBytes: Number.MAX_SAFE_INTEGER + 10 },
    { printerName: 5 },
    { documentName: '   ' },
    { windowsUser: {} },
    { rawEvent: 'texto' },
    { status: 'failed' },
  ];
  for (const patch of cases) {
    const r = validatePrintJobEvent({ ...valid(), ...patch });
    assert.equal(r.ok, false, `deveria rejeitar ${JSON.stringify(patch)}`);
  }
});

test('datas: só ISO 8601 com fuso horário e válidas', () => {
  for (const bad of ['2026-01-01', '2026-01-01 10:00:00', '01/01/2026', '2026-02-31T10:00:00Z', 12345, '2026-01-01T10:00:00']) {
    const r = validatePrintJobEvent({ ...valid(), printedAt: bad });
    assert.equal(r.ok, false, `deveria rejeitar ${bad}`);
  }
  for (const good of ['2026-01-01T10:00:00Z', '2026-01-01T10:00:00.123Z', '2026-01-01T10:00:00.1234567Z', '2026-01-01T10:00:00+01:00']) {
    const r = validatePrintJobEvent({ ...valid(), printedAt: good });
    assert.equal(r.ok, true, `deveria aceitar ${good}`);
  }
});

test('eventKey: padrão e tamanho', () => {
  for (const bad of ['', 'ab', 'tem espaço:1', 'a/b/c', 'x'.repeat(201)]) {
    assert.equal(validatePrintJobEvent({ ...valid(), eventKey: bad }).ok, false, bad);
  }
});

test('campos desconhecidos (ex.: computerId, agentId) são rejeitados', () => {
  const r = validatePrintJobEvent({ ...valid(), computerId: 'outro', agentId: 'x' });
  assert.equal(r.ok, false);
  assert.deepEqual(r.errors.map((e) => e.field).sort(), ['agentId', 'computerId']);
});

test('carácter NUL é rejeitado', () => {
  assert.equal(validatePrintJobEvent({ ...valid(), documentName: 'a\u0000b' }).ok, false);
});

test('tamanho máximo dos textos', () => {
  assert.equal(validatePrintJobEvent({ ...valid(), printerName: 'p'.repeat(257) }).ok, false);
  assert.equal(validatePrintJobEvent({ ...valid(), documentName: 'd'.repeat(1025) }).ok, false);
  assert.equal(validatePrintJobEvent({ ...valid(), documentName: 'd'.repeat(1024) }).ok, true);
});

test('corpo: objeto único, lista, vazio, grande demais, tipo errado', () => {
  assert.deepEqual(
    (({ ok, isBatch, items }) => ({ ok, isBatch, n: items.length }))(validatePrintJobsBody(valid())),
    { ok: true, isBatch: false, n: 1 },
  );
  assert.equal(validatePrintJobsBody([valid(), valid()]).isBatch, true);
  assert.equal(validatePrintJobsBody([]).ok, false);
  assert.equal(validatePrintJobsBody(Array.from({ length: MAX_BATCH_SIZE + 1 }, valid)).ok, false);
  assert.equal(validatePrintJobsBody(Array.from({ length: MAX_BATCH_SIZE }, valid)).ok, true);
  assert.equal(validatePrintJobsBody(undefined).ok, false);
  assert.equal(validatePrintJobsBody('texto').ok, false);
  assert.equal(validatePrintJobsBody(42).ok, false);
});
