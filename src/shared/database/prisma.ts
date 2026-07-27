import { PrismaClient } from '@prisma/client';
import { env, isProduction } from '@/config/index.ts';
import { logger } from '@/shared/logger/logger.ts';

/**
 * One Prisma client per process.
 *
 * In development `bun --watch` re-evaluates modules on every save. Without the
 * `globalThis` cache each reload would open a fresh connection pool and the
 * database would run out of connections within a few minutes of editing.
 * Production imports the module exactly once, so it skips the cache.
 */

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createPrismaClient(): PrismaClient {
  return new PrismaClient({
    datasources: { db: { url: env.DATABASE_URL } },
    log: isProduction ? ['error'] : ['error', 'warn'],
  });
}

export const prisma: PrismaClient = globalForPrisma.prisma ?? createPrismaClient();

if (!isProduction) {
  globalForPrisma.prisma = prisma;
}

/** Fail fast at boot rather than on the first request that needs the database. */
export async function connectDatabase(): Promise<void> {
  await prisma.$connect();
  logger.info('Database connected');
}

export async function disconnectDatabase(): Promise<void> {
  await prisma.$disconnect();
  logger.info('Database disconnected');
}
