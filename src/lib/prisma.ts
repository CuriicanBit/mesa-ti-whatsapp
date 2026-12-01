import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  pgPool: Pool | undefined;
};

function createPgPool() {
  if (!globalForPrisma.pgPool) {
    const rawUrl = process.env.DATABASE_URL;
    if (!rawUrl) {
      throw new Error('DATABASE_URL must be set in environment variables.');
    }

    const parsedUrl = new URL(rawUrl);
    if (
      parsedUrl.searchParams.get('sslmode') === 'require' &&
      !parsedUrl.searchParams.has('uselibpqcompat')
    ) {
      parsedUrl.searchParams.set('sslmode', 'verify-full');
    }

    const pool = new Pool({
      connectionString: parsedUrl.toString(),
      max: 5,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 15000,
    });

    pool.on('error', (err) => {
      console.warn(
        'PostgreSQL idle pool client reset; a fresh connection will open on demand:',
        err.message
      );
    });

    globalForPrisma.pgPool = pool;
  }

  return globalForPrisma.pgPool;
}

const pool = createPgPool();
const adapter = new PrismaPg(pool);

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === 'development' ? ['warn'] : [],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}
