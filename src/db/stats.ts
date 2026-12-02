import { prisma } from '../lib/prisma.ts';

export type StatsRange = 'hoy' | '7d' | '30d' | 'semestre';

function getRangeStart(range: StatsRange, now: Date): Date {
  const start = new Date(now);
  if (range === 'hoy') {
    start.setHours(0, 0, 0, 0);
    return start;
  }
  if (range === '7d') {
    start.setDate(start.getDate() - 6);
    start.setHours(0, 0, 0, 0);
    return start;
  }
  if (range === 'semestre') {
    const month = start.getMonth();
    const semesterStartMonth = month >= 7 ? 7 : month >= 2 ? 2 : 0;
    return new Date(start.getFullYear(), semesterStartMonth, 1, 0, 0, 0, 0);
  }
  // Default: 30d
  start.setDate(start.getDate() - 29);
  start.setHours(0, 0, 0, 0);
  return start;
}

function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export async function getEstadisticas(range: StatsRange = '30d') {
  try {
    const now = new Date();
    const rangeStart = getRangeStart(range, now);

    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    const thirtyDaysAgo = new Date(now);
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 29);
    thirtyDaysAgo.setHours(0, 0, 0, 0);

    const [
      ticketsInRange,
      totalEsteMes,
      abiertosActualmente,
      allSalas,
      salasConTickets30d,
    ] = await Promise.all([
      prisma.ticket.findMany({
        where: {
          createdAt: { gte: rangeStart },
        },
        include: {
          sala: {
            select: {
              id: true,
              codigo: true,
              edificio: true,
              piso: true,
            },
          },
          profesor: {
            select: {
              id: true,
              nombre: true,
              email: true,
              telefono: true,
              carrera: true,
            },
          },
        },
        orderBy: { createdAt: 'asc' },
      }),
      prisma.ticket.count({
        where: {
          createdAt: { gte: startOfMonth },
        },
      }),
      prisma.ticket.count({
        where: {
          estado: 'ABIERTO',
        },
      }),
      prisma.sala.findMany({
        orderBy: { codigo: 'asc' },
      }),
      prisma.ticket.findMany({
        where: {
          createdAt: { gte: thirtyDaysAgo },
        },
        distinct: ['salaId'],
        select: { salaId: true },
      }),
    ]);

    // 1. Average response & resolution times in minutes (within selected range)
    let responseSumMs = 0;
    let responseCount = 0;
    let resolutionSumMs = 0;
    let resolutionCount = 0;

    const categoriaCounts: Record<string, number> = {
      PROYECTOR: 0,
      INTERNET: 0,
      AUDIO: 0,
      PC: 0,
      OTRO: 0,
    };

    const estadoCounts: Record<string, number> = {
      ABIERTO: 0,
      EN_PROCESO: 0,
      CERRADO: 0,
    };

    const dailyMap = new Map<string, number>();
    // Pre-fill daily buckets across range (for 'hoy' -> 1 day; '7d' -> 7 days; '30d' -> 30 days; 'semestre' -> days since start)
    const cursor = new Date(rangeStart);
    cursor.setHours(0, 0, 0, 0);
    const todayEnd = new Date(now);
    todayEnd.setHours(0, 0, 0, 0);
    while (cursor <= todayEnd) {
      dailyMap.set(formatDateKey(cursor), 0);
      cursor.setDate(cursor.getDate() + 1);
    }

    const salaAgg = new Map<
      number,
      { id: number; codigo: string; edificio: string; piso: number; total: number }
    >();
    const carreraAgg = new Map<string, number>();
    const profesorAgg = new Map<
      number,
      { id: number; nombre: string; email: string; carrera: string; total: number }
    >();

    for (const ticket of ticketsInRange) {
      if (ticket.takenAt) {
        const diff = ticket.takenAt.getTime() - ticket.createdAt.getTime();
        if (diff >= 0) {
          responseSumMs += diff;
          responseCount += 1;
        }
      }

      if (ticket.closedAt) {
        const diff = ticket.closedAt.getTime() - ticket.createdAt.getTime();
        if (diff >= 0) {
          resolutionSumMs += diff;
          resolutionCount += 1;
        }
      }

      categoriaCounts[ticket.categoria] =
        (categoriaCounts[ticket.categoria] ?? 0) + 1;
      estadoCounts[ticket.estado] = (estadoCounts[ticket.estado] ?? 0) + 1;

      const dayKey = formatDateKey(ticket.createdAt);
      dailyMap.set(dayKey, (dailyMap.get(dayKey) ?? 0) + 1);

      const prevSala = salaAgg.get(ticket.sala.id);
      if (prevSala) {
        prevSala.total += 1;
      } else {
        salaAgg.set(ticket.sala.id, {
          id: ticket.sala.id,
          codigo: ticket.sala.codigo,
          edificio: ticket.sala.edificio,
          piso: ticket.sala.piso,
          total: 1,
        });
      }

      carreraAgg.set(ticket.carrera, (carreraAgg.get(ticket.carrera) ?? 0) + 1);

      const prevProf = profesorAgg.get(ticket.profesor.id);
      if (prevProf) {
        prevProf.total += 1;
      } else {
        profesorAgg.set(ticket.profesor.id, {
          id: ticket.profesor.id,
          nombre: ticket.profesor.nombre,
          email:
            ticket.profesor.email ??
            ticket.profesor.telefono ??
            'Sin contacto',
          carrera: ticket.profesor.carrera,
          total: 1,
        });
      }
    }

    const avgResponseMinutes =
      responseCount > 0
        ? Math.round(responseSumMs / responseCount / 60000)
        : null;
    const avgResolutionMinutes =
      resolutionCount > 0
        ? Math.round(resolutionSumMs / resolutionCount / 60000)
        : null;

    const porCategoria = Object.entries(categoriaCounts).map(
      ([categoria, total]) => ({
        categoria,
        total,
      })
    );

    const porEstado = Object.entries(estadoCounts).map(([estado, total]) => ({
      estado,
      total,
    }));

    const porDia = Array.from(dailyMap.entries()).map(([fecha, total]) => ({
      fecha,
      etiqueta: `${fecha.slice(8, 10)}/${fecha.slice(5, 7)}`,
      total,
    }));

    const topSalas = Array.from(salaAgg.values())
      .sort((a, b) => b.total - a.total || a.codigo.localeCompare(b.codigo))
      .slice(0, 10);

    const topCarreras = Array.from(carreraAgg.entries())
      .map(([carrera, total]) => ({ carrera, total }))
      .sort((a, b) => b.total - a.total || a.carrera.localeCompare(b.carrera))
      .slice(0, 5);

    const topProfesores = Array.from(profesorAgg.values())
      .sort((a, b) => b.total - a.total || a.nombre.localeCompare(b.nombre))
      .slice(0, 5);

    const activeTicketSalaIds = new Set(salasConTickets30d.map((s) => s.salaId));
    const salasSinTickets30d = allSalas
      .filter((sala) => !activeTicketSalaIds.has(sala.id))
      .map((sala) => ({
        id: sala.id,
        codigo: sala.codigo,
        edificio: sala.edificio,
        piso: sala.piso,
        activa: sala.activa,
      }));

    return {
      range,
      totalEnRango: ticketsInRange.length,
      kpis: {
        avgResponseMinutes,
        avgResolutionMinutes,
        totalEsteMes,
        abiertosActualmente,
      },
      porCategoria,
      porEstado,
      porDia,
      rankings: {
        topSalas,
        topCarreras,
        topProfesores,
        salasSinTickets30d,
      },
    };
  } catch (error) {
    console.error('Failed to compute estadisticas:', error);
    throw new Error('No se pudieron calcular las estadísticas desde Neon.', {
      cause: error,
    });
  }
}
