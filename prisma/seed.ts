import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';

function createSeedClient() {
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
    max: 3,
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 15000,
  });
  return {
    prisma: new PrismaClient({ adapter: new PrismaPg(pool) }),
    pool,
  };
}

export async function seedDatabase(client: PrismaClient) {
  const salasCount = await client.sala.count();
  if (salasCount === 0) {
    await client.sala.createMany({
      data: [
        {
          codigo: 'A-204',
          edificio: 'Edificio A',
          piso: 2,
          tieneProyector: true,
          tienePC: true,
          activa: true,
        },
        {
          codigo: 'B-101',
          edificio: 'Edificio B',
          piso: 1,
          tieneProyector: true,
          tienePC: false,
          activa: true,
        },
      ],
      skipDuplicates: true,
    });
    console.log('Seed salas: creadas A-204 y B-101');
  }

  const adminEmail = 'admin@autonoma.cl';
  const existingAdmin = await client.usuario.findUnique({
    where: { email: adminEmail },
  });

  if (!existingAdmin) {
    const hashedPassword = await bcrypt.hash('Admin2026!', 10);
    const createdAdmin = await client.usuario.create({
      data: {
        email: adminEmail,
        nombre: 'Administrador TI',
        password: hashedPassword,
        rol: 'ADMIN',
        activo: true,
      },
    });
    console.log(
      `Seed usuario ADMIN creado: ${createdAdmin.email} (nombre: ${createdAdmin.nombre}, rol: ${createdAdmin.rol})`
    );
  } else {
    console.log(
      `Seed usuario ADMIN ya existe: ${existingAdmin.email} (rol: ${existingAdmin.rol})`
    );
  }
}

const isDirectRun =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1]?.endsWith('seed.ts');

if (isDirectRun) {
  const { prisma, pool } = createSeedClient();
  seedDatabase(prisma)
    .then(async () => {
      await prisma.$disconnect();
      await pool.end();
    })
    .catch(async (error) => {
      console.error('Error en seed de base de datos:', error);
      await prisma.$disconnect();
      await pool.end();
      process.exit(1);
    });
}
