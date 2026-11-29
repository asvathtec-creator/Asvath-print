import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../src/config.js';
import { checkSeedAllowed } from '../src/db/localOnly.js';
import { generateDemoData } from '../src/seed/demoData.js';

const base = { DATABASE_URL: 'postgresql://u:p@127.0.0.1:5432/asvath_print_dev' };

test('configuração da Fase 2: valores por omissão e validação', () => {
  const c = loadConfig(base);
  assert.equal(c.sessionTtlHours, 12);
  assert.equal(c.agentInactiveAfterSeconds, 300);
  assert.equal(c.defaultTimezone, 'Africa/Luanda');
  assert.deepEqual(c.corsOrigins, ['http://localhost:4200', 'http://localhost:8100']);
  assert.throws(() => loadConfig({ ...base, SESSION_TTL_HOURS: '0' }), /SESSION_TTL_HOURS/);
  assert.throws(() => loadConfig({ ...base, AGENT_INACTIVE_AFTER_SECONDS: '5' }), /AGENT_INACTIVE_AFTER_SECONDS/);
  assert.throws(() => loadConfig({ ...base, DEFAULT_TIMEZONE: 'Lixo/Lixo' }), /DEFAULT_TIMEZONE/);
});

test('CORS: nunca aberto — em produção por omissão vazio; "*" e origens com caminho são rejeitados', () => {
  assert.deepEqual(loadConfig({ ...base, NODE_ENV: 'production' }).corsOrigins, []);
  assert.deepEqual(loadConfig({ ...base, CORS_ORIGINS: 'https://painel.exemplo.pt, http://localhost:4200' }).corsOrigins, ['https://painel.exemplo.pt', 'http://localhost:4200']);
  assert.deepEqual(loadConfig({ ...base, CORS_ORIGINS: '' }).corsOrigins, []);
  assert.throws(() => loadConfig({ ...base, CORS_ORIGINS: '*' }), /CORS_ORIGINS/);
  assert.throws(() => loadConfig({ ...base, CORS_ORIGINS: 'http://localhost:4200/' }), /CORS_ORIGINS/);
  assert.throws(() => loadConfig({ ...base, CORS_ORIGINS: 'http://localhost:4200/app' }), /CORS_ORIGINS/);
});

test('seed: só corre em base local que não pareça de produção', () => {
  assert.equal(checkSeedAllowed('postgresql://u:p@127.0.0.1:5432/asvath_print_dev', 'development').ok, true);
  assert.equal(checkSeedAllowed('postgresql://u:p@localhost:5434/asvath_print_dev', undefined).ok, true);
  assert.equal(checkSeedAllowed('postgresql://u:p@ep-x-pooler.neon.tech/db', 'development').ok, false);
  assert.equal(checkSeedAllowed('postgresql://u:p@db.interno.empresa.pt/asvath', 'development').ok, false);
  assert.equal(checkSeedAllowed('postgresql://u:p@127.0.0.1/asvath_prod', 'development').ok, false);
  assert.equal(checkSeedAllowed('postgresql://u:p@127.0.0.1/asvath_print_dev', 'production').ok, false);
  assert.equal(checkSeedAllowed('lixo', 'development').ok, false);
});

test('dados de exemplo: tudo rotulado como DEMO, determinístico, com casos de campos ausentes', () => {
  const now = new Date('2026-11-29T12:00:00Z');
  const a = generateDemoData({ now });
  const b = generateDemoData({ now });
  assert.deepEqual(a, b);
  assert.ok(a.jobs.length > 100);
  assert.ok(a.computers.every((c) => c.hostname.startsWith('DEMO-')));
  assert.ok(a.jobs.every((j) => j.hostname.startsWith('DEMO-') && j.documentName.startsWith('DEMO - ') && j.eventKey.startsWith(j.hostname + ':')));
  assert.ok(a.jobs.some((j) => j.pages === null) && a.jobs.some((j) => j.windowsUser === null) && a.jobs.some((j) => j.copies === null));
  assert.ok(a.jobs.some((j) => j.pages !== null));
  assert.equal(new Set(a.jobs.map((j) => j.eventKey)).size, a.jobs.length);
  assert.ok(a.jobs.every((j) => j.printedAt <= now));
  assert.ok(a.computers.some((c) => c.seenMinutesAgo === null) && a.computers.some((c) => c.seenMinutesAgo > 300));
});
