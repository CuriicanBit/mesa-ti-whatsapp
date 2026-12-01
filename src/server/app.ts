import express from 'express';
import {
  addTicketMessage,
  closeTicket,
  createSala,
  createTicket,
  getActiveSalas,
  getAllSalas,
  getTicketById,
  getTickets,
  takeTicket,
  toggleSalaActiva,
  type CategoriaTicket,
  type PrioridadTicket,
} from '../db/tickets.ts';
import { getEstadisticas, type StatsRange } from '../db/stats.ts';
import { authenticateUsuario } from '../db/users.ts';
import { signSessionToken } from '../lib/session.ts';
import {
  requireAuth,
  SESSION_COOKIE_NAME,
  type AuthRequest,
} from '../middleware/auth.ts';

const VALID_CATEGORIAS = new Set<CategoriaTicket>([
  'PROYECTOR',
  'INTERNET',
  'AUDIO',
  'PC',
  'OTRO',
]);

const VALID_PRIORIDADES = new Set<PrioridadTicket>(['BAJA', 'MEDIA', 'ALTA']);

export function createApiApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/auth/login', async (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 1) {
      return res
        .status(400)
        .json({ error: 'Ingresa un correo electrónico y contraseña válidos.' });
    }

    try {
      const result = await authenticateUsuario(email, password);
      if (result.status === 'NOT_FOUND') {
        return res.status(401).json({ error: 'Usuario no existe' });
      }
      if (result.status === 'INACTIVE') {
        return res.status(401).json({ error: 'Usuario inactivo' });
      }
      if (result.status === 'INVALID_PASSWORD') {
        return res.status(401).json({ error: 'Contraseña incorrecta' });
      }

      const token = signSessionToken(result.user);

      res.cookie(SESSION_COOKIE_NAME, token, {
        httpOnly: true,
        secure: true,
        sameSite: 'none',
        partitioned: true,
        maxAge: 12 * 60 * 60 * 1000,
        path: '/',
      });

      return res.json({
        success: true,
        token,
        usuario: {
          id: result.user.id,
          email: result.user.email,
          nombre: result.user.nombre,
          rol: result.user.rol,
        },
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Error al iniciar sesión.';
      return res.status(500).json({ error: message });
    }
  });

  app.post('/api/auth/logout', (_req, res) => {
    res.clearCookie(SESSION_COOKIE_NAME, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      partitioned: true,
      path: '/',
    });
    return res.json({ success: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthRequest, res) => {
    res.json({ usuario: req.user });
  });

  app.get('/api/salas', async (req: AuthRequest, res) => {
    if (req.query.all === 'true') {
      return requireAuth(req, res, async () => {
        try {
          const data = await getAllSalas();
          return res.json(data);
        } catch (error) {
          const message =
            error instanceof Error ? error.message : 'Error al obtener las salas.';
          return res.status(500).json({ error: message });
        }
      });
    }

    try {
      const data = await getActiveSalas();
      return res.json(data);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Error al obtener las salas.';
      return res.status(500).json({ error: message });
    }
  });

  app.post('/api/salas', requireAuth, async (req: AuthRequest, res) => {
    const body = req.body ?? {};
    const codigo = typeof body.codigo === 'string' ? body.codigo.trim() : '';
    const edificio = typeof body.edificio === 'string' ? body.edificio.trim() : '';
    const piso = Number(body.piso);
    const tieneProyector = Boolean(body.tieneProyector);
    const tienePC = Boolean(body.tienePC);
    const activa = body.activa === undefined ? true : Boolean(body.activa);

    if (codigo.length < 2 || codigo.length > 30) {
      return res
        .status(400)
        .json({ error: 'El código de la sala debe tener entre 2 y 30 caracteres.' });
    }
    if (edificio.length < 2 || edificio.length > 120) {
      return res
        .status(400)
        .json({ error: 'Ingresa el nombre del edificio (mínimo 2 caracteres).' });
    }
    if (!Number.isInteger(piso) || piso < -5 || piso > 100) {
      return res.status(400).json({ error: 'Ingresa un número de piso válido.' });
    }

    try {
      const created = await createSala({
        codigo,
        edificio,
        piso,
        tieneProyector,
        tienePC,
        activa,
      });
      return res.status(201).json(created);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'No se pudo crear la sala.';
      const status =
        message === 'Ya existe una sala registrada con ese código.' ? 409 : 500;
      return res.status(status).json({ error: message });
    }
  });

  app.patch('/api/salas/:id', requireAuth, async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'ID de sala inválido.' });
    }
    if (typeof req.body?.activa !== 'boolean') {
      return res.status(400).json({ error: 'El campo activa debe ser booleano.' });
    }

    try {
      const updated = await toggleSalaActiva(id, req.body.activa);
      if (!updated) {
        return res.status(404).json({ error: 'Sala no encontrada.' });
      }
      return res.json(updated);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Error al actualizar la sala.';
      return res.status(500).json({ error: message });
    }
  });

  app.get('/api/tickets', requireAuth, async (req: AuthRequest, res) => {
    try {
      const estado =
        typeof req.query.estado === 'string' ? req.query.estado : undefined;
      const carrera =
        typeof req.query.carrera === 'string' ? req.query.carrera : undefined;
      const salaIdRaw =
        typeof req.query.salaId === 'string' ? Number(req.query.salaId) : undefined;
      const salaId =
        salaIdRaw && Number.isInteger(salaIdRaw) && salaIdRaw > 0
          ? salaIdRaw
          : undefined;

      const result = await getTickets({ estado, salaId, carrera });
      res.json(result);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Error al obtener los tickets.';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/tickets/:id', requireAuth, async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'ID de ticket inválido.' });
    }

    try {
      const ticket = await getTicketById(id);
      if (!ticket) {
        return res.status(404).json({ error: 'Ticket no encontrado.' });
      }
      return res.json(ticket);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Error al cargar el ticket.';
      return res.status(500).json({ error: message });
    }
  });

  app.get('/api/estadisticas', requireAuth, async (req: AuthRequest, res) => {
    if (req.user?.rol !== 'ADMIN' && req.user?.rol !== 'CENTRAL') {
      return res.status(403).json({
        error:
          'Acceso restringido: solo usuarios con rol ADMIN o CENTRAL pueden ver las estadísticas.',
      });
    }

    const rawRange =
      typeof req.query.range === 'string' ? req.query.range : '30d';
    const validRanges = new Set<StatsRange>(['hoy', '7d', '30d', 'semestre']);
    const range: StatsRange = validRanges.has(rawRange as StatsRange)
      ? (rawRange as StatsRange)
      : '30d';

    try {
      const data = await getEstadisticas(range);
      return res.json(data);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Error al consultar las estadísticas.';
      return res.status(500).json({ error: message });
    }
  });

  app.post('/api/tickets', async (req, res) => {
    const body = req.body ?? {};
    const salaId = Number(body.salaId);
    const nombreProfesor =
      typeof body.nombreProfesor === 'string' ? body.nombreProfesor.trim() : '';
    const emailProfesor =
      typeof body.emailProfesor === 'string' ? body.emailProfesor.trim() : '';
    const carrera = typeof body.carrera === 'string' ? body.carrera.trim() : '';
    const categoria =
      typeof body.categoria === 'string' ? body.categoria : '';
    const prioridad =
      typeof body.prioridad === 'string' ? body.prioridad : 'MEDIA';
    const descripcion =
      typeof body.descripcion === 'string' ? body.descripcion.trim() : '';

    if (!Number.isInteger(salaId) || salaId <= 0) {
      return res.status(400).json({ error: 'Debes seleccionar una sala válida.' });
    }
    if (nombreProfesor.length < 2 || nombreProfesor.length > 120) {
      return res
        .status(400)
        .json({ error: 'Ingresa el nombre completo del profesor.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailProfesor)) {
      return res
        .status(400)
        .json({ error: 'Ingresa un correo electrónico válido.' });
    }
    if (carrera.length < 2 || carrera.length > 120) {
      return res.status(400).json({ error: 'Selecciona una carrera válida.' });
    }
    if (!VALID_CATEGORIAS.has(categoria as CategoriaTicket)) {
      return res.status(400).json({ error: 'Categoría de incidencia inválida.' });
    }
    if (!VALID_PRIORIDADES.has(prioridad as PrioridadTicket)) {
      return res.status(400).json({ error: 'Prioridad inválida.' });
    }
    if (descripcion.length < 5 || descripcion.length > 2000) {
      return res.status(400).json({
        error: 'Describe el problema con al menos 5 caracteres.',
      });
    }

    try {
      const created = await createTicket({
        salaId,
        nombreProfesor,
        emailProfesor,
        carrera,
        categoria: categoria as CategoriaTicket,
        prioridad: prioridad as PrioridadTicket,
        descripcion,
      });
      return res.status(201).json(created);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'No se pudo crear el ticket.';
      const status =
        message === 'La sala seleccionada no existe o no está activa.' ? 400 : 500;
      return res.status(status).json({ error: message });
    }
  });

  app.patch('/api/tickets/:id/take', requireAuth, async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'ID de ticket inválido.' });
    }

    const tecnicoNombre =
      req.user?.nombre || req.user?.email || 'Técnico TI';

    try {
      const outcome = await takeTicket(id, tecnicoNombre);
      if (outcome.status === 'NOT_FOUND') {
        return res.status(404).json({ error: 'Ticket no encontrado.' });
      }
      if (outcome.status === 'ALREADY_CLOSED') {
        return res
          .status(409)
          .json({ error: 'El ticket ya se encuentra cerrado.' });
      }
      if (outcome.status === 'ALREADY_TAKEN') {
        return res
          .status(409)
          .json({ error: 'El ticket ya está siendo atendido.' });
      }
      return res.json(outcome.ticket);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Error al tomar el ticket.';
      return res.status(500).json({ error: message });
    }
  });

  app.patch('/api/tickets/:id/close', requireAuth, async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'ID de ticket inválido.' });
    }

    const tecnicoNombre =
      req.user?.nombre || req.user?.email || 'Técnico TI';

    try {
      const outcome = await closeTicket(id, tecnicoNombre);
      if (outcome.status === 'NOT_FOUND') {
        return res.status(404).json({ error: 'Ticket no encontrado.' });
      }
      if (outcome.status === 'ALREADY_CLOSED') {
        return res
          .status(409)
          .json({ error: 'El ticket ya fue cerrado anteriormente.' });
      }
      return res.json(outcome.ticket);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Error al cerrar el ticket.';
      return res.status(500).json({ error: message });
    }
  });

  app.post('/api/tickets/:id/mensajes', requireAuth, async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'ID de ticket inválido.' });
    }

    const texto = typeof req.body?.texto === 'string' ? req.body.texto.trim() : '';
    if (texto.length < 1 || texto.length > 1000) {
      return res.status(400).json({ error: 'El mensaje no puede estar vacío.' });
    }

    try {
      const msg = await addTicketMessage(id, 'TECNICO', texto);
      if (!msg) {
        return res.status(404).json({ error: 'Ticket no encontrado.' });
      }
      return res.status(201).json(msg);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Error al enviar el mensaje.';
      return res.status(500).json({ error: message });
    }
  });

  return app;
}
