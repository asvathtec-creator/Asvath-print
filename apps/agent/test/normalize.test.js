import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validatePrintJobEvent } from '@asvath/shared';
import { normalizeEvent } from '../src/normalize.js';
import { loadFixture } from './helpers.js';

const host = 'PC-SINTETICO';

test('normaliza um evento sintético completo (com acentos)', () => {
  const fx = loadFixture();
  const r = normalizeEvent(fx.events[0], { hostname: host });
  assert.equal(r.ok, true);
  assert.equal(r.event.documentName, 'Relatório de Vendas.pdf');
  assert.equal(r.event.printerName, 'Impressora Sintética A');
  assert.equal(r.event.windowsUser, 'utilizador.teste');
  assert.equal(r.event.pages, 3);
  assert.equal(r.event.sizeBytes, 12345);
  assert.equal(r.event.copies, null);
  assert.equal(r.event.status, 'completed');
  assert.equal(r.event.printedAt, '2026-01-01T10:00:00.123Z');
  assert.match(r.event.eventKey, /^PC-SINTETICO:101:\d+$/);
});

test('o evento normalizado é aceite pela validação do backend (contrato partilhado)', () => {
  const fx = loadFixture();
  for (const raw of fx.events) {
    const n = normalizeEvent(raw, { hostname: host });
    assert.equal(validatePrintJobEvent(n.event).ok, true, JSON.stringify(validatePrintJobEvent(n.event).errors));
  }
});

test('eventKey é estável e único por evento', () => {
  const fx = loadFixture();
  const a = fx.events.map((e) => normalizeEvent(e, { hostname: host }).event.eventKey);
  const b = fx.events.map((e) => normalizeEvent(e, { hostname: host }).event.eventKey);
  assert.deepEqual(a, b);
  assert.equal(new Set(a).size, a.length);
});

test('mesmo RecordId com data diferente (registo limpo) gera chave diferente', () => {
  const fx = loadFixture();
  const e1 = fx.events[0];
  const e2 = { ...e1, timeCreated: '2026-06-01T10:00:00Z' };
  assert.notEqual(
    normalizeEvent(e1, { hostname: host }).event.eventKey,
    normalizeEvent(e2, { hostname: host }).event.eventKey,
  );
});

test('campos em falta não fazem falhar: utilizador, páginas e tamanho viram null', () => {
  const fx = loadFixture();
  const raw = fx.events[0];
  raw.properties = raw.properties.filter((p) => ![2, 6, 7].includes(p.index));
  const r = normalizeEvent(raw, { hostname: host });
  assert.equal(r.ok, true);
  assert.equal(r.event.windowsUser, null);
  assert.equal(r.event.pages, null);
  assert.equal(r.event.sizeBytes, null);
});

test('valores vazios ou não numéricos viram null', () => {
  const fx = loadFixture();
  const raw = fx.events[0];
  raw.properties[2].value = '   ';
  raw.properties[7].value = 'n/d';
  const r = normalizeEvent(raw, { hostname: host });
  assert.equal(r.event.windowsUser, null);
  assert.equal(r.event.pages, null);
});

test('sem nome de documento usa o texto explícito; sem impressora rejeita localmente', () => {
  const fx = loadFixture();
  fx.events[0].properties[1].value = '';
  assert.equal(normalizeEvent(fx.events[0], { hostname: host }).event.documentName, '(documento sem nome)');
  fx.events[1].properties[4].value = null;
  const r = normalizeEvent(fx.events[1], { hostname: host });
  assert.equal(r.ok, false);
  assert.match(r.reason, /impressora/);
});

test('recordId ou data inválidos são rejeitados sem lançar erro', () => {
  assert.equal(normalizeEvent({ recordId: 0, timeCreated: 'x', properties: [] }, { hostname: host }).ok, false);
  assert.equal(normalizeEvent({ recordId: 5, timeCreated: 'lixo', properties: [] }, { hostname: host }).ok, false);
  assert.equal(normalizeEvent(undefined, { hostname: host }).ok, false);
});

test('rawEvent só é incluído quando pedido', () => {
  const raw = loadFixture().events[0];
  assert.equal('rawEvent' in normalizeEvent(raw, { hostname: host }).event, false);
  assert.equal(normalizeEvent(raw, { hostname: host, includeRaw: true }).event.rawEvent.recordId, 101);
});
