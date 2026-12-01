import type { NextFunction, Request, Response } from 'express';
import { findActiveUsuarioById } from '../db/users.ts';
import { verifySessionToken, type SessionUser } from '../lib/session.ts';

export const SESSION_COOKIE_NAME = 'mesati_session';

export interface AuthRequest extends Request {
  user?: SessionUser;
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

function isSameOriginRequest(req: Request): boolean {
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '') as string;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) return true;
    } catch {
      return false;
    }
  }
  return req.headers['x-requested-with'] === 'XMLHttpRequest';
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  let token = '';
  let fromCookie = false;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice('Bearer '.length).trim();
  } else {
    const cookies = parseCookies(req.headers.cookie);
    if (cookies[SESSION_COOKIE_NAME]) {
      token = cookies[SESSION_COOKIE_NAME];
      fromCookie = true;
    }
  }

  if (!token) {
    return res
      .status(401)
      .json({ error: 'No autorizado: inicia sesión para continuar.' });
  }

  if (
    fromCookie &&
    ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase()) &&
    !isSameOriginRequest(req)
  ) {
    return res
      .status(403)
      .json({ error: 'Solicitud rechazada: origen no verificado.' });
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
