// A fixture sintética tem de ler-se também numa pasta com espaços e acentos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fixturesDir, loadFixture } from './helpers.js';

test('loadFixture lê a fixture a partir de uma cópia numa pasta com espaços e acentos', () => {
  const base = mkdtempSync(join(tmpdir(), 'Sistema de monitoramento é ção ñ-'));
  try {
    const dir = join(base, 'test', 'fixtures');
    cpSync(fixturesDir, dir, { recursive: true });
    assert.match(dir, / /);
    assert.deepEqual(loadFixture(dir), loadFixture());
    assert.equal(loadFixture(dir).events.length, 3);
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('o caminho por omissão das fixtures está descodificado', () => {
  assert.ok(!fixturesDir.includes('%'));
});
