import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Lock } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';
import { CARRERAS_UNIVERSITARIAS } from '../lib/utils';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';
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

export function NewTicketPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const salaQueryParam = searchParams.get('sala')?.trim() ?? '';

  const [salas, setSalas] = useState<Sala[]>([]);
  const [salasLoading, setSalasLoading] = useState(true);
  const [salasError, setSalasError] = useState<string | null>(null);

  const [salaId, setSalaId] = useState<string>('');
  const [lockedSala, setLockedSala] = useState<Sala | null>(null);
  const [salaNotFoundWarning, setSalaNotFoundWarning] = useState<string | null>(
    null
  );

  const [nombreProfesor, setNombreProfesor] = useState<string>(
    user?.nombre ?? ''
  );
  const [emailProfesor, setEmailProfesor] = useState<string>(user?.email ?? '');
  const [telefonoProfesor, setTelefonoProfesor] = useState<string>('');
  const [carrera, setCarrera] = useState<string>('');
  const [categoria, setCategoria] = useState<string>('PROYECTOR');
  const [prioridad, setPrioridad] = useState<string>('MEDIA');
  const [descripcion, setDescripcion] = useState<string>('');

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedFolio, setSubmittedFolio] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const loadSalas = async () => {
      setSalasLoading(true);
      setSalasError(null);
      try {
        const res = await fetch('/api/salas');
        const rawText = await res.text();
        let parsed: unknown = [];
        try {
          parsed = rawText ? JSON.parse(rawText) : [];
        } catch {
          throw new Error('No se pudo leer la lista de salas del servidor.');
        }
        if (!res.ok) {
          const errMsg =
            typeof parsed === 'object' &&
            parsed !== null &&
            'error' in parsed &&
            typeof (parsed as { error?: unknown }).error === 'string'
              ? (parsed as { error: string }).error
              : 'Error al cargar las salas.';
          throw new Error(errMsg);
        }
        if (!Array.isArray(parsed)) {
          throw new Error('Formato de salas inválido.');
        }
        const data = parsed as Sala[];
        if (!active) return;

        setSalas(data);

        if (salaQueryParam) {
          const matched = data.find(
            (s) => s.codigo.toUpperCase() === salaQueryParam.toUpperCase()
          );
          if (matched) {
            setSalaId(String(matched.id));
            setLockedSala(matched);
            setSalaNotFoundWarning(null);
          } else {
            setLockedSala(null);
            setSalaNotFoundWarning(
              `No se encontró una sala activa con código "${salaQueryParam}". Selecciona una sala de la lista.`
            );
          }
        } else {
          setLockedSala(null);
          setSalaNotFoundWarning(null);
        }
      } catch (err) {
        if (active) {
          setSalasError(
            err instanceof Error
              ? err.message
              : 'No se pudieron cargar las salas desde la base de datos.'
          );
        }
      } finally {
        if (active) {
          setSalasLoading(false);
        }
      }
    };
    loadSalas();
    return () => {
      active = false;
    };
  }, [salaQueryParam]);

  const selectedSala = salas.find((s) => String(s.id) === salaId);
  const isSalaLocked = Boolean(lockedSala);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!salaId) {
      setFormError('Selecciona la sala donde ocurre la incidencia.');
      return;
    }
    if (!carrera) {
      setFormError('Selecciona la carrera correspondiente.');
      return;
    }
    if (descripcion.trim().length < 5) {
      setFormError('Describe brevemente el problema (mínimo 5 caracteres).');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          salaId: Number(salaId),
          nombreProfesor: nombreProfesor.trim(),
          emailProfesor: emailProfesor.trim(),
          telefonoProfesor: telefonoProfesor.trim() || undefined,
          carrera,
          categoria,
          prioridad,
          descripcion: descripcion.trim(),
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload?.error || 'No se pudo registrar el ticket.');
      }

      toast.success(`Ticket ${payload.folio} creado correctamente.`);
      if (user) {
        navigate('/');
      } else {
        setSubmittedFolio(payload.folio);
      }
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Error al enviar el reporte.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedFolio) {
    return (
      <div className="max-w-xl mx-auto rounded-lg border border-slate-200 bg-white p-8 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          Reporte enviado
        </h1>
        <p className="text-sm text-slate-600">
          Tu incidencia ha sido registrada en la Mesa de Servicios TI con el folio:
        </p>
        <p className="font-mono text-xl font-semibold tabular-nums text-blue-700">
          {submittedFolio}
        </p>
        {selectedSala && (
          <p className="text-xs text-slate-500">
            Sala {selectedSala.codigo} · {selectedSala.edificio}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setSubmittedFolio(null);
              setDescripcion('');
            }}
          >
            Enviar otro reporte
          </Button>
          <Button asChild>
            <Link to="/login">Ir al panel técnico</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          Reportar Problema en Sala
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Completa el formulario para generar un ticket con folio correlativo y notificar al equipo de soporte TI.
        </p>
      </div>

      {lockedSala && (
        <div className="flex items-center gap-2.5 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-medium text-blue-900">
          <Lock className="h-4 w-4 text-blue-700 shrink-0" />
          <span>
            Estás reportando para la sala: {lockedSala.codigo} -{' '}
            {lockedSala.edificio} - Piso {lockedSala.piso}
          </span>
        </div>
      )}

      {salaNotFoundWarning && (
        <div
          role="alert"
          className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
        >
          {salaNotFoundWarning}
        </div>
      )}

      {salasError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {salasError}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="rounded-lg border border-slate-200 bg-white p-6 sm:p-8 space-y-6"
      >
        {formError && (
          <div
            role="alert"
            className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            {formError}
          </div>
        )}

        {/* Sala Selector */}
        <div className="space-y-2">
          <Label htmlFor="sala-select">Sala académica</Label>
          <Select
            key={`${salas.length}-${salaId}`}
            value={salaId}
            onValueChange={(value) => {
              if (!isSalaLocked) {
                setSalaId(value);
              }
            }}
            disabled={salasLoading || salas.length === 0 || isSalaLocked}
          >
            <SelectTrigger
              id="sala-select"
              className={
                isSalaLocked
                  ? 'bg-slate-100 text-slate-800 font-medium opacity-100 cursor-not-allowed'
                  : undefined
              }
            >
              <SelectValue
                placeholder={
                  salasLoading
                    ? 'Cargando salas disponibles...'
                    : 'Selecciona una sala'
                }
              >
                {selectedSala
                  ? `${selectedSala.codigo} - ${selectedSala.edificio} - Piso ${selectedSala.piso}`
                  : undefined}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {salas.map((sala) => (
                <SelectItem key={sala.id} value={String(sala.id)}>
                  {sala.codigo} - {sala.edificio} - Piso {sala.piso}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {selectedSala && (
            <p className="text-xs text-slate-500">
              {selectedSala.edificio} · Piso {selectedSala.piso} · Equipamiento:{' '}
              {[
                selectedSala.tieneProyector ? 'Proyector' : null,
                selectedSala.tienePC ? 'Computador en podio' : null,
              ]
                .filter(Boolean)
                .join(' · ') || 'Equipamiento básico'}
            </p>
          )}
        </div>

        {/* Profesor Fields */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div className="space-y-2">
            <Label htmlFor="nombre-profesor">Nombre del profesor</Label>
            <Input
              id="nombre-profesor"
              required
              value={nombreProfesor}
              onChange={(e) => setNombreProfesor(e.target.value)}
              placeholder="Ej. Dra. Carolina Méndez"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="email-profesor">Correo electrónico</Label>
            <Input
              id="email-profesor"
              type="email"
              required
              value={emailProfesor}
              onChange={(e) => setEmailProfesor(e.target.value)}
              placeholder="profesor@autonoma.cl"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="telefono-profesor">WhatsApp (opcional)</Label>
            <Input
              id="telefono-profesor"
              type="tel"
              value={telefonoProfesor}
              onChange={(e) => setTelefonoProfesor(e.target.value)}
              placeholder="Ej. +56 9 1234 5678"
            />
          </div>
        </div>

        {/* Carrera & Categoría & Prioridad */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div className="space-y-2 sm:col-span-1">
            <Label htmlFor="carrera-select">Carrera</Label>
            <Select value={carrera} onValueChange={setCarrera}>
              <SelectTrigger id="carrera-select">
                <SelectValue placeholder="Selecciona carrera" />
              </SelectTrigger>
              <SelectContent>
                {CARRERAS_UNIVERSITARIAS.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="categoria-select">Categoría</Label>
            <Select value={categoria} onValueChange={setCategoria}>
              <SelectTrigger id="categoria-select">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="PROYECTOR">Proyector</SelectItem>
                <SelectItem value="INTERNET">Internet / Red</SelectItem>
                <SelectItem value="AUDIO">Audio</SelectItem>
                <SelectItem value="PC">PC / Cómputo</SelectItem>
                <SelectItem value="OTRO">Otro</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="prioridad-select">Prioridad</Label>
            <Select value={prioridad} onValueChange={setPrioridad}>
              <SelectTrigger id="prioridad-select">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="BAJA">Baja</SelectItem>
                <SelectItem value="MEDIA">Media</SelectItem>
                <SelectItem value="ALTA">Alta</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Descripción */}
        <div className="space-y-2">
          <Label htmlFor="descripcion">Descripción del problema</Label>
          <Textarea
            id="descripcion"
            required
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            placeholder="Describe qué falla observas en la sala, si hay clase en curso y cualquier detalle útil para el técnico..."
          />
        </div>

        <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200">
          {user && (
            <Button type="button" variant="outline" asChild>
              <Link to="/">Cancelar</Link>
            </Button>
          )}
          <Button type="submit" disabled={submitting || salasLoading}>
            {submitting ? 'Enviando reporte...' : 'Enviar Reporte'}
          </Button>
        </div>
      </form>
    </div>
  );
}
