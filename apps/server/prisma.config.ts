// Configuração do Prisma CLI (Prisma 7). O URL da base de dados já não fica no schema.prisma.
// As migrações usam SEMPRE a ligação DIRETA do Neon (DIRECT_URL), nunca a agrupada.
import { defineConfig } from 'prisma/config';

// Em desenvolvimento lê o .env (da raiz do repositório ou desta pasta). Em produção (Railway)
// as variáveis vêm do painel e estes ficheiros não existem.
for (const file of ['.env', '../../.env']) {
  try {
    process.loadEnvFile(file);
  } catch {
    // ficheiro inexistente: ignorar
  }
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: {
    url: process.env.DIRECT_URL as string,
  },
});
