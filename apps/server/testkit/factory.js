import { generateToken, hashToken } from '../src/lib/token.js';
import { createMemoryRepository } from '../src/repositories/memoryRepository.js';

/** Cria repositório em memória com um computador e um agente. Devolve também o token (em claro). */
export async function setup({ hostname = 'PC-01', name = 'Agente de teste' } = {}) {
  const repo = createMemoryRepository();
  const token = generateToken();
  const created = await repo.createComputerAndAgent({ hostname, name, tokenHash: hashToken(token) });
  const agent = { id: created.agentId, computerId: created.computerId, hostname };
  return { repo, token, agent, created };
}

/** Evento SINTÉTICO de teste (não é um evento real do Windows). */
export function makeEvent(overrides = {}) {
  return {
    eventKey: 'PC-01:1001:1767261600',
    printedAt: '2026-01-01T10:00:00.000Z',
    printerName: 'Impressora Sintética',
    documentName: 'documento-sintetico.pdf',
    windowsUser: 'utilizador.teste',
    pages: 3,
    copies: null,
    sizeBytes: 12345,
    status: 'completed',
    ...overrides,
  };
}
