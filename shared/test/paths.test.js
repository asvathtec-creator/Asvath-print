// Prova que a leitura de ficheiros funciona em caminhos com ESPAÇOS e ACENTOS
// (ex.: "C:\Projetos\Sistema de monitoramento é ção\..."). Os testes que executam código
// num caminho assim usam processos filhos reais do Node, não simulações.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isMainModule, pathFromMeta } from '../src/paths.js';

const PATHS_JS = fileURLToPath(new URL('../src/paths.js', import.meta.url));
const NASTY = 'Sistema de monitoramento é ção ñ';

function spacedDir() {
  const base = mkdtempSync(join(tmpdir(), `${NASTY}-`));
  const dir = join(base, 'apps', 'server', 'prisma');
  mkdirSync(dir, { recursive: true });
  return { base, dir };
}
/** Corre um script .mjs num processo Node novo, sem herdar o contexto do executor de testes. */
function runNode(file, args = [], cwd) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  return spawnSync(process.execPath, [file, ...args], { cwd, env, encoding: 'utf8' });
}

test('o caminho de teste tem mesmo espaços e acentos', () => {
  const { base } = spacedDir();
  try {
    assert.match(base, / /);
    assert.match(base, /é/);
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('REGRESSÃO: new URL(...).pathname NÃO serve como caminho (deixa %20 e %C3%A9); fileURLToPath serve', () => {
  const { base, dir } = spacedDir();
  try {
    writeFileSync(join(dir, 'dados.txt'), 'olá', 'utf8');
    const url = pathToFileURL(join(dir, 'dados.txt'));
    assert.match(url.pathname, /%20/, 'o pathname fica codificado');
    assert.equal(existsSync(url.pathname), false, 'o caminho antigo falha (ENOENT)');
    assert.equal(existsSync(fileURLToPath(url)), true, 'fileURLToPath funciona');
    assert.equal(readFileSync(fileURLToPath(url), 'utf8'), 'olá');
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('pathFromMeta devolve um caminho descodificado, absoluto e legível', () => {
  const { base, dir } = spacedDir();
  try {
    writeFileSync(join(dir, 'dados.txt'), 'conteúdo ã', 'utf8');
    const meta = pathToFileURL(join(dir, 'modulo.js')).href;
    const p = pathFromMeta(meta, 'dados.txt');
    assert.equal(p, join(dir, 'dados.txt'));
    assert.ok(!p.includes('%'));
    assert.equal(readFileSync(p, 'utf8'), 'conteúdo ã');
    assert.equal(pathFromMeta(meta, '..', 'prisma', 'dados.txt'), join(dir, 'dados.txt'));
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('processo real: um módulo numa pasta com espaços e acentos lê o ficheiro ao lado', () => {
  const { base, dir } = spacedDir();
  try {
    writeFileSync(join(dir, 'dados.txt'), 'Orçamento — ção', 'utf8');
    writeFileSync(
      join(dir, 'ler.mjs'),
      `import { readFileSync } from 'node:fs';\n` +
        `import { pathFromMeta } from ${JSON.stringify(pathToFileURL(PATHS_JS).href)};\n` +
        `process.stdout.write(readFileSync(pathFromMeta(import.meta.url, 'dados.txt'), 'utf8'));\n`,
    );
    const r = runNode(join(dir, 'ler.mjs'));
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout, 'Orçamento — ção');
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('isMainModule: true quando executado diretamente, false quando importado', () => {
  const { base, dir } = spacedDir();
  try {
    const helper = JSON.stringify(pathToFileURL(PATHS_JS).href);
    writeFileSync(join(dir, 'principal.mjs'), `import { isMainModule } from ${helper};\nconsole.log(String(isMainModule(import.meta.url)));\n`);
    writeFileSync(join(dir, 'importador.mjs'), `await import('./principal.mjs');\n`);
    const direto = runNode(join(dir, 'principal.mjs'));
    assert.equal(direto.status, 0, direto.stderr);
    assert.equal(direto.stdout.trim(), 'true');
    const importado = runNode(join(dir, 'importador.mjs'));
    assert.equal(importado.status, 0, importado.stderr);
    assert.equal(importado.stdout.trim(), 'false');
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('isMainModule: true também quando a pasta é aceda por ligação simbólica/junção', (t) => {
  const { base, dir } = spacedDir();
  try {
    const helper = JSON.stringify(pathToFileURL(PATHS_JS).href);
    writeFileSync(join(dir, 'principal.mjs'), `import { isMainModule } from ${helper};\nconsole.log(String(isMainModule(import.meta.url)));\n`);
    const link = join(base, 'atalho com espaços');
    try {
      symlinkSync(dir, link, 'junction');
    } catch (error) {
      t.skip(`não foi possível criar a ligação (${error.code})`);
      return;
    }
    const r = runNode(join(link, 'principal.mjs'));
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout.trim(), 'true');
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('isMainModule: sem argv ou com ficheiro inexistente devolve false (sem lançar)', () => {
  assert.equal(isMainModule(import.meta.url, null), false);
  assert.equal(isMainModule(import.meta.url, ''), false);
  assert.equal(isMainModule(import.meta.url, join(tmpdir(), 'nao-existe-é.mjs')), false);
});
