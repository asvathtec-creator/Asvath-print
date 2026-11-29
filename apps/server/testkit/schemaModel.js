// Modelo ESPERADO, derivado do schema.prisma (partilhado pelo teste estático de consistência e pelo de integração).
// Analisador próprio do subconjunto de Prisma usado neste projeto: model, @id, @unique, @default (now/uuid/true/false),
// @@unique, @@index e @relation(fields, references). Falha com mensagem clara se aparecer algo que não conhece.
import assert from 'node:assert/strict';

export const TYPE = { String: 'TEXT', Int: 'INTEGER', BigInt: 'BIGINT', Boolean: 'BOOLEAN', DateTime: 'TIMESTAMP(3)', Json: 'JSONB' };
export const list = (text) => text.split(',').map((s) => s.trim().replace(/"/g, '')).filter(Boolean);

/** Estrutura esperada, derivada do schema.prisma. */
export function expectedFromSchema(text) {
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

