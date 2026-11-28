// A leitura dos ficheiros do Prisma tem de funcionar quando o projeto está numa pasta
// com espaços e acentos (caso real: "C:\Projetos\Sistema de monitoramento ...").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defaultPrismaDir, loadPrismaFiles } from '../testkit/prismaFiles.js';

const serverDir = fileURLToPath(new URL('..', import.meta.url));
const sharedDir = fileURLToPath(new URL('../../../shared', import.meta.url));
const NASTY = 'Sistema de monitoramento é ção ñ';

function copyProjectTo(base) {
  const server = join(base, 'apps', 'server');
  mkdirSync(server, { recursive: true });
  for (const d of ['prisma', 'testkit', 'test']) cpSync(join(serverDir, d), join(server, d), { recursive: true });
  // O package.json real traz "type": "module". Sem ele (ou com um package.json ancestral a dizer
  // "commonjs", por exemplo numa pasta acima de %TEMP%) o Node trata os .js como CommonJS e dá
  // "Cannot use import statement outside a module". O package.json mais próximo é o que manda.
  cpSync(join(serverDir, 'package.json'), join(server, 'package.json'));
  return server;
}

test('loadPrismaFiles lê os mesmos ficheiros a partir de uma cópia em pasta com espaços e acentos', () => {
  const base = mkdtempSync(join(tmpdir(), `${NASTY}-`));
  try {
    const server = copyProjectTo(base);
    assert.match(server, / /);
    const original = loadPrismaFiles(defaultPrismaDir);
    const copia = loadPrismaFiles(join(server, 'prisma'));
    assert.equal(copia.schemaText, original.schemaText);
    assert.equal(copia.sql, original.sql);
    assert.equal(copia.lockText, original.lockText);
    assert.deepEqual(copia.migrationNames, original.migrationNames);
    assert.ok(copia.sql.includes('CREATE TABLE "PrintJob"'));
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('o caminho por omissão do testkit não tem %-codificação nem prefixo duplicado', () => {
  assert.ok(!defaultPrismaDir.includes('%'));
  assert.ok(existsSync(defaultPrismaDir));
  assert.equal(defaultPrismaDir.match(/[A-Za-z]:[\\/]/g)?.length ?? 0, process.platform === 'win32' ? 1 : 0, 'sem "C:\\C:"');
});

test('REGRESSÃO DO ERRO REAL: o teste de consistência corre em pasta com espaços e acentos (processo real)', (t) => {
  const base = mkdtempSync(join(tmpdir(), `${NASTY}-`));
  try {
    const server = copyProjectTo(base);
    // O testkit importa "@asvath/shared": liga-o como o npm faz (ligação/junção para a pasta real).
    mkdirSync(join(base, 'node_modules', '@asvath'), { recursive: true });
    try {
      symlinkSync(sharedDir, join(base, 'node_modules', '@asvath', 'shared'), 'junction');
    } catch (error) {
      t.skip(`não foi possível criar a ligação (${error.code})`);
      return;
    }
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    const r = spawnSync(process.execPath, ['--test', join('test', 'migration-consistency.test.js')], { cwd: server, env, encoding: 'utf8' });
    assert.equal(r.status, 0, `${r.stdout}\n${r.stderr}`);
    assert.match(r.stdout, /# pass 8/);
    assert.match(r.stdout, /# fail 0/);
    assert.ok(!/ENOENT/.test(r.stdout + r.stderr));
    assert.ok(!/Cannot use import statement/.test(r.stdout + r.stderr));
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});
