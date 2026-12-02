import type {
  CategoriaTicket,
  EstadoTicket,
  Prisma,
  PrioridadTicket,
  RemitenteMensaje,
} from '@prisma/client';
import { prisma } from '../lib/prisma.ts';

export type { CategoriaTicket, EstadoTicket, PrioridadTicket, RemitenteMensaje };

export interface TicketFilters {
  estado?: string;
  salaId?: number;
  carrera?: string;
}

export interface CreateTicketInput {
  salaId: number;
  nombreProfesor: string;
  emailProfesor: string;
  telefonoProfesor?: string;
  carrera: string;
  categoria: CategoriaTicket;
  prioridad?: PrioridadTicket;
  descripcion: string;
}

export interface CreateSalaInput {
  codigo: string;
  edificio: string;
  piso: number;
  tieneProyector: boolean;
  tienePC: boolean;
  activa: boolean;
}

export async function getActiveSalas() {
  try {
    return await prisma.sala.findMany({
      where: { activa: true },
      orderBy: { codigo: 'asc' },
    });
  } catch (error) {
    console.error('Failed to query active salas:', error);
    throw new Error('No se pudieron cargar las salas académicas.', { cause: error });
  }
}

export async function getAllSalas() {
  try {
    return await prisma.sala.findMany({
      orderBy: { codigo: 'asc' },
    });
  } catch (error) {
    console.error('Failed to query all salas:', error);
    throw new Error('No se pudieron cargar las salas registradas.', {
      cause: error,
    });
  }
}

export async function createSala(input: CreateSalaInput) {
  try {
    const normalizedCodigo = input.codigo.trim().toUpperCase();
    return await prisma.sala.create({
      data: {
        codigo: normalizedCodigo,
        edificio: input.edificio.trim(),
        piso: input.piso,
        tieneProyector: input.tieneProyector,
        tienePC: input.tienePC,
        activa: input.activa,
      },
    });
  } catch (error: unknown) {
    console.error('Failed to create sala:', error);
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      (error as { code?: string }).code === 'P2002'
    ) {
      throw new Error('Ya existe una sala registrada con ese código.');
    }
    throw new Error('No se pudo registrar la nueva sala.', { cause: error });
  }
}

export async function toggleSalaActiva(id: number, activa: boolean) {
  try {
    const existing = await prisma.sala.findUnique({ where: { id } });
    if (!existing) {
      return null;
    }
    return await prisma.sala.update({
      where: { id },
      data: { activa },
    });
  } catch (error) {
    console.error('Failed to toggle sala status:', error);
    throw new Error('No se pudo actualizar el estado de la sala.', {
      cause: error,
    });
  }
}

export async function getTickets(filters: TicketFilters = {}) {
  try {
    const where: Prisma.TicketWhereInput = {};

    if (filters.estado === 'ACTIVOS') {
      where.estado = { in: ['ABIERTO', 'EN_PROCESO'] };
    } else if (
      filters.estado === 'ABIERTO' ||
      filters.estado === 'EN_PROCESO' ||
      filters.estado === 'CERRADO'
    ) {
      where.estado = filters.estado as EstadoTicket;
    }

    if (filters.salaId && Number.isInteger(filters.salaId) && filters.salaId > 0) {
      where.salaId = filters.salaId;
    }

    if (filters.carrera && filters.carrera !== 'TODAS') {
      where.carrera = filters.carrera;
    }

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [rows, abiertos, enProceso, cerradosHoy, salasActivas, distinctCarreras] =
      await Promise.all([
        prisma.ticket.findMany({
          where,
          include: {
            sala: true,
            profesor: true,
          },
          orderBy: { createdAt: 'desc' },
        }),
        prisma.ticket.count({ where: { estado: 'ABIERTO' } }),
        prisma.ticket.count({ where: { estado: 'EN_PROCESO' } }),
        prisma.ticket.count({
          where: {
            estado: 'CERRADO',
            closedAt: { gte: startOfToday },
          },
        }),
        prisma.sala.count({ where: { activa: true } }),
        prisma.ticket.findMany({
          distinct: ['carrera'],
          select: { carrera: true },
          orderBy: { carrera: 'asc' },
        }),
      ]);

    return {
      tickets: rows.map((t) => ({
        id: t.id,
        folio: t.folio,
        salaId: t.salaId,
        profesorId: t.profesorId,
        carrera: t.carrera,
        descripcion: t.descripcion,
        categoria: t.categoria,
        estado: t.estado,
        prioridad: t.prioridad,
        createdAt: t.createdAt,
        takenAt: t.takenAt,
        closedAt: t.closedAt,
        tecnicoAsignado: t.tecnicoAsignado,
        salaCodigo: t.sala.codigo,
        salaEdificio: t.sala.edificio,
        salaPiso: t.sala.piso,
        profesorNombre: t.profesor.nombre,
        profesorEmail: t.profesor.email ?? t.profesor.telefono ?? '',
      })),
      stats: {
        abiertos,
        enProceso,
        cerradosHoy,
        salasActivas,
      },
      carreras: distinctCarreras.map((c) => c.carrera),
    };
  } catch (error) {
    console.error('Failed to query tickets:', error);
    throw new Error('No se pudieron consultar los tickets de servicio.', {
      cause: error,
    });
  }
}

export async function getTicketById(id: number) {
  try {
    const ticket = await prisma.ticket.findUnique({
      where: { id },
      include: {
        sala: true,
        profesor: true,
        mensajes: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!ticket) {
      return null;
    }

    return {
      id: ticket.id,
      folio: ticket.folio,
      salaId: ticket.salaId,
      profesorId: ticket.profesorId,
      carrera: ticket.carrera,
      descripcion: ticket.descripcion,
      categoria: ticket.categoria,
      estado: ticket.estado,
      prioridad: ticket.prioridad,
      createdAt: ticket.createdAt,
      takenAt: ticket.takenAt,
      closedAt: ticket.closedAt,
      tecnicoAsignado: ticket.tecnicoAsignado,
      salaCodigo: ticket.sala.codigo,
      salaEdificio: ticket.sala.edificio,
      salaPiso: ticket.sala.piso,
      salaTieneProyector: ticket.sala.tieneProyector,
      salaTienePC: ticket.sala.tienePC,
      profesorNombre: ticket.profesor.nombre,
      profesorEmail: ticket.profesor.email ?? ticket.profesor.telefono ?? '',
      mensajes: ticket.mensajes,
    };
  } catch (error) {
    console.error('Failed to query ticket detail:', error);
    throw new Error('No se pudo cargar el detalle del ticket.', { cause: error });
  }
}

export async function createTicket(input: CreateTicketInput) {
  try {
    return await prisma.$transaction(async (tx) => {
      const existingSala = await tx.sala.findFirst({
        where: { id: input.salaId, activa: true },
      });

      if (!existingSala) {
        throw new Error('La sala seleccionada no existe o no está activa.');
      }

      const normalizedEmail = input.emailProfesor.trim().toLowerCase();
      const normalizedPhone = input.telefonoProfesor
        ? input.telefonoProfesor.replace(/[^\d]/g, '')
        : '';
      const trimmedNombre = input.nombreProfesor.trim();
      const trimmedCarrera = input.carrera.trim();

      const existingByEmail = await tx.profesor.findUnique({
        where: { email: normalizedEmail },
      });
      const existingByPhone =
        !existingByEmail && normalizedPhone.length >= 8
          ? await tx.profesor.findUnique({
              where: { telefono: normalizedPhone },
            })
          : null;

      let profesor;
      if (existingByEmail) {
        profesor = await tx.profesor.update({
          where: { id: existingByEmail.id },
          data: {
            nombre: trimmedNombre,
            carrera: trimmedCarrera,
            ...(normalizedPhone.length >= 8 && !existingByEmail.telefono
              ? { telefono: normalizedPhone }
              : {}),
          },
        });
      } else if (existingByPhone) {
        profesor = await tx.profesor.update({
          where: { id: existingByPhone.id },
          data: {
            nombre: trimmedNombre,
            email: normalizedEmail,
            carrera: trimmedCarrera,
          },
        });
      } else {
        profesor = await tx.profesor.create({
          data: {
            nombre: trimmedNombre,
            email: normalizedEmail,
            telefono: normalizedPhone.length >= 8 ? normalizedPhone : null,
            carrera: trimmedCarrera,
          },
        });
      }

      const year = new Date().getFullYear();
      const folioPrefix = `TI-${year}-`;

      const latestTicket = await tx.ticket.findFirst({
        where: {
          folio: { startsWith: folioPrefix },
        },
        orderBy: { folio: 'desc' },
        select: { folio: true },
      });

      let nextNumber = 1;
      if (latestTicket) {
        const parts = latestTicket.folio.split('-');
        const lastSeq = Number.parseInt(parts[2] ?? '0', 10);
        if (!Number.isNaN(lastSeq)) {
          nextNumber = lastSeq + 1;
        }
      }

      const folio = `${folioPrefix}${String(nextNumber).padStart(4, '0')}`;

      const created = await tx.ticket.create({
        data: {
          folio,
          salaId: input.salaId,
          profesorId: profesor.id,
          carrera: trimmedCarrera,
          descripcion: input.descripcion.trim(),
          categoria: input.categoria,
          estado: 'ABIERTO',
          prioridad: input.prioridad ?? 'MEDIA',
          mensajes: {
            create: {
              remitente: 'PROFESOR',
              texto: input.descripcion.trim(),
            },
          },
        },
      });

      return created;
    });
  } catch (error) {
    console.error('Failed to create ticket:', error);
    if (
      error instanceof Error &&
      error.message === 'La sala seleccionada no existe o no está activa.'
    ) {
      throw error;
    }
    throw new Error('No se pudo registrar el ticket en la base de datos.', {
      cause: error,
    });
  }
}

export interface CreateWhatsAppTicketInput {
  telefono: string;
  nombreProfesor: string;
  salaCodigo: string;
  texto: string;
  whatsappMessageId?: string;
}

function inferCategoriaFromText(texto: string): CategoriaTicket {
  const lower = texto.toLowerCase();
  if (/proyector|hdmi|vga|pantalla|tel[oó]n|imagen/.test(lower)) {
    return 'PROYECTOR';
  }
  if (/internet|wifi|wi-fi|red|cable|conexi[oó]n/.test(lower)) {
    return 'INTERNET';
  }
  if (/audio|sonido|micr[oó]fono|parlante|altavoz|volumen/.test(lower)) {
    return 'AUDIO';
  }
  if (/pc|computador|ordenador|windows|mouse|teclado|monitor/.test(lower)) {
    return 'PC';
  }
  return 'OTRO';
}

export async function createTicketFromWhatsApp(
  input: CreateWhatsAppTicketInput
) {
  try {
    return await prisma.$transaction(async (tx) => {
      if (input.whatsappMessageId) {
        const alreadyProcessed = await tx.mensaje.findFirst({
          where: { whatsappMessageId: input.whatsappMessageId },
          select: { id: true },
        });
        if (alreadyProcessed) {
          return { status: 'DUPLICATE' as const };
        }
      }

      const sala = await tx.sala.findFirst({
        where: {
          codigo: { equals: input.salaCodigo.trim(), mode: 'insensitive' },
          activa: true,
        },
      });

      if (!sala) {
        return { status: 'SALA_NOT_FOUND' as const };
      }

      const cleanPhone = input.telefono.replace(/[^\d]/g, '');
      const cleanName = input.nombreProfesor.trim() || 'Profesor WhatsApp';

      const existingProf = await tx.profesor.findUnique({
        where: { telefono: cleanPhone },
      });

      const profesor = existingProf
        ? await tx.profesor.update({
            where: { id: existingProf.id },
            data: { nombre: cleanName },
          })
        : await tx.profesor.create({
            data: {
              nombre: cleanName,
              telefono: cleanPhone,
              carrera: 'Por confirmar',
            },
          });

      const year = new Date().getFullYear();
      const folioPrefix = `TI-${year}-`;

      const latestTicket = await tx.ticket.findFirst({
        where: {
          folio: { startsWith: folioPrefix },
        },
        orderBy: { folio: 'desc' },
        select: { folio: true },
      });

      let nextNumber = 1;
      if (latestTicket) {
        const parts = latestTicket.folio.split('-');
        const lastSeq = Number.parseInt(parts[2] ?? '0', 10);
        if (!Number.isNaN(lastSeq)) {
          nextNumber = lastSeq + 1;
        }
      }

      const folio = `${folioPrefix}${String(nextNumber).padStart(4, '0')}`;
      const categoria = inferCategoriaFromText(input.texto);

      const ticket = await tx.ticket.create({
        data: {
          folio,
          salaId: sala.id,
          profesorId: profesor.id,
          carrera: profesor.carrera,
          descripcion: input.texto.trim(),
          categoria,
          estado: 'ABIERTO',
          prioridad: 'MEDIA',
          mensajes: {
            create: {
              remitente: 'PROFESOR',
              texto: input.texto.trim(),
              whatsappMessageId: input.whatsappMessageId ?? null,
            },
          },
        },
      });

      return {
        status: 'CREATED' as const,
        ticket,
        sala,
        profesor,
      };
    });
  } catch (error) {
    console.error('Failed to create ticket from WhatsApp:', error);
    throw new Error('No se pudo procesar el ticket desde WhatsApp.', {
      cause: error,
    });
  }
}

export async function takeTicket(ticketId: number, tecnicoNombre: string) {
  try {
    return await prisma.$transaction(async (tx) => {
      const existing = await tx.ticket.findUnique({
        where: { id: ticketId },
      });

      if (!existing) {
        return { status: 'NOT_FOUND' as const };
      }
      if (existing.estado === 'CERRADO') {
        return { status: 'ALREADY_CLOSED' as const };
      }
      if (existing.estado === 'EN_PROCESO') {
        return { status: 'ALREADY_TAKEN' as const, ticket: existing };
      }

      const updated = await tx.ticket.update({
        where: { id: ticketId },
        data: {
          estado: 'EN_PROCESO',
          takenAt: new Date(),
          tecnicoAsignado: tecnicoNombre,
          mensajes: {
            create: {
              remitente: 'SISTEMA',
              texto: `Ticket tomado por ${tecnicoNombre}.`,
            },
          },
        },
        include: {
          sala: true,
          profesor: true,
        },
      });

      return { status: 'OK' as const, ticket: updated };
    });
  } catch (error) {
    console.error('Failed to take ticket:', error);
    throw new Error('No se pudo actualizar el estado del ticket.', {
      cause: error,
    });
  }
}

export async function closeTicket(ticketId: number, tecnicoNombre: string) {
  try {
    return await prisma.$transaction(async (tx) => {
      const existing = await tx.ticket.findUnique({
        where: { id: ticketId },
      });

      if (!existing) {
        return { status: 'NOT_FOUND' as const };
      }
      if (existing.estado === 'CERRADO') {
        return { status: 'ALREADY_CLOSED' as const, ticket: existing };
      }

      const updated = await tx.ticket.update({
        where: { id: ticketId },
        data: {
          estado: 'CERRADO',
          closedAt: new Date(),
          tecnicoAsignado: existing.tecnicoAsignado ?? tecnicoNombre,
          mensajes: {
            create: {
              remitente: 'SISTEMA',
              texto: `Ticket cerrado por ${tecnicoNombre}.`,
            },
          },
        },
        include: {
          sala: true,
          profesor: true,
        },
      });

      return { status: 'OK' as const, ticket: updated };
    });
  } catch (error) {
    console.error('Failed to close ticket:', error);
    throw new Error('No se pudo cerrar el ticket.', { cause: error });
  }
}

export async function addTicketMessage(
  ticketId: number,
  remitente: RemitenteMensaje,
  texto: string
) {
  try {
    const existing = await prisma.ticket.findUnique({
      where: { id: ticketId },
      select: { id: true },
    });

    if (!existing) {
      return null;
    }

    return await prisma.mensaje.create({
      data: {
        ticketId,
        remitente,
        texto: texto.trim(),
      },
    });
  } catch (error) {
    console.error('Failed to add ticket message:', error);
    throw new Error('No se pudo guardar el mensaje en el historial.', {
      cause: error,
    });
  }
}
