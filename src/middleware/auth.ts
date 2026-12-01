import type { NextFunction, Request, Response } from 'express';
import { findActiveUsuarioById } from '../db/users.ts';
import { verifySessionToken, type SessionUser } from '../lib/session.ts';

export interface AuthRequest extends Request {
  user?: SessionUser;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res
      .status(401)
      .json({ error: 'No autorizado: inicia sesión para continuar.' });
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return res
      .status(401)
      .json({ error: 'No autorizado: token de sesión vacío.' });
  }

  const payload = verifySessionToken(token);
  if (!payload) {
    return res
      .status(401)
      .json({ error: 'No autorizado: sesión inválida o expirada.' });
  }

  try {
    const activeUser = await findActiveUsuarioById(payload.id);
    if (!activeUser) {
      return res
        .status(401)
        .json({ error: 'No autorizado: usuario inactivo o inexistente.' });
    }
    req.user = activeUser;
    return next();
  } catch (error) {
    console.error('Error verifying local session:', error);
    return res
      .status(500)
      .json({ error: 'Error al verificar la sesión de usuario.' });
  }
};
