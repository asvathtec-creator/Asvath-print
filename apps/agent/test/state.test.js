import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { freshState, loadState, saveStateAtomic } from '../src/state.js';

const tmp = () => join(mkdtempSync(join(tmpdir(), 'asv-state-')), 'sub', 'state.json');

test('sem ficheiro: estado novo', () => {
  const { state, warning } = loadState(tmp());
  assert.equal(state.lastRecordId, 0);
  assert.equal(warning, null);
});

test('guarda e volta a ler (reinício sem perda do ponto de leitura)', () => {
  const file = tmp();
  const s = freshState();
  s.lastRecordId = 4242;
  s.initialized = true;
  saveStateAtomic(file, s);
  const { state } = loadState(file);
  assert.equal(state.lastRecordId, 4242);
  assert.equal(state.initialized, true);
});

test('escrita segura: não deixa ficheiro temporário e substitui o anterior', () => {
  const file = tmp();
  const s = freshState();
  s.lastRecordId = 1;
  saveStateAtomic(file, s);
  s.lastRecordId = 2;
  saveStateAtomic(file, s);
  assert.equal(JSON.parse(readFileSync(file, 'utf8')).lastRecordId, 2);
  assert.equal(existsSync(`${file}.tmp`), false);
});

test('ficheiro corrompido (ex.: meio-escrito): guarda cópia e recomeça, sem lançar erro', () => {
  const file = tmp();
  saveStateAtomic(file, freshState());
  writeFileSync(file, '{"version":1,"lastRecor');
  const { state, warning } = loadState(file);
  assert.equal(state.lastRecordId, 0);
  assert.match(warning, /ilegível/);
  assert.ok(readdirSync(join(file, '..')).some((n) => n.includes('.corrupt-')));
});

test('lastRecordId inválido é tratado como corrupção', () => {
  const file = tmp();
  saveStateAtomic(file, freshState());
  writeFileSync(file, JSON.stringify({ version: 1, lastRecordId: -5 }));
  assert.equal(loadState(file).state.lastRecordId, 0);
});

test('a lista de rejeitados fica limitada', () => {
  const file = tmp();
  const s = freshState();
  s.rejected = Array.from({ length: 300 }, (_, i) => ({ recordId: i }));
  saveStateAtomic(file, s);
  assert.equal(loadState(file).state.rejected.length, 100);
});
