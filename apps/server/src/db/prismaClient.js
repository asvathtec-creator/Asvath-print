import { chooseAdapter } from './adapterChoice.js';

// Cria o cliente Prisma 7 com o driver adapter adequado (ver adapterChoice.js).
// O cliente é gerado por "npm run db:generate" em src/generated/prisma (TypeScript; ignorado pelo Git).
// As importações são dinâmicas para que os testes (repositório em memória) não precisem de nada disto.
export async function createPrismaClient(connectionString, adapterOverride = process.env.DB_ADAPTER) {
  const kind = chooseAdapter(connectionString, adapterOverride);
  const { PrismaClient } = await import('../generated/prisma/client.ts');
  let adapter;
  if (kind === 'neon') {
    const { PrismaNeon } = await import('@prisma/adapter-neon');
    adapter = new PrismaNeon({ connectionString });
  } else {
    const { PrismaPg } = await import('@prisma/adapter-pg');
    adapter = new PrismaPg({ connectionString });
  }
  return new PrismaClient({ adapter });
}
