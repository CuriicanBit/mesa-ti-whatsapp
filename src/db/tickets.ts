import { and, asc, desc, eq, inArray, like, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  mensajes,
  profesores,
  salas,
  tickets,
  type CategoriaTicket,
  type EstadoTicket,
  type PrioridadTicket,
  type RemitenteMensaje,
} from './schema.ts';

export interface TicketFilters {
  estado?: string;
  salaId?: number;
  carrera?: string;
}

export interface CreateTicketInput {
  salaId: number;
  nombreProfesor: string;
  emailProfesor: string;
  carrera: string;
  categoria: CategoriaTicket;
  prioridad?: PrioridadTicket;
  descripcion: string;
}

export async function getActiveSalas() {
  try {
    return await db
      .select()
      .from(salas)
      .where(eq(salas.activa, true))
      .orderBy(asc(salas.codigo));
  } catch (error) {
    console.error('Failed to query active salas:', error);
    throw new Error('No se pudieron cargar las salas académicas.', { cause: error });
  }
}

export async function getTickets(filters: TicketFilters = {}) {
  try {
    const conditions = [];

    if (filters.estado === 'ACTIVOS') {
      conditions.push(inArray(tickets.estado, ['ABIERTO', 'EN_PROCESO']));
    } else if (
      filters.estado === 'ABIERTO' ||
      filters.estado === 'EN_PROCESO' ||
      filters.estado === 'CERRADO'
    ) {
      conditions.push(eq(tickets.estado, filters.estado as EstadoTicket));
    }

    if (filters.salaId && Number.isInteger(filters.salaId) && filters.salaId > 0) {
      conditions.push(eq(tickets.salaId, filters.salaId));
    }

    if (filters.carrera && filters.carrera !== 'TODAS') {
      conditions.push(eq(tickets.carrera, filters.carrera));
    }

    const rows = await db
      .select({
        id: tickets.id,
        folio: tickets.folio,
        salaId: tickets.salaId,
        profesorId: tickets.profesorId,
        carrera: tickets.carrera,
        descripcion: tickets.descripcion,
        categoria: tickets.categoria,
        estado: tickets.estado,
        prioridad: tickets.prioridad,
        createdAt: tickets.createdAt,
        takenAt: tickets.takenAt,
        closedAt: tickets.closedAt,
        tecnicoAsignado: tickets.tecnicoAsignado,
        salaCodigo: salas.codigo,
        salaEdificio: salas.edificio,
        salaPiso: salas.piso,
        profesorNombre: profesores.nombre,
        profesorEmail: profesores.email,
      })
      .from(tickets)
      .innerJoin(salas, eq(tickets.salaId, salas.id))
      .innerJoin(profesores, eq(tickets.profesorId, profesores.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(tickets.createdAt));

    const summaryRows = await db
      .select({
        estado: tickets.estado,
        closedAt: tickets.closedAt,
      })
      .from(tickets);

    const activeSalasCountRows = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(salas)
      .where(eq(salas.activa, true));

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    let abiertos = 0;
    let enProceso = 0;
    let cerradosHoy = 0;

    for (const item of summaryRows) {
      if (item.estado === 'ABIERTO') abiertos += 1;
      if (item.estado === 'EN_PROCESO') enProceso += 1;
      if (
        item.estado === 'CERRADO' &&
        item.closedAt &&
        new Date(item.closedAt) >= startOfToday
      ) {
        cerradosHoy += 1;
      }
    }

    const distinctCarreras = await db
      .selectDistinct({ carrera: tickets.carrera })
      .from(tickets)
      .orderBy(asc(tickets.carrera));

    return {
      tickets: rows,
      stats: {
        abiertos,
        enProceso,
        cerradosHoy,
        salasActivas: activeSalasCountRows[0]?.count ?? 0,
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
    const ticketRows = await db
      .select({
        id: tickets.id,
        folio: tickets.folio,
        salaId: tickets.salaId,
        profesorId: tickets.profesorId,
        carrera: tickets.carrera,
        descripcion: tickets.descripcion,
        categoria: tickets.categoria,
        estado: tickets.estado,
        prioridad: tickets.prioridad,
        createdAt: tickets.createdAt,
        takenAt: tickets.takenAt,
        closedAt: tickets.closedAt,
        tecnicoAsignado: tickets.tecnicoAsignado,
        salaCodigo: salas.codigo,
        salaEdificio: salas.edificio,
        salaPiso: salas.piso,
        salaTieneProyector: salas.tieneProyector,
        salaTienePC: salas.tienePC,
        profesorNombre: profesores.nombre,
        profesorEmail: profesores.email,
      })
      .from(tickets)
      .innerJoin(salas, eq(tickets.salaId, salas.id))
      .innerJoin(profesores, eq(tickets.profesorId, profesores.id))
      .where(eq(tickets.id, id))
      .limit(1);

    if (ticketRows.length === 0) {
      return null;
    }

    const ticketMensajes = await db
      .select()
      .from(mensajes)
      .where(eq(mensajes.ticketId, id))
      .orderBy(asc(mensajes.createdAt));

    return {
      ...ticketRows[0],
      mensajes: ticketMensajes,
    };
  } catch (error) {
    console.error('Failed to query ticket detail:', error);
    throw new Error('No se pudo cargar el detalle del ticket.', { cause: error });
  }
}

export async function createTicket(input: CreateTicketInput) {
  try {
    return await db.transaction(async (tx) => {
      const existingSala = await tx
        .select()
        .from(salas)
        .where(and(eq(salas.id, input.salaId), eq(salas.activa, true)))
        .limit(1);

      if (existingSala.length === 0) {
        throw new Error('La sala seleccionada no existe o no está activa.');
      }

      const normalizedEmail = input.emailProfesor.trim().toLowerCase();
      const trimmedNombre = input.nombreProfesor.trim();
      const trimmedCarrera = input.carrera.trim();

      const existingProfesor = await tx
        .select()
        .from(profesores)
        .where(eq(profesores.email, normalizedEmail))
        .limit(1);

      let profesorId: number;
      if (existingProfesor.length > 0) {
        profesorId = existingProfesor[0].id;
        await tx
          .update(profesores)
          .set({
            nombre: trimmedNombre,
            carrera: trimmedCarrera,
          })
          .where(eq(profesores.id, profesorId));
      } else {
        const insertedProfesor = await tx
          .insert(profesores)
          .values({
            nombre: trimmedNombre,
            email: normalizedEmail,
            carrera: trimmedCarrera,
          })
          .returning();
        profesorId = insertedProfesor[0].id;
      }

      const year = new Date().getFullYear();
      const folioPrefix = `TI-${year}-`;

      const latestTicket = await tx
        .select({ folio: tickets.folio })
        .from(tickets)
        .where(like(tickets.folio, `${folioPrefix}%`))
        .orderBy(desc(tickets.folio))
        .limit(1);

      let nextNumber = 1;
      if (latestTicket.length > 0) {
        const parts = latestTicket[0].folio.split('-');
        const lastSeq = Number.parseInt(parts[2] ?? '0', 10);
        if (!Number.isNaN(lastSeq)) {
          nextNumber = lastSeq + 1;
        }
      }

      const folio = `${folioPrefix}${String(nextNumber).padStart(4, '0')}`;

      const insertedTickets = await tx
        .insert(tickets)
        .values({
          folio,
          salaId: input.salaId,
          profesorId,
          carrera: trimmedCarrera,
          descripcion: input.descripcion.trim(),
          categoria: input.categoria,
          estado: 'ABIERTO',
          prioridad: input.prioridad ?? 'MEDIA',
        })
        .returning();

      const created = insertedTickets[0];

      await tx.insert(mensajes).values({
        ticketId: created.id,
        remitente: 'PROFESOR',
        texto: input.descripcion.trim(),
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

export async function takeTicket(ticketId: number, tecnicoNombre: string) {
  try {
    return await db.transaction(async (tx) => {
      const existing = await tx
        .select()
        .from(tickets)
        .where(eq(tickets.id, ticketId))
        .limit(1);

      if (existing.length === 0) {
        return { status: 'NOT_FOUND' as const };
      }

      if (existing[0].estado === 'CERRADO') {
        return { status: 'ALREADY_CLOSED' as const };
      }

      if (existing[0].estado === 'EN_PROCESO') {
        return { status: 'ALREADY_TAKEN' as const, ticket: existing[0] };
      }

      const updated = await tx
        .update(tickets)
        .set({
          estado: 'EN_PROCESO',
          takenAt: new Date(),
          tecnicoAsignado: tecnicoNombre,
        })
        .where(eq(tickets.id, ticketId))
        .returning();

      await tx.insert(mensajes).values({
        ticketId,
        remitente: 'SISTEMA',
        texto: `Ticket tomado por ${tecnicoNombre}.`,
      });

      return { status: 'OK' as const, ticket: updated[0] };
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
    return await db.transaction(async (tx) => {
      const existing = await tx
        .select()
        .from(tickets)
        .where(eq(tickets.id, ticketId))
        .limit(1);

      if (existing.length === 0) {
        return { status: 'NOT_FOUND' as const };
      }

      if (existing[0].estado === 'CERRADO') {
        return { status: 'ALREADY_CLOSED' as const, ticket: existing[0] };
      }

      const updated = await tx
        .update(tickets)
        .set({
          estado: 'CERRADO',
          closedAt: new Date(),
          tecnicoAsignado: existing[0].tecnicoAsignado ?? tecnicoNombre,
        })
        .where(eq(tickets.id, ticketId))
        .returning();

      await tx.insert(mensajes).values({
        ticketId,
        remitente: 'SISTEMA',
        texto: `Ticket cerrado por ${tecnicoNombre}.`,
      });

      return { status: 'OK' as const, ticket: updated[0] };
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
    const existing = await db
      .select({ id: tickets.id })
      .from(tickets)
      .where(eq(tickets.id, ticketId))
      .limit(1);

    if (existing.length === 0) {
      return null;
    }

    const inserted = await db
      .insert(mensajes)
      .values({
        ticketId,
        remitente,
        texto: texto.trim(),
      })
      .returning();

    return inserted[0];
  } catch (error) {
    console.error('Failed to add ticket message:', error);
    throw new Error('No se pudo guardar el mensaje en el historial.', {
      cause: error,
    });
  }
}
