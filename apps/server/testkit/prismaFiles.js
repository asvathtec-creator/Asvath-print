import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathFromMeta } from '@asvath/shared';

/** Pasta apps/server/prisma, calculada a partir deste ficheiro (funciona com espaços e acentos). */
export const defaultPrismaDir = pathFromMeta(import.meta.url, '..', 'prisma');

/** Lê schema.prisma, a lista de migrações, o migration.sql da primeira e o migration_lock.toml. */
export function loadPrismaFiles(prismaDir = defaultPrismaDir) {
  const migrationsDir = join(prismaDir, 'migrations');
  const migrationNames = readdirSync(migrationsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
  return {
    prismaDir,
    schemaText: readFileSync(join(prismaDir, 'schema.prisma'), 'utf8'),
    lockText: readFileSync(join(migrationsDir, 'migration_lock.toml'), 'utf8'),
    migrationNames,
    sql: readFileSync(join(migrationsDir, migrationNames[0], 'migration.sql'), 'utf8'),
  };
}
