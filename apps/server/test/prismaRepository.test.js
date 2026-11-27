// Testa a LÓGICA do repositório Prisma (tratamento de corridas) com um "db" falso.
// Não prova o comportamento do Prisma real; isso é o teste de integração (DATABASE_URL_TEST).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPrismaRepository } from '../src/repositories/prismaRepository.js';

const p2002 = () => Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
const event = {
  eventKey: 'PC-01:1:1',
  printerName: 'P',
  documentName: 'D',
  windowsUser: null,
  pages: 1,
  copies: null,
  sizeBytes: 10,
  status: 'completed',
  printedAt: new Date('2026-01-01T10:00:00Z'),
};
const agent = { id: 'a1', computerId: 'c1' };

test('evento novo: cria impressora e registo (sizeBytes como BigInt)', async () => {
  let data;
  const db = {
    printJob: {
      findUnique: async () => null,
      create: async (args) => ((data = args.data), { id: 'j1' }),
    },
    printer: { upsert: async () => ({ id: 'pr1' }) },
  };
  const r = await createPrismaRepository(db).saveEvent({ agent, event, rawEvent: null });
  assert.deepEqual(r, { created: true, jobId: 'j1' });
  assert.equal(data.sizeBytes, 10n);
  assert.equal(data.printerId, 'pr1');
  assert.ok(!('rawEvent' in data));
});

test('evento já existente: não tenta criar', async () => {
  const db = {
    printJob: { findUnique: async () => ({ id: 'j0' }), create: async () => assert.fail('não devia criar') },
    printer: { upsert: async () => assert.fail('não devia tocar nas impressoras') },
  };
  const r = await createPrismaRepository(db).saveEvent({ agent, event, rawEvent: null });
  assert.deepEqual(r, { created: false, jobId: 'j0' });
});

test('corrida (P2002 no create): trata como duplicado, não como erro', async () => {
  let calls = 0;
  const db = {
    printJob: {
      findUnique: async () => (calls++ === 0 ? null : { id: 'vencedor' }),
      create: async () => {
        throw p2002();
      },
    },
    printer: { upsert: async () => ({ id: 'pr1' }) },
  };
  const r = await createPrismaRepository(db).saveEvent({ agent, event, rawEvent: null });
  assert.deepEqual(r, { created: false, jobId: 'vencedor' });
});

test('P2002 sem registo encontrado depois: o erro propaga-se', async () => {
  const db = {
    printJob: { findUnique: async () => null, create: async () => { throw p2002(); } },
    printer: { upsert: async () => ({ id: 'pr1' }) },
  };
  await assert.rejects(createPrismaRepository(db).saveEvent({ agent, event, rawEvent: null }), /Unique/);
});

test('corrida na impressora (P2002 no upsert): reutiliza a existente', async () => {
  const db = {
    printJob: { findUnique: async () => null, create: async () => ({ id: 'j1' }) },
    printer: { upsert: async () => { throw p2002(); }, findUnique: async () => ({ id: 'pr-existente' }) },
  };
  const r = await createPrismaRepository(db).saveEvent({ agent, event, rawEvent: null });
  assert.equal(r.created, true);
});

test('erros que não são de unicidade propagam-se (viram 500)', async () => {
  const db = {
    printJob: { findUnique: async () => null, create: async () => { throw new Error('ligação perdida'); } },
    printer: { upsert: async () => ({ id: 'pr1' }) },
  };
  await assert.rejects(createPrismaRepository(db).saveEvent({ agent, event, rawEvent: null }), /ligação perdida/);
});

test('rawEvent é incluído apenas quando fornecido', async () => {
  let data;
  const db = {
    printJob: { findUnique: async () => null, create: async (a) => ((data = a.data), { id: 'j1' }) },
    printer: { upsert: async () => ({ id: 'pr1' }) },
  };
  await createPrismaRepository(db).saveEvent({ agent, event, rawEvent: { a: 1 } });
  assert.deepEqual(data.rawEvent, { a: 1 });
});

test('findAgentByTokenHash devolve o hostname do computador', async () => {
  const db = {
    agent: {
      findUnique: async () => ({ id: 'a1', computerId: 'c1', tokenHash: 'h', active: true, computer: { hostname: 'PC-01' } }),
    },
  };
  const r = await createPrismaRepository(db).findAgentByTokenHash('h');
  assert.deepEqual(r, { id: 'a1', computerId: 'c1', hostname: 'PC-01', tokenHash: 'h', active: true });
});
