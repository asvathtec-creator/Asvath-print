// A leitura dos ficheiros do Prisma tem de funcionar quando o projeto está numa pasta
// com espaços e acentos (caso real: "C:\Projetos\Sistema de monitoramento ...").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defaultPrismaDir, loadPrismaFiles } from '../testkit/prismaFiles.js';
import { cleanChildEnv, parseTestSummary, stripAnsi } from '../testkit/testOutput.js';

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

// Formatos de saída com que o processo filho é lançado. A verificação NÃO depende do formato:
// o critério é o código de saída 0 e as contagens lidas por parseTestSummary (que remove ANSI).
const REPORTERS = [
  { name: 'reporter predefinido, sem cor', args: [], env: { NO_COLOR: '1' } },
  { name: 'spec, sem cor', args: ['--test-reporter=spec'], env: { NO_COLOR: '1' } },
  { name: 'spec, com cor ANSI (como no Node 26 do Windows)', args: ['--test-reporter=spec'], env: { FORCE_COLOR: '1' }, expectAnsi: true },
  { name: 'tap', args: ['--test-reporter=tap'], env: { NO_COLOR: '1' }, optional: true },
];

test('REGRESSÃO DO ERRO REAL: o teste de consistência corre em pasta com espaços e acentos (processo real)', async (t) => {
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

    // Número de testes do ficheiro, calculado (não fixo): continua certo se forem acrescentados testes.
    const source = readFileSync(join(serverDir, 'test', 'migration-consistency.test.js'), 'utf8');
    const expected = (source.match(/^test\(/gm) ?? []).length;
    assert.ok(expected >= 8, `o ficheiro devia ter pelo menos 8 testes (tem ${expected})`);

    for (const cfg of REPORTERS) {
      const r = spawnSync(process.execPath, ['--test', ...cfg.args, join('test', 'migration-consistency.test.js')], {
        cwd: server,
        env: cleanChildEnv(cfg.env),
        encoding: 'utf8',
      });
      const raw = `${r.stdout}\n${r.stderr}`;
      const text = stripAnsi(raw);

      // Um reporter pode não existir nesta versão do Node (ex.: "tap" em versões futuras): só então se ignora.
      if (cfg.optional && r.status !== 0 && /reporter|tap/i.test(text) && parseTestSummary(text).pass === undefined) {
        t.diagnostic(`reporter "${cfg.name}" indisponível nesta versão do Node (${process.version}); ignorado`);
        continue;
      }

      const where = `[${cfg.name} | Node ${process.version}]`;
      assert.equal(r.status, 0, `${where} código de saída ${r.status}\n${text}`);
      const summary = parseTestSummary(text);
      assert.equal(summary.pass, expected, `${where} contagem de "pass" não encontrada ou errada\n${text}`);
      assert.equal(summary.fail, 0, `${where} fail\n${text}`);
      if (cfg.expectAnsi) assert.notEqual(raw, text, `${where} esperava códigos ANSI na saída (o teste devia exercitar a remoção)`);
      assert.ok(!/ENOENT/.test(text), `${where} ENOENT`);
      assert.ok(!/Cannot use import statement/.test(text), `${where} erro de módulo ESM`);
    }
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});
