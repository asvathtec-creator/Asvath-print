// Verificação ESTÁTICA: o schema.prisma e a migração inicial descrevem a mesma estrutura.
// Limites: usa um analisador próprio (subconjunto do Prisma/SQL usado neste projeto). NÃO executa SQL e NÃO
// substitui "npm run db:verify" (migrate deploy + migrate diff num PostgreSQL real).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('../prisma/', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const schemaText = read('schema.prisma');
const migrationsDir = new URL('migrations/', root);
const migrationNames = readdirSync(migrationsDir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);

const TYPE = { String: 'TEXT', Int: 'INTEGER', BigInt: 'BIGINT', Boolean: 'BOOLEAN', DateTime: 'TIMESTAMP(3)', Json: 'JSONB' };
const list = (text) => text.split(',').map((s) => s.trim().replace(/"/g, '')).filter(Boolean);

/** Estrutura esperada, derivada do schema.prisma. */
function expectedFromSchema(text) {
  const models = {};
  for (const m of text.matchAll(/^model\s+(\w+)\s*\{([\s\S]*?)^\}/gm)) models[m[1]] = m[2];
  const names = Object.keys(models);
  const tables = {};
  const indexes = [];
  const fks = [];
  for (const [model, body] of Object.entries(models)) {
    const columns = {};
    for (const raw of body.split('\n')) {
      const line = raw.replace(/\/\/.*$/, '').trim();
      if (!line) continue;
      let m;
      if ((m = /^@@unique\(\[([^\]]+)\]\)/.exec(line))) {
        const cols = list(m[1]);
        indexes.push({ name: `${model}_${cols.join('_')}_key`, table: model, unique: true, cols });
        continue;
      }
      if ((m = /^@@index\(\[([^\]]+)\]\)/.exec(line))) {
        const cols = list(m[1]);
        indexes.push({ name: `${model}_${cols.join('_')}_idx`, table: model, unique: false, cols });
        continue;
      }
      m = /^(\w+)\s+(\w+)(\?|\[\])?\s*(.*)$/.exec(line);
      if (!m) continue;
      const [, field, type, mod, attrs] = m;
      if (mod === '[]') continue; // lista de relação (sem coluna)
      if (names.includes(type)) {
        const rel = /@relation\(fields:\s*\[([^\]]+)\],\s*references:\s*\[([^\]]+)\]\)/.exec(attrs);
        assert.ok(rel, `relação ${model}.${field} sem fields/references`);
        assert.notEqual(mod, '?', 'relações opcionais não existem neste schema (mudariam o ON DELETE)');
        fks.push({ name: `${model}_${list(rel[1]).join('_')}_fkey`, table: model, cols: list(rel[1]), refTable: type, refCols: list(rel[2]), onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
        continue;
      }
      assert.ok(TYPE[type], `tipo Prisma não mapeado: ${type}`);
      let def = null;
      const d = /@default\(([^)]*\)?)\)/.exec(attrs);
      if (d) {
        if (d[1] === 'now()') def = 'CURRENT_TIMESTAMP';
        else if (d[1] === 'true' || d[1] === 'false') def = d[1];
        else if (d[1] === 'uuid()') def = null; // gerado pelo Prisma, não pela BD
        else assert.fail(`@default não suportado no teste: ${d[1]}`);
      }
      columns[field] = { type: TYPE[type], notNull: mod !== '?', default: def };
      if (/@unique\b/.test(attrs)) indexes.push({ name: `${model}_${field}_key`, table: model, unique: true, cols: [field] });
      if (/@id\b/.test(attrs)) columns[field].pk = true;
    }
    tables[model] = columns;
  }
  return { tables, indexes, fks };
}

/** Estrutura real descrita no SQL da migração. */
function actualFromSql(sql) {
  const tables = {};
  const pkeys = {};
  for (const m of sql.matchAll(/CREATE TABLE "(\w+)" \(([\s\S]*?)\n\);/g)) {
    const columns = {};
    for (const raw of m[2].split('\n')) {
      const line = raw.trim();
      if (!line) continue;
      let c;
      if ((c = /^CONSTRAINT "(\w+)" PRIMARY KEY \(([^)]*)\),?$/.exec(line))) {
        pkeys[m[1]] = { name: c[1], cols: list(c[2]) };
        continue;
      }
      c = /^"(\w+)"\s+([A-Z0-9()]+)(\s+NOT NULL)?(?:\s+DEFAULT\s+(\S+?))?,?$/.exec(line);
      assert.ok(c, `linha SQL não reconhecida em ${m[1]}: ${line}`);
      columns[c[1]] = { type: c[2], notNull: Boolean(c[3]), default: c[4] ?? null };
    }
    tables[m[1]] = columns;
  }
  const indexes = [...sql.matchAll(/CREATE (UNIQUE )?INDEX "(\w+)" ON "(\w+)"\(([^)]*)\);/g)].map((m) => ({
    name: m[2], table: m[3], unique: Boolean(m[1]), cols: list(m[4]),
  }));
  const fks = [...sql.matchAll(/ALTER TABLE "(\w+)" ADD CONSTRAINT "(\w+)" FOREIGN KEY \(([^)]*)\) REFERENCES "(\w+)"\(([^)]*)\) ON DELETE (RESTRICT|CASCADE|SET NULL) ON UPDATE (\w+);/g)].map((m) => ({
    name: m[2], table: m[1], cols: list(m[3]), refTable: m[4], refCols: list(m[5]), onDelete: m[6], onUpdate: m[7],
  }));
  return { tables, pkeys, indexes, fks };
}

const byName = (a, b) => a.name.localeCompare(b.name);
const expected = expectedFromSchema(schemaText);
const sql = readFileSync(join(migrationsDir.pathname, migrationNames[0], 'migration.sql'), 'utf8');
const actual = actualFromSql(sql);

test('há exatamente uma migração (inicial) e o provider é postgresql', () => {
  assert.equal(migrationNames.length, 1);
  assert.match(migrationNames[0], /^\d{14}_init$/);
  assert.match(read('migrations/migration_lock.toml'), /provider\s*=\s*"postgresql"/);
  assert.match(schemaText, /datasource db \{\s*provider\s*=\s*"postgresql"\s*\}/);
  assert.ok(!/\burl\s*=|directUrl/.test(schemaText.replace(/\/\/.*$/gm, '')), 'Prisma 7: sem url/directUrl no schema');
});

test('as mesmas tabelas existem no schema e na migração', () => {
  assert.deepEqual(Object.keys(actual.tables).sort(), Object.keys(expected.tables).sort());
});

test('colunas: nome, tipo PostgreSQL, NOT NULL e DEFAULT coincidem', () => {
  for (const [table, cols] of Object.entries(expected.tables)) {
    assert.deepEqual(Object.keys(actual.tables[table]).sort(), Object.keys(cols).sort(), `colunas de ${table}`);
    for (const [name, exp] of Object.entries(cols)) {
      const got = actual.tables[table][name];
      assert.equal(got.type, exp.type, `${table}.${name}: tipo`);
      assert.equal(got.notNull, exp.notNull || Boolean(exp.pk), `${table}.${name}: NOT NULL`);
      assert.equal(got.default, exp.default, `${table}.${name}: DEFAULT`);
    }
  }
});

test('chaves primárias seguem a convenção do Prisma (Modelo_pkey sobre "id")', () => {
  for (const table of Object.keys(expected.tables)) {
    assert.deepEqual(actual.pkeys[table], { name: `${table}_pkey`, cols: ['id'] }, table);
  }
});

test('índices e restrições únicas coincidem (nome, tabela, colunas, unicidade)', () => {
  assert.deepEqual([...actual.indexes].sort(byName), [...expected.indexes].sort(byName));
});

test('chaves estrangeiras coincidem (RESTRICT / CASCADE por omissão do Prisma)', () => {
  assert.deepEqual([...actual.fks].sort(byName), [...expected.fks].sort(byName));
});

test('requisitos do prompt: eventKey único, hostname único, tokenHash único, (computerId,name) único', () => {
  const has = (name) => actual.indexes.some((i) => i.name === name && i.unique);
  for (const n of ['PrintJob_eventKey_key', 'Computer_hostname_key', 'Agent_tokenHash_key', 'Printer_computerId_name_key']) {
    assert.ok(has(n), n);
  }
  const names = actual.indexes.map((i) => i.name);
  assert.ok(names.includes('PrintJob_printedAt_idx'));
  assert.ok(names.includes('PrintJob_computerId_printedAt_idx'));
});

test('campos opcionais do PrintJob aceitam NULL e os obrigatórios não', () => {
  const j = actual.tables.PrintJob;
  for (const c of ['windowsUser', 'pages', 'copies', 'sizeBytes', 'rawEvent']) assert.equal(j[c].notNull, false, c);
  for (const c of ['eventKey', 'agentId', 'computerId', 'printerId', 'documentName', 'status', 'printedAt', 'receivedAt']) assert.equal(j[c].notNull, true, c);
  assert.equal(j.sizeBytes.type, 'BIGINT');
  assert.equal(j.rawEvent.type, 'JSONB');
});
