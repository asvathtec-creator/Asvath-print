import { test } from 'node:test';
import assert from 'node:assert/strict';
import { csvCell, toCsv } from '../src/lib/csv.js';
import { hashPassword, passwordProblems, verifyPassword } from '../src/lib/password.js';
import { createLoginLimiter } from '../src/lib/rateLimit.js';
import { bucketKey, formatLocal, isValidTimeZone, nextBucketKey } from '../src/lib/time.js';
import { parseQuery } from '../src/lib/queryParams.js';

const FAST = { N: 1024, r: 8, p: 1 }; // só nos testes (rápido)

test('palavra-passe: hash scrypt com sal, nunca em texto, e verificação correta', async () => {
  const a = await hashPassword('uma-palavra-passe', FAST);
  const b = await hashPassword('uma-palavra-passe', FAST);
  assert.match(a, /^scrypt\$1024\$8\$1\$/);
  assert.ok(!a.includes('uma-palavra-passe'));
  assert.notEqual(a, b, 'sal diferente em cada hash');
  assert.equal(await verifyPassword('uma-palavra-passe', a), true);
  assert.equal(await verifyPassword('outra-coisa-xx', a), false);
  assert.equal(await verifyPassword('x', 'lixo'), false);
  assert.equal(await verifyPassword('x', undefined), false);
});

test('hash com parâmetros por omissão usa N=32768', async () => {
  assert.match(await hashPassword('abcdefghij'), /^scrypt\$32768\$8\$1\$/);
});

test('regras da palavra-passe', () => {
  assert.deepEqual(passwordProblems('abcdefghij'), []);
  assert.ok(passwordProblems('curta').length > 0);
  assert.ok(passwordProblems(' '.repeat(12)).length > 0);
  assert.ok(passwordProblems('x'.repeat(129)).length > 0);
  assert.ok(passwordProblems(undefined).length > 0);
});

test('limitador: bloqueia à 5.ª falha, desbloqueia após a janela e o sucesso limpa IP+email', () => {
  let t = 0;
  const l = createLoginLimiter({ max: 5, windowMs: 1000, now: () => t });
  for (let i = 0; i < 4; i += 1) l.fail('1.1.1.1', 'a@x.pt');
  assert.equal(l.check('1.1.1.1', 'a@x.pt').blocked, false);
  l.fail('1.1.1.1', 'a@x.pt');
  const blocked = l.check('1.1.1.1', 'a@x.pt');
  assert.equal(blocked.blocked, true);
  assert.ok(blocked.retryAfterSeconds >= 1);
  assert.equal(l.check('1.1.1.1', 'outro@x.pt').blocked, false, 'outro email não é bloqueado');
  t = 1500;
  assert.equal(l.check('1.1.1.1', 'a@x.pt').blocked, false);
  l.fail('2.2.2.2', 'b@x.pt');
  l.success('2.2.2.2', 'b@x.pt');
  assert.equal(l.check('2.2.2.2', 'b@x.pt').blocked, false);
});

test('limitador: muitos emails diferentes do mesmo IP também são bloqueados', () => {
  const l = createLoginLimiter({ max: 2, windowMs: 60_000, now: () => 0 });
  for (let i = 0; i < 8; i += 1) l.fail('9.9.9.9', `u${i}@x.pt`);
  assert.equal(l.check('9.9.9.9', 'novo@x.pt').blocked, true);
});

test('CSV: BOM, separador ";", CRLF, acentos, aspas, vírgulas, ponto e vírgula e quebras de linha', () => {
  const csv = toCsv(['Documento', 'Páginas'], [
    ['Relatório "final", versão 2', 3],
    ['linha 1\nlinha 2', null],
    ['Planta; escala 1:50', 10],
    ['Café à pressão', 0],
  ]);
  assert.ok(csv.startsWith('\uFEFF'));
  assert.equal(csv.split('\r\n')[0], '\uFEFFDocumento;Páginas');
  assert.ok(csv.includes('"Relatório ""final"", versão 2";3'));
  assert.ok(csv.includes('"linha 1\nlinha 2";'));
  assert.ok(csv.includes('"Planta; escala 1:50";10'));
  assert.ok(csv.includes('Café à pressão;0'));
  assert.ok(csv.endsWith('\r\n'));
});

test('CSV: campo ausente fica vazio e texto que parece fórmula é neutralizado', () => {
  assert.equal(csvCell(null), '');
  assert.equal(csvCell(undefined), '');
  assert.equal(csvCell(0), '0');
  assert.equal(csvCell('=SOMA(A1)'), "'=SOMA(A1)");
  assert.equal(csvCell('@cmd'), "'@cmd");
  assert.equal(csvCell('normal'), 'normal');
});

test('fusos horários: validação, hora local e períodos (dia, semana ISO, mês)', () => {
  assert.equal(isValidTimeZone('Africa/Luanda'), true);
  assert.equal(isValidTimeZone('Nao/Existe'), false);
  assert.equal(isValidTimeZone(''), false);
  const d = new Date('2026-11-29T23:30:00Z'); // domingo 23:30 UTC = 00:30 de segunda em Luanda (UTC+1)
  assert.equal(formatLocal(d, 'Africa/Luanda'), '2026-11-30 00:30:00');
  assert.equal(bucketKey(d, 'day', 'UTC'), '2026-11-29');
  assert.equal(bucketKey(d, 'day', 'Africa/Luanda'), '2026-11-30');
  assert.equal(bucketKey(d, 'week', 'UTC'), '2026-11-23'); // segunda-feira anterior
  assert.equal(bucketKey(d, 'week', 'Africa/Luanda'), '2026-11-30');
  assert.equal(bucketKey(d, 'month', 'Africa/Luanda'), '2026-11');
  assert.equal(nextBucketKey('2026-12-31', 'day'), '2027-01-01');
  assert.equal(nextBucketKey('2026-12-28', 'week'), '2027-01-04');
  assert.equal(nextBucketKey('2026-12', 'month'), '2027-01');
});

test('parâmetros: aceita válidos, rejeita desconhecidos, repetidos, datas sem fuso, UUID e limites', () => {
  const ok = parseQuery({ from: '2026-11-01T00:00:00+01:00', to: '2026-11-30T23:59:59Z', page: '2', pageSize: '50', q: ' vinil ' }, ['from', 'to', 'page', 'pageSize', 'q']);
  assert.equal(ok.page, 2);
  assert.equal(ok.pageSize, 50);
  assert.equal(ok.q, 'vinil');
  assert.equal(ok.tz, 'Africa/Luanda');
  const bad = (q, allowed = ['from', 'to', 'page', 'pageSize', 'computerId', 'sortBy', 'tz']) => assert.throws(() => parseQuery(q, allowed), (e) => e.status === 400 && e.code === 'VALIDATION_ERROR');
  bad({ from: '2026-11-01' });
  bad({ from: '2026-11-01T00:00:00' });
  bad({ from: '2026-12-01T00:00:00Z', to: '2026-11-01T00:00:00Z' });
  bad({ page: '0' });
  bad({ pageSize: '101' });
  bad({ pageSize: 'abc' });
  bad({ computerId: 'nao-e-uuid' });
  bad({ sortBy: 'password' });
  bad({ tz: 'Lixo/Lixo' });
  bad({ desconhecido: '1' });
  bad({ page: ['1', '2'] });
  assert.throws(() => parseQuery({ q: "'; DROP TABLE x; --" + 'x'.repeat(300) }, ['q']), (e) => e.status === 400);
});
