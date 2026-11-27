// Cria o cliente Prisma 7 com o adaptador do Neon (ligação AGRUPADA, DATABASE_URL).
// O cliente é gerado por "npm run db:generate" em src/generated/prisma (TypeScript; ignorado pelo Git).
// A importação é dinâmica para que os testes (repositório em memória) não precisem dele.
export async function createPrismaClient(connectionString) {
  const [{ PrismaNeon }, { PrismaClient }] = await Promise.all([
    import('@prisma/adapter-neon'),
    import('../generated/prisma/client.ts'),
  ]);
  const adapter = new PrismaNeon({ connectionString });
  return new PrismaClient({ adapter });
}
