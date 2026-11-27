import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chooseAdapter } from '../src/db/adapterChoice.js';
import { checkTestDatabase } from '../src/db/safety.js';
import { isUniqueViolation } from '../src/repositories/prismaRepository.js';

test('adaptador: PostgreSQL local usa "pg"; Neon usa "neon"', () => {
  assert.equal(chooseAdapter('postgresql://asvath:x@127.0.0.1:5432/asvath_print_dev'), 'pg');
  assert.equal(chooseAdapter('postgresql://u:p@localhost:5432/db'), 'pg');
  assert.equal(chooseAdapter('postgresql://u:p@ep-abc-123-pooler.eu-central-1.aws.neon.tech/db?sslmode=require'), 'neon');
});

test('adaptador: DB_ADAPTER força a escolha e valida o valor', () => {
  assert.equal(chooseAdapter('postgresql://u:p@x.neon.tech/db', 'pg'), 'pg');
  assert.equal(chooseAdapter('postgresql://u:p@127.0.0.1/db', ' NEON '), 'neon');
  assert.throws(() => chooseAdapter('postgresql://u:p@x/db', 'mysql'), /DB_ADAPTER inválido/);
  assert.throws(() => chooseAdapter('isto não é um url'), /não é um URL/);
});

test('o erro de ligação inválida não revela a ligação', () => {
  try {
    chooseAdapter('segredo-sem-formato');
    assert.fail();
  } catch (e) {
    assert.ok(!e.message.includes('segredo'));
  }
});

test('base de testes: aceita local e remota só com "test" no nome', () => {
  assert.equal(checkTestDatabase('postgresql://asvath:x@127.0.0.1:5432/asvath_print_test').ok, true);
  assert.equal(checkTestDatabase('postgresql://asvath:x@localhost:5432/qualquer').ok, true);
  assert.equal(checkTestDatabase('postgresql://u:p@ep-x.neon.tech/asvath_test').ok, true);
});

test('base de testes: recusa produção, igual à principal, URL inválido e sem nome', () => {
  assert.equal(checkTestDatabase('postgresql://u:p@ep-x.neon.tech/neondb').ok, false);
  const same = 'postgresql://asvath:x@127.0.0.1:5432/asvath_print_dev';
  assert.equal(checkTestDatabase(same, same).ok, false);
  assert.equal(checkTestDatabase('lixo').ok, false);
  assert.equal(checkTestDatabase('mysql://u:p@127.0.0.1/test').ok, false);
  assert.equal(checkTestDatabase('postgresql://u:p@127.0.0.1:5432/').ok, false);
});

test('a razão de recusa nunca inclui a palavra-passe', () => {
  const r = checkTestDatabase('postgresql://u:SEGREDO@ep-x.neon.tech/neondb');
  assert.ok(!r.reason.includes('SEGREDO'));
});

test('duplicado: reconhece P2002, causa do driver adapter (23505) e mensagem', () => {
  assert.equal(isUniqueViolation({ code: 'P2002' }), true);
  assert.equal(isUniqueViolation({ meta: { driverAdapterError: { cause: { kind: 'UniqueConstraintViolation' } } } }), true);
  assert.equal(isUniqueViolation({ meta: { driverAdapterError: { cause: { originalCode: '23505' } } } }), true);
  assert.equal(isUniqueViolation({ cause: { code: '23505' } }), true);
  assert.equal(isUniqueViolation(new Error('Unique constraint failed on the fields: (`eventKey`)')), true);
});

test('duplicado: não confunde outros erros', () => {
  assert.equal(isUniqueViolation(null), false);
  assert.equal(isUniqueViolation(new Error('ligação perdida')), false);
  assert.equal(isUniqueViolation({ code: 'P2025' }), false);
  assert.equal(isUniqueViolation({ cause: { code: '23503' } }), false);
});
