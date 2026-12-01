import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import { CATEGORIA_LABELS, ESTADO_LABELS, cn } from '../lib/utils';
import { Button } from '../components/ui/button';

type StatsRange = 'hoy' | '7d' | '30d' | 'semestre';

interface EstadisticasResponse {
  range: StatsRange;
  totalEnRango: number;
  kpis: {
    avgResponseMinutes: number | null;
    avgResolutionMinutes: number | null;
    totalEsteMes: number;
    abiertosActualmente: number;
  };
  porCategoria: Array<{ categoria: string; total: number }>;
  porEstado: Array<{ estado: string; total: number }>;
  porDia: Array<{ fecha: string; etiqueta: string; total: number }>;
  rankings: {
    topSalas: Array<{
      id: number;
      codigo: string;
      edificio: string;
      piso: number;
      total: number;
    }>;
    topCarreras: Array<{ carrera: string; total: number }>;
    topProfesores: Array<{
      id: number;
      nombre: string;
      email: string;
      carrera: string;
      total: number;
    }>;
    salasSinTickets30d: Array<{
      id: number;
      codigo: string;
      edificio: string;
      piso: number;
      activa: boolean;
    }>;
  };
}

const RANGE_OPTIONS: Array<{ value: StatsRange; label: string }> = [
  { value: 'hoy', label: 'Hoy' },
  { value: '7d', label: 'Últimos 7 días' },
  { value: '30d', label: '30 días' },
  { value: 'semestre', label: 'Este semestre' },
];

const CATEGORY_COLORS: Record<string, string> = {
  PROYECTOR: '#1D4ED8',
  INTERNET: '#0EA5E9',
  AUDIO: '#D97706',
  PC: '#0F172A',
  OTRO: '#64748B',
};

const ESTADO_COLORS: Record<string, string> = {
  ABIERTO: '#DC2626',
  EN_PROCESO: '#D97706',
  CERRADO: '#16A34A',
};

function formatDurationMinutes(minutes: number | null): string {
  if (minutes === null) return 'Sin datos suficientes';
  if (minutes < 1) return '< 1 min';
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rem = minutes % 60;
  if (hours < 24) {
    return rem > 0 ? `${hours} h ${rem} m` : `${hours} h`;
  }
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours > 0 ? `${days} d ${remHours} h` : `${days} d`;
}

function EmptyChartNotice() {
  return (
    <div className="h-72 flex items-center justify-center text-sm text-slate-500">
      Sin datos suficientes
    </div>
  );
}

export function StatsPage() {
  const { user, authFetch } = useAuth();

  const [range, setRange] = useState<StatsRange>('30d');
  const [data, setData] = useState<EstadisticasResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const hasAccess = user?.rol === 'ADMIN' || user?.rol === 'CENTRAL';

  const fetchStats = useCallback(async () => {
    if (!hasAccess) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await authFetch(`/api/estadisticas?range=${range}`);
      const rawText = await res.text();
      let payload: unknown = {};
      try {
        payload = rawText ? JSON.parse(rawText) : {};
      } catch {
        throw new Error('Respuesta inválida del servidor de estadísticas.');
      }

      if (!res.ok) {
        const msg =
          typeof payload === 'object' &&
          payload !== null &&
          'error' in payload &&
          typeof (payload as { error?: unknown }).error === 'string'
            ? (payload as { error: string }).error
            : 'No se pudieron cargar las estadísticas.';
        throw new Error(msg);
      }

      setData(payload as EstadisticasResponse);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Error al consultar las estadísticas.'
      );
    } finally {
      setLoading(false);
    }
  }, [authFetch, hasAccess, range]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  if (!hasAccess) {
    return (
      <div className="max-w-lg rounded-lg border border-slate-200 bg-white p-8">
        <div className="flex h-10 w-10 items-center justify-center rounded-md bg-amber-50 text-amber-700 mb-4">
          <ShieldAlert className="h-5 w-5" />
        </div>
        <h1 className="font-display text-xl font-bold tracking-tight text-slate-900">
          Acceso restringido
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Esta sección de estadísticas está habilitada únicamente para usuarios con rol{' '}
          <span className="font-semibold text-slate-900">ADMIN</span> o{' '}
          <span className="font-semibold text-slate-900">CENTRAL</span>.
        </p>
      </div>
    );
  }

  const categoriaData = (data?.porCategoria ?? [])
    .filter((item) => item.total > 0)
    .map((item) => ({
      ...item,
      label: CATEGORIA_LABELS[item.categoria] ?? item.categoria,
    }));

  const estadoData = (data?.porEstado ?? []).map((item) => ({
    ...item,
    label: ESTADO_LABELS[item.estado] ?? item.estado,
  }));
  const hasEstadoData = estadoData.some((d) => d.total > 0);

  const dailyData = data?.porDia ?? [];
  const hasDailyData = dailyData.some((d) => d.total > 0);

  return (
    <div className="space-y-6">
      {/* Header + Date Range Filters */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Estadísticas de Soporte TI
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Métricas en tiempo real de atención, categorías y salas registradas en Neon.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            className="flex flex-wrap items-center gap-1 rounded-md bg-slate-100 p-1"
            role="tablist"
            aria-label="Filtrar por rango de fechas"
          >
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                role="tab"
                aria-selected={range === opt.value}
                onClick={() => setRange(opt.value)}
                className={cn(
                  'px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                  range === opt.value
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={fetchStats}
            disabled={loading}
          >
            <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
            <span>Actualizar</span>
          </Button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <span>{error}</span>
          <Button type="button" variant="outline" size="sm" onClick={fetchStats}>
            Reintentar
          </Button>
        </div>
      )}

      {/* 1. Top 4 KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 rounded-lg border border-slate-200 bg-white">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">
            Tiempo promedio de respuesta
          </p>
          {loading ? (
            <div className="mt-2 h-7 w-28 rounded bg-slate-100 animate-pulse" />
          ) : (
            <p
              className={cn(
                'mt-1.5 font-mono font-semibold tabular-nums',
                data?.kpis.avgResponseMinutes === null
                  ? 'text-sm text-slate-500 font-sans font-medium pt-1'
                  : 'text-2xl text-slate-900'
              )}
            >
              {formatDurationMinutes(data?.kpis.avgResponseMinutes ?? null)}
            </p>
          )}
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">
            Tiempo promedio de resolución
          </p>
          {loading ? (
            <div className="mt-2 h-7 w-28 rounded bg-slate-100 animate-pulse" />
          ) : (
            <p
              className={cn(
                'mt-1.5 font-mono font-semibold tabular-nums',
                data?.kpis.avgResolutionMinutes === null
                  ? 'text-sm text-slate-500 font-sans font-medium pt-1'
                  : 'text-2xl text-slate-900'
              )}
            >
              {formatDurationMinutes(data?.kpis.avgResolutionMinutes ?? null)}
            </p>
          )}
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">
            Total de tickets este mes
          </p>
          {loading ? (
            <div className="mt-2 h-7 w-16 rounded bg-slate-100 animate-pulse" />
          ) : (
            <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
              {data?.kpis.totalEsteMes ?? 0}
            </p>
          )}
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">
            Tickets abiertos actualmente
          </p>
          {loading ? (
            <div className="mt-2 h-7 w-16 rounded bg-slate-100 animate-pulse" />
          ) : (
            <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-red-700">
              {data?.kpis.abiertosActualmente ?? 0}
            </p>
          )}
        </div>
      </div>

      {/* 2. Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pie Chart: Tickets por categoría */}
        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Tickets por categoría
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Distribución de fallas reportadas en el período seleccionado
            </p>
          </div>
          {loading ? (
            <div className="h-72 rounded bg-slate-50 animate-pulse" />
          ) : categoriaData.length === 0 ? (
            <EmptyChartNotice />
          ) : (
            <div className="h-72 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoriaData}
                    dataKey="total"
                    nameKey="label"
                    cx="50%"
                    cy="50%"
                    outerRadius={92}
                    innerRadius={48}
                    paddingAngle={2}
                  >
                    {categoriaData.map((entry) => (
                      <Cell
                        key={entry.categoria}
                        fill={CATEGORY_COLORS[entry.categoria] ?? '#64748B'}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: unknown) => [`${value} tickets`, 'Total']}
                  />
                  <Legend verticalAlign="bottom" height={32} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Bar Chart: Tickets por estado */}
        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Tickets por estado
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Volumen por etapa de atención dentro del período
            </p>
          </div>
          {loading ? (
            <div className="h-72 rounded bg-slate-50 animate-pulse" />
          ) : !hasEstadoData ? (
            <EmptyChartNotice />
          ) : (
            <div className="h-72 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={estadoData}
                  margin={{ top: 10, right: 16, left: -12, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 12, fill: '#475569' }}
                    axisLine={{ stroke: '#CBD5E1' }}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 12, fill: '#475569' }}
                    axisLine={{ stroke: '#CBD5E1' }}
                  />
                  <Tooltip
                    formatter={(value: unknown) => [`${value} tickets`, 'Cantidad']}
                  />
                  <Bar dataKey="total" radius={[4, 4, 0, 0]} maxBarSize={56}>
                    {estadoData.map((entry) => (
                      <Cell
                        key={entry.estado}
                        fill={ESTADO_COLORS[entry.estado] ?? '#1D4ED8'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      {/* Line Chart: Tickets por día */}
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="mb-4">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Tendencia diaria de tickets
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Incidencias registradas por día en el rango seleccionado
          </p>
        </div>
        {loading ? (
          <div className="h-72 rounded bg-slate-50 animate-pulse" />
        ) : !hasDailyData ? (
          <EmptyChartNotice />
        ) : (
          <div className="h-72 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={dailyData}
                margin={{ top: 10, right: 16, left: -12, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  dataKey="etiqueta"
                  tick={{ fontSize: 12, fill: '#475569' }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  minTickGap={16}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 12, fill: '#475569' }}
                  axisLine={{ stroke: '#CBD5E1' }}
                />
                <Tooltip
                  labelFormatter={(label) => `Fecha: ${label}`}
                  formatter={(value: unknown) => [`${value} tickets`, 'Reportados']}
                />
                <Line
                  type="monotone"
                  dataKey="total"
                  stroke="#1D4ED8"
                  strokeWidth={2.25}
                  dot={{ r: 3, fill: '#1D4ED8' }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* 3. Rankings Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top 10 Salas */}
        <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Top 10 salas con más tickets
            </h2>
          </div>
          {loading ? (
            <div className="p-5 space-y-2.5">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-8 rounded bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : (data?.rankings.topSalas.length ?? 0) === 0 ? (
            <p className="p-6 text-sm text-slate-500 text-center">
              Sin datos suficientes
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-4">Sala</th>
                    <th className="py-2.5 px-4">Edificio</th>
                    <th className="py-2.5 px-4 text-right">Tickets</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {data?.rankings.topSalas.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/80">
                      <td className="py-2.5 px-4 font-mono font-semibold tabular-nums text-slate-900">
                        {row.codigo}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600">
                        {row.edificio} · Piso {row.piso}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-semibold tabular-nums text-slate-900">
                        {row.total}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Top 5 Carreras */}
        <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Top 5 carreras que más reportan
            </h2>
          </div>
          {loading ? (
            <div className="p-5 space-y-2.5">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-8 rounded bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : (data?.rankings.topCarreras.length ?? 0) === 0 ? (
            <p className="p-6 text-sm text-slate-500 text-center">
              Sin datos suficientes
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-4">Carrera</th>
                    <th className="py-2.5 px-4 text-right">Tickets</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {data?.rankings.topCarreras.map((row) => (
                    <tr key={row.carrera} className="hover:bg-slate-50/80">
                      <td className="py-2.5 px-4 font-medium text-slate-900">
                        {row.carrera}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-semibold tabular-nums text-slate-900">
                        {row.total}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Top 5 Profesores */}
        <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Top 5 profesores que más reportan
            </h2>
          </div>
          {loading ? (
            <div className="p-5 space-y-2.5">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-8 rounded bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : (data?.rankings.topProfesores.length ?? 0) === 0 ? (
            <p className="p-6 text-sm text-slate-500 text-center">
              Sin datos suficientes
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-4">Profesor</th>
                    <th className="py-2.5 px-4">Carrera</th>
                    <th className="py-2.5 px-4 text-right">Tickets</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {data?.rankings.topProfesores.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/80">
                      <td className="py-2.5 px-4">
                        <div className="font-medium text-slate-900">
                          {row.nombre}
                        </div>
                        <div className="text-xs text-slate-500">{row.email}</div>
                      </td>
                      <td className="py-2.5 px-4 text-slate-600">
                        {row.carrera}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-semibold tabular-nums text-slate-900">
                        {row.total}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Salas con 0 tickets en últimos 30 días */}
        <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Salas con 0 tickets en los últimos 30 días
            </h2>
          </div>
          {loading ? (
            <div className="p-5 space-y-2.5">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-8 rounded bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : (data?.rankings.salasSinTickets30d.length ?? 0) === 0 ? (
            <p className="p-6 text-sm text-slate-500 text-center">
              Sin datos suficientes (todas las salas registraron tickets en los últimos 30 días)
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-4">Código</th>
                    <th className="py-2.5 px-4">Edificio</th>
                    <th className="py-2.5 px-4 text-right">Piso</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {data?.rankings.salasSinTickets30d.map((sala) => (
                    <tr key={sala.id} className="hover:bg-slate-50/80">
                      <td className="py-2.5 px-4 font-mono font-semibold tabular-nums text-slate-900">
                        {sala.codigo}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600">
                        {sala.edificio}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                        {sala.piso}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
