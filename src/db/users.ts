import { prisma } from '../lib/prisma.ts';

export async function getOrCreateUser(uid: string, email: string, name?: string) {
  try {
    return await prisma.user.upsert({
      where: { uid },
      update: {
        email,
        ...(name ? { name } : {}),
      },
      create: {
        uid,
        email,
        name: name ?? null,
      },
    });
  } catch (error) {
    console.error('Failed to sync user in database:', error);
    throw new Error('No se pudo sincronizar el perfil del usuario.', { cause: error });
  }
}
