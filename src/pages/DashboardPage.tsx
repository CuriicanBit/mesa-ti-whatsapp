import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Plus,
  RefreshCw,
  Search,
  Send,
  Wrench,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';
import {
  CATEGORIA_LABELS,
  ESTADO_LABELS,
  PRIORIDAD_LABELS,
  cn,
  formatElapsedTime,
} from '../lib/utils';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog';
import { Textarea } from '../components/ui/textarea';

interface Sala {
  id: number;
  codigo: string;
  edificio: string;
  piso: number;
  tieneProyector: boolean;
  tienePC: boolean;
  activa: boolean;
}

interface TicketRow {
  id: number;
  folio: string;
  salaId: number;
  profesorId: number;
  carrera: string;
  descripcion: string;
  categoria: 'PROYECTOR' | 'INTERNET' | 'AUDIO' | 'PC' | 'OTRO';
  estado: 'ABIERTO' | 'EN_PROCESO' | 'CERRADO';
  prioridad: 'BAJA' | 'MEDIA' | 'ALTA';
  createdAt: string;
  takenAt: string | null;
  closedAt: string | null;
  tecnicoAsignado: string | null;
  salaCodigo: string;
  salaEdificio: string;
  salaPiso: number;
  profesorNombre: string;
  profesorEmail: string;
}

interface TicketMensaje {
  id: number;
  ticketId: number;
  remitente: 'PROFESOR' | 'SISTEMA' | 'TECNICO';
  texto: string;
  whatsappMessageId: string | null;
  createdAt: string;
}

interface TicketDetail extends TicketRow {
  salaTieneProyector: boolean;
  salaTienePC: boolean;
  mensajes: TicketMensaje[];
}

interface TicketStats {
  abiertos: number;
  enProceso: number;
  cerradosHoy: number;
  salasActivas: number;
}

const ESTADO_TABS = [
  { value: 'ACTIVOS', label: 'Activos' },
  { value: 'ABIERTO', label: 'Abiertos' },
  { value: 'EN_PROCESO', label: 'En proceso' },
  { value: 'CERRADO', label: 'Cerrados' },
  { value: 'TODOS', label: 'Todos' },
] as const;

export function DashboardPage() {
  const { authFetch } = useAuth();

  const [tickets, setTickets] = useState<TicketRow[]>([]);
  const [salas, setSalas] = useState<Sala[]>([]);
  const [carreras, setCarreras] = useState<string[]>([]);
  const [stats, setStats] = useState<TicketStats>({
    abiertos: 0,
    enProceso: 0,
    cerradosHoy: 0,
    salasActivas: 0,
  });

  const [estadoFilter, setEstadoFilter] = useState<string>('ACTIVOS');
  const [salaFilter, setSalaFilter] = useState<string>('TODAS');
  const [carreraFilter, setCarreraFilter] = useState<string>('TODAS');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyTicketId, setBusyTicketId] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const [selectedTicket, setSelectedTicket] = useState<TicketDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [newMessage, setNewMessage] = useState('');
  const [sendingMessage, setSendingMessage] = useState(false);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30000);
    return () => window.clearInterval(interval);
  }, []);

  const fetchSalas = useCallback(async () => {
    try {
      const res = await authFetch('/api/salas');
      if (res.ok) {
        const data: Sala[] = await res.json();
        setSalas(data);
      }
    } catch {
      // Handled gracefully when ticket load reports errors
    }
  }, [authFetch]);

  const fetchTickets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set('estado', estadoFilter);
      if (salaFilter !== 'TODAS') {
        params.set('salaId', salaFilter);
      }
      if (carreraFilter !== 'TODAS') {
        params.set('carrera', carreraFilter);
      }

      const res = await authFetch(`/api/tickets?${params.toString()}`);
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload?.error || 'Error al consultar los tickets.');
      }

      setTickets(payload.tickets ?? []);
      setStats(
        payload.stats ?? {
          abiertos: 0,
          enProceso: 0,
          cerradosHoy: 0,
          salasActivas: 0,
        }
      );
      setCarreras(payload.carreras ?? []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudieron cargar los tickets.'
      );
    } finally {
      setLoading(false);
    }
  }, [authFetch, estadoFilter, salaFilter, carreraFilter]);

  useEffect(() => {
    fetchSalas();
  }, [fetchSalas]);

  useEffect(() => {
    fetchTickets();
  }, [fetchTickets]);

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return tickets;
    return tickets.filter(
      (t) =>
        t.folio.toLowerCase().includes(q) ||
        t.profesorNombre.toLowerCase().includes(q) ||
        t.salaCodigo.toLowerCase().includes(q) ||
        t.carrera.toLowerCase().includes(q) ||
        t.descripcion.toLowerCase().includes(q)
    );
  }, [tickets, searchQuery]);

  const openTicketDetail = async (ticketId: number) => {
    setDetailLoading(true);
    try {
      const res = await authFetch(`/api/tickets/${ticketId}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'No se pudo cargar el detalle.');
      }
      setSelectedTicket(data);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Error al abrir el ticket.'
      );
    } finally {
      setDetailLoading(false);
    }
  };

  const handleTakeTicket = async (ticket: TicketRow) => {
    setBusyTicketId(ticket.id);
    try {
      const res = await authFetch(`/api/tickets/${ticket.id}/take`, {
        method: 'PATCH',
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'No se pudo tomar el ticket.');
      }
      toast.success(`Ticket ${ticket.folio} tomado en atención.`);
      await fetchTickets();
      if (selectedTicket?.id === ticket.id) {
        await openTicketDetail(ticket.id);
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Error al tomar el ticket.'
      );
    } finally {
      setBusyTicketId(null);
    }
  };

  const handleCloseTicket = async (ticket: TicketRow) => {
    setBusyTicketId(ticket.id);
    try {
      const res = await authFetch(`/api/tickets/${ticket.id}/close`, {
        method: 'PATCH',
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'No se pudo cerrar el ticket.');
      }
      toast.success(`Ticket ${ticket.folio} marcado como cerrado.`);
      await fetchTickets();
      if (selectedTicket?.id === ticket.id) {
        await openTicketDetail(ticket.id);
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Error al cerrar el ticket.'
      );
    } finally {
      setBusyTicketId(null);
    }
  };

  const handleSendNote = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !newMessage.trim()) return;
    setSendingMessage(true);
    try {
      const res = await authFetch(`/api/tickets/${selectedTicket.id}/mensajes`, {
        method: 'POST',
        body: JSON.stringify({ texto: newMessage.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'No se pudo guardar el mensaje.');
      }
      setNewMessage('');
      toast.success('Nota técnica registrada.');
      await openTicketDetail(selectedTicket.id);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Error al guardar el mensaje.'
      );
    } finally {
      setSendingMessage(false);
    }
  };

  const renderEstado = (estado: TicketRow['estado']) => {
    if (estado === 'ABIERTO') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 whitespace-nowrap">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span>{ESTADO_LABELS[estado]}</span>
        </span>
      );
    }
    if (estado === 'EN_PROCESO') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 whitespace-nowrap">
          <Wrench className="h-3.5 w-3.5 shrink-0" />
          <span>{ESTADO_LABELS[estado]}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
        <span>{ESTADO_LABELS[estado]}</span>
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Control de Incidencias en Salas
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Cola operativa de soporte técnico para aulas, laboratorios y auditorios.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={fetchTickets}
          disabled={loading}
        >
          <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
          <span>Actualizar</span>
        </Button>
      </div>

      {/* 4-column Summary Metric Bar (Flat 1px Border, No Nested Cards) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 rounded-lg border border-slate-200 bg-white">
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Tickets abiertos</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-red-700">
            {stats.abiertos}
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">En atención</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-amber-700">
            {stats.enProceso}
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Cerrados hoy</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-emerald-700">
            {stats.cerradosHoy}
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Salas activas</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {stats.salasActivas}
          </p>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4">
        <div
          className="flex flex-wrap items-center gap-1 rounded-md bg-slate-100 p-1"
          role="tablist"
          aria-label="Filtrar por estado"
        >
          {ESTADO_TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={estadoFilter === tab.value}
              onClick={() => setEstadoFilter(tab.value)}
              className={cn(
                'px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                estadoFilter === tab.value
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 xl:w-auto xl:min-w-[600px]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar folio o profesor..."
              className="pl-9"
              aria-label="Buscar tickets"
            />
          </div>

          <Select value={salaFilter} onValueChange={setSalaFilter}>
            <SelectTrigger aria-label="Filtrar por sala">
              <SelectValue placeholder="Todas las salas" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="TODAS">Todas las salas</SelectItem>
              {salas.map((sala) => (
                <SelectItem key={sala.id} value={String(sala.id)}>
                  {sala.codigo} · {sala.edificio}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={carreraFilter} onValueChange={setCarreraFilter}>
            <SelectTrigger aria-label="Filtrar por carrera">
              <SelectValue placeholder="Todas las carreras" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="TODAS">Todas las carreras</SelectItem>
              {carreras.map((carrera) => (
                <SelectItem key={carrera} value={carrera}>
                  {carrera}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <span>{error}</span>
          <Button type="button" variant="outline" size="sm" onClick={fetchTickets}>
            Reintentar
          </Button>
        </div>
      )}

      {/* Tickets Table */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4 whitespace-nowrap">Folio</th>
                <th className="py-3 px-4 whitespace-nowrap">Sala</th>
                <th className="py-3 px-4 whitespace-nowrap">Profesor</th>
                <th className="py-3 px-4 whitespace-nowrap">Carrera</th>
                <th className="py-3 px-4 whitespace-nowrap">Categoría</th>
                <th className="py-3 px-4 whitespace-nowrap">Estado</th>
                <th className="py-3 px-4 whitespace-nowrap">Tiempo transcurrido</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {loading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={idx} className="h-14">
                    <td className="px-4 py-3">
                      <div className="h-4 w-24 rounded bg-slate-100 animate-pulse" />
                    </td>
                    <td className="px-4 py-3">
                      <div className="h-4 w-20 rounded bg-slate-100 animate-pulse" />
                    </td>
                    <td className="px-4 py-3">
                      <div className="h-4 w-32 rounded bg-slate-100 animate-pulse" />
                    </td>
                    <td className="px-4 py-3">
                      <div className="h-4 w-28 rounded bg-slate-100 animate-pulse" />
                    </td>
                    <td className="px-4 py-3">
                      <div className="h-4 w-20 rounded bg-slate-100 animate-pulse" />
                    </td>
                    <td className="px-4 py-3">
                      <div className="h-4 w-20 rounded bg-slate-100 animate-pulse" />
                    </td>
                    <td className="px-4 py-3">
                      <div className="h-4 w-16 rounded bg-slate-100 animate-pulse" />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="ml-auto h-8 w-28 rounded bg-slate-100 animate-pulse" />
                    </td>
                  </tr>
                ))
              ) : filteredTickets.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-14 px-6 text-center">
                    <p className="font-display text-base font-semibold text-slate-900">
                      No hay tickets para mostrar
                    </p>
                    <p className="text-sm text-slate-500 mt-1 mb-5">
                      No existen incidencias registradas que coincidan con los filtros actuales.
                    </p>
                    <Button asChild size="sm">
                      <Link to="/nuevo">
                        <Plus className="h-4 w-4" />
                        <span>Registrar primer reporte</span>
                      </Link>
                    </Button>
                  </td>
                </tr>
              ) : (
                filteredTickets.map((ticket) => {
                  const isBusy = busyTicketId === ticket.id;
                  return (
                    <tr
                      key={ticket.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-3 px-4 align-middle whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openTicketDetail(ticket.id)}
                          className="font-mono text-xs font-semibold tabular-nums text-blue-700 hover:underline cursor-pointer"
                        >
                          {ticket.folio}
                        </button>
                      </td>
                      <td className="py-3 px-4 align-middle whitespace-nowrap">
                        <div className="font-medium text-slate-900">
                          {ticket.salaCodigo}
                        </div>
                        <div className="text-xs text-slate-500">
                          {ticket.salaEdificio} · Piso {ticket.salaPiso}
                        </div>
                      </td>
                      <td className="py-3 px-4 align-middle">
                        <div className="font-medium text-slate-900 whitespace-nowrap">
                          {ticket.profesorNombre}
                        </div>
                        <div className="text-xs text-slate-500 truncate max-w-[200px]">
                          {ticket.profesorEmail}
                        </div>
                      </td>
                      <td className="py-3 px-4 align-middle text-slate-700 max-w-[200px] truncate">
                        {ticket.carrera}
                      </td>
                      <td className="py-3 px-4 align-middle text-slate-700 whitespace-nowrap">
                        {CATEGORIA_LABELS[ticket.categoria] ?? ticket.categoria}
                      </td>
                      <td className="py-3 px-4 align-middle whitespace-nowrap">
                        {renderEstado(ticket.estado)}
                        {ticket.tecnicoAsignado && ticket.estado !== 'ABIERTO' && (
                          <div className="text-xs text-slate-500 truncate max-w-[160px] mt-0.5">
                            {ticket.tecnicoAsignado}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 align-middle whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums text-slate-700">
                          <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span>
                            {formatElapsedTime(
                              ticket.createdAt,
                              ticket.closedAt,
                              nowMs
                            )}
                          </span>
                        </span>
                      </td>
                      <td className="py-3 px-4 align-middle text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-2">
                          {ticket.estado === 'ABIERTO' && (
                            <Button
                              type="button"
                              size="sm"
                              disabled={isBusy}
                              onClick={() => handleTakeTicket(ticket)}
                            >
                              Tomar Ticket
                            </Button>
                          )}
                          {ticket.estado !== 'CERRADO' ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isBusy}
                              onClick={() => handleCloseTicket(ticket)}
                            >
                              Cerrar Ticket
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => openTicketDetail(ticket.id)}
                            >
                              Ver historial
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Ticket Detail & Mensajes Dialog */}
      <Dialog
        open={Boolean(selectedTicket) || detailLoading}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedTicket(null);
            setNewMessage('');
          }
        }}
      >
        <DialogContent>
          {detailLoading && !selectedTicket ? (
            <div className="py-8 text-center text-sm text-slate-500">
              Cargando detalle del ticket...
            </div>
          ) : (
            selectedTicket && (
              <>
                <DialogHeader>
                  <div className="flex items-center gap-3 text-xs text-slate-500 mb-1">
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {selectedTicket.folio}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {selectedTicket.salaCodigo} ({selectedTicket.salaEdificio})
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Prioridad {PRIORIDAD_LABELS[selectedTicket.prioridad]}</span>
                  </div>
                  <DialogTitle>
                    {CATEGORIA_LABELS[selectedTicket.categoria]} —{' '}
                    {selectedTicket.profesorNombre}
                  </DialogTitle>
                  <DialogDescription>
                    {selectedTicket.carrera} · {selectedTicket.profesorEmail}
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-4">
                  <div className="rounded-md border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-800">
                    <p className="text-xs font-medium text-slate-500 mb-1">
                      Descripción del problema
                    </p>
                    <p className="leading-relaxed whitespace-pre-wrap">
                      {selectedTicket.descripcion}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-y border-slate-200 py-3 text-xs text-slate-600">
                    <div className="flex items-center gap-4">
                      <div>{renderEstado(selectedTicket.estado)}</div>
                      {selectedTicket.tecnicoAsignado && (
                        <span>Técnico: {selectedTicket.tecnicoAsignado}</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {selectedTicket.estado === 'ABIERTO' && (
                        <Button
                          type="button"
                          size="sm"
                          disabled={busyTicketId === selectedTicket.id}
                          onClick={() => handleTakeTicket(selectedTicket)}
                        >
                          Tomar Ticket
                        </Button>
                      )}
                      {selectedTicket.estado !== 'CERRADO' && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busyTicketId === selectedTicket.id}
                          onClick={() => handleCloseTicket(selectedTicket)}
                        >
                          Cerrar Ticket
                        </Button>
                      )}
                    </div>
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 mb-2.5">
                      Bitácora de mensajes
                    </h3>
                    <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                      {selectedTicket.mensajes.map((msg) => (
                        <div
                          key={msg.id}
                          className="rounded-md border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-1">
                            <span className="font-semibold text-slate-700">
                              {msg.remitente === 'PROFESOR'
                                ? 'Profesor'
                                : msg.remitente === 'TECNICO'
                                  ? 'Técnico TI'
                                  : 'Sistema'}
                            </span>
                            <span className="font-mono tabular-nums">
                              {new Date(msg.createdAt).toLocaleString('es-CL')}
                            </span>
                          </div>
                          <p className="text-slate-800 whitespace-pre-wrap">
                            {msg.texto}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {selectedTicket.estado !== 'CERRADO' && (
                    <form onSubmit={handleSendNote} className="space-y-2.5 pt-2">
                      <Textarea
                        value={newMessage}
                        onChange={(e) => setNewMessage(e.target.value)}
                        placeholder="Agregar nota técnica o avance de atención..."
                        className="min-h-[76px]"
                      />
                      <div className="flex justify-end">
                        <Button
                          type="submit"
                          size="sm"
                          disabled={sendingMessage || !newMessage.trim()}
                        >
                          <Send className="h-3.5 w-3.5" />
                          <span>
                            {sendingMessage ? 'Guardando...' : 'Agregar mensaje'}
                          </span>
                        </Button>
                      </div>
                    </form>
                  )}
                </div>
              </>
            )
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
