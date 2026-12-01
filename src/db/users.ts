import bcrypt from 'bcryptjs';
import { prisma } from '../lib/prisma.ts';
import type { SessionUser } from '../lib/session.ts';

export async function authenticateUsuario(
  email: string,
  password: string
): Promise<SessionUser | null> {
  try {
    const normalizedEmail = email.trim().toLowerCase();
    const usuario = await prisma.usuario.findUnique({
      where: { email: normalizedEmail },
    });

    if (!usuario || !usuario.activo) {
      return null;
    }

    const passwordMatches = await bcrypt.compare(password, usuario.password);
    if (!passwordMatches) {
      return null;
    }

    return {
      id: usuario.id,
      email: usuario.email,
      nombre: usuario.nombre,
      rol: usuario.rol,
    };
  } catch (error) {
    console.error('Failed to authenticate usuario:', error);
    throw new Error('Error al verificar las credenciales.', { cause: error });
  }
}

export async function findActiveUsuarioById(
  id: string
): Promise<SessionUser | null> {
  try {
    const usuario = await prisma.usuario.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        nombre: true,
        rol: true,
        activo: true,
      },
    });

    if (!usuario || !usuario.activo) {
      return null;
    }

    return {
      id: usuario.id,
      email: usuario.email,
      nombre: usuario.nombre,
      rol: usuario.rol,
    };
  } catch (error) {
    console.error('Failed to lookup usuario:', error);
    throw new Error('Error al validar la sesión de usuario.', { cause: error });
  }
}
