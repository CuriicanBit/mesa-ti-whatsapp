import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function ensureSalasSeeded(client: PrismaClient = prisma) {
  const count = await client.sala.count();
  if (count === 0) {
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
    console.log('Seeded initial salas: A-204 y B-101');
  } else {
    console.log(`Tabla salas ya contiene ${count} registros; seed omitido.`);
  }
}

const isDirectRun =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1]?.endsWith('seed.ts');

if (isDirectRun) {
  ensureSalasSeeded()
    .then(async () => {
      await prisma.$disconnect();
    })
    .catch(async (error) => {
      console.error('Error seeding salas:', error);
      await prisma.$disconnect();
      process.exit(1);
    });
}
