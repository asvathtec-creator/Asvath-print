import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateMapping, formatValidationTable } from '../src/validateMapping.js';
import { loadFixture } from './helpers.js';

const ctx = (fx) => ({ computerName: fx.computerName, currentUser: fx.currentUser, printers: fx.printers });
const status = (v, field) => v.rows.find((r) => r.field === field).status;

test('mapeamento coerente com o computador => OK e não bloqueia', () => {
  const fx = loadFixture();
  const v = validateMapping(fx.events, ctx(fx));
  assert.equal(v.blocking, false);
  for (const f of ['printerName', 'documentName', 'sizeBytes', 'pages', 'windowsUser', 'clientMachine', 'jobId']) {
    assert.equal(status(v, f), 'OK', f);
  }
  assert.equal(v.propertyCountAsExpected, true);
});

test('propriedades trocadas (impressora e documento) => suspeito e bloqueia', () => {
  const fx = loadFixture();
  for (const e of fx.events) {
    const a = e.properties[1].value;
    e.properties[1].value = e.properties[4].value;
    e.properties[4].value = a;
  }
  const v = validateMapping(fx.events, ctx(fx));
  assert.equal(v.blocking, true);
  assert.equal(status(v, 'printerName'), 'suspeito');
  assert.equal(status(v, 'documentName'), 'suspeito');
});

test('páginas e tamanho trocados com texto => suspeito e bloqueia', () => {
  const fx = loadFixture();
  for (const e of fx.events) e.properties[7].value = 'três';
  const v = validateMapping(fx.events, ctx(fx));
  assert.equal(v.blocking, true);
  assert.equal(status(v, 'pages'), 'suspeito');
});

test('propriedade inexistente no índice => não encontrado e bloqueia', () => {
  const fx = loadFixture();
  for (const e of fx.events) e.properties = e.properties.filter((p) => p.index !== 7);
  const v = validateMapping(fx.events, ctx(fx));
  assert.equal(status(v, 'pages'), 'não encontrado');
  assert.equal(v.blocking, true);
  assert.equal(v.propertyCountAsExpected, false);
});

test('sem lista de impressoras do Windows não é possível confirmar => bloqueia', () => {
  const fx = loadFixture();
  const v = validateMapping(fx.events, { ...ctx(fx), printers: [] });
  assert.equal(status(v, 'printerName'), 'não encontrado');
  assert.equal(v.blocking, true);
});

test('utilizador diferente do atual não bloqueia (só não confirma)', () => {
  const fx = loadFixture();
  fx.events = [fx.events[2]]; // evento de "outro.utilizador"
  const v = validateMapping(fx.events, ctx(fx));
  assert.equal(status(v, 'windowsUser'), 'não encontrado');
  assert.equal(v.blocking, false);
});

test('domínio\\utilizador coincide com o utilizador atual', () => {
  const fx = loadFixture();
  fx.events[0].properties[2].value = 'DOMINIO\\Utilizador.Teste';
  const v = validateMapping([fx.events[0]], ctx(fx));
  assert.equal(status(v, 'windowsUser'), 'OK');
});

test('sem eventos não há amostra e não bloqueia', () => {
  const fx = loadFixture();
  const v = validateMapping([], ctx(fx));
  assert.equal(v.noSample, true);
  assert.equal(v.blocking, false);
});

test('a tabela de texto lista todos os campos', () => {
  const fx = loadFixture();
  const t = formatValidationTable(validateMapping(fx.events, ctx(fx)));
  for (const f of ['printerName', 'documentName', 'sizeBytes', 'pages', 'windowsUser']) assert.ok(t.includes(f));
});
