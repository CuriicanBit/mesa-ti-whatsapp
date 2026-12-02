import { useCallback, useEffect, useState, type FormEvent } from 'react';
import QRCode from 'qrcode';
import {
  CheckCircle2,
  Copy,
  Download,
  Plus,
  QrCode,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';
import { cn } from '../lib/utils';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog';

const VERCEL_BASE_URL = 'https://mesa-ti-whatsapp.vercel.app';
const WHATSAPP_FALLBACK_NUMBER = '56912345678';

interface Sala {
  id: number;
  codigo: string;
  edificio: string;
  piso: number;
  tieneProyector: boolean;
  tienePC: boolean;
  activa: boolean;
}

function getSalaQrUrl(codigo: string): string {
  return `${VERCEL_BASE_URL}/nuevo?sala=${encodeURIComponent(codigo)}`;
}

function getWhatsAppUrl(codigo: string, centralNumber: string): string {
  const message = encodeURIComponent(`SOPORTE TI - Sala ${codigo}`);
  return `https://wa.me/${centralNumber}?text=${message}`;
}

export function AdminSalasPage() {
  const { authFetch } = useAuth();

  const [salas, setSalas] = useState<Sala[]>([]);
  const [centralNumber, setCentralNumber] = useState(WHATSAPP_FALLBACK_NUMBER);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Add Sala Modal State
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [codigo, setCodigo] = useState('');
  const [edificio, setEdificio] = useState('');
  const [piso, setPiso] = useState('1');
  const [tieneProyector, setTieneProyector] = useState(true);
  const [tienePC, setTienePC] = useState(true);
  const [activa, setActiva] = useState(true);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // View QR Modal State
  const [qrModalSala, setQrModalSala] = useState<Sala | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrGenerating, setQrGenerating] = useState(false);

  const fetchSalas = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [salasRes, configRes] = await Promise.all([
        authFetch('/api/salas?all=true'),
        authFetch('/api/config/whatsapp'),
      ]);
      const data = await salasRes.json();
      if (!salasRes.ok) {
        throw new Error(data?.error || 'Error al cargar las salas.');
      }
      setSalas(data);

      if (configRes.ok) {
        const configData = (await configRes.json()) as { centralNumber?: string };
        if (configData.centralNumber) {
          setCentralNumber(configData.centralNumber);
        }
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudieron consultar las salas desde la base de datos.'
      );
    } finally {
      setLoading(false);
    }
  }, [authFetch]);

  useEffect(() => {
    fetchSalas();
  }, [fetchSalas]);

  const generateQrImageDataUrl = async (url: string): Promise<string> => {
    return QRCode.toDataURL(url, {
      width: 640,
      margin: 2,
      color: {
        dark: '#0F172A',
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'H',
    });
  };

  const handleOpenQrModal = async (sala: Sala) => {
    setQrModalSala(sala);
    setQrDataUrl('');
    setQrGenerating(true);
    try {
      const url = getSalaQrUrl(sala.codigo);
      const dataUrl = await generateQrImageDataUrl(url);
      setQrDataUrl(dataUrl);
    } catch {
      toast.error('No se pudo generar la imagen del código QR.');
    } finally {
      setQrGenerating(false);
    }
  };

  const handleDownloadQr = async (sala: Sala) => {
    try {
      const url = getSalaQrUrl(sala.codigo);
      const dataUrl = await generateQrImageDataUrl(url);
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `QR-Sala-${sala.codigo}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success(`QR de la sala ${sala.codigo} descargado.`);
    } catch {
      toast.error('No se pudo descargar el archivo QR.');
    }
  };

  const handleCopyText = async (text: string, successMessage: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(successMessage);
    } catch {
      toast.error('No se pudo copiar al portapapeles.');
    }
  };

  const handleToggleActiva = async (sala: Sala) => {
    try {
      const res = await authFetch(`/api/salas/${sala.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ activa: !sala.activa }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Error al actualizar estado.');
      }
      toast.success(
        `Sala ${sala.codigo} marcada como ${data.activa ? 'activa' : 'inactiva'}.`
      );
      await fetchSalas();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'No se pudo actualizar la sala.'
      );
    }
  };

  const handleCreateSala = async (e: FormEvent) => {
    e.preventDefault();
    setCreateError(null);

    const parsedPiso = Number.parseInt(piso, 10);
    if (Number.isNaN(parsedPiso)) {
      setCreateError('Ingresa un número de piso válido.');
      return;
    }

    setCreating(true);
    try {
      const res = await authFetch('/api/salas', {
        method: 'POST',
        body: JSON.stringify({
          codigo: codigo.trim().toUpperCase(),
          edificio: edificio.trim(),
          piso: parsedPiso,
          tieneProyector,
          tienePC,
          activa,
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload?.error || 'No se pudo registrar la sala.');
      }

      toast.success(`Sala ${payload.codigo} registrada en Neon.`);
      setAddModalOpen(false);
      setCodigo('');
      setEdificio('');
      setPiso('1');
      setTieneProyector(true);
      setTienePC(true);
      setActiva(true);
      await fetchSalas();
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : 'Error al guardar la sala.'
      );
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Salas y Códigos QR
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Administra las salas académicas de Neon y genera los códigos QR con enlace directo al formulario de reporte.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={fetchSalas}
            disabled={loading}
          >
            <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
            <span>Actualizar</span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => {
              setCreateError(null);
              setAddModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            <span>Agregar nueva sala</span>
          </Button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <span>{error}</span>
          <Button type="button" variant="outline" size="sm" onClick={fetchSalas}>
            Reintentar
          </Button>
        </div>
      )}

      {/* Salas Table */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4 whitespace-nowrap">Código</th>
                <th className="py-3 px-4 whitespace-nowrap">Edificio</th>
                <th className="py-3 px-4 whitespace-nowrap">Piso</th>
                <th className="py-3 px-4 whitespace-nowrap">Activa</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {loading ? (
                Array.from({ length: 3 }).map((_, idx) => (
                  <tr key={idx} className="h-14">
                    <td className="px-4 py-3">
                      <div className="h-4 w-20 rounded bg-slate-100 animate-pulse" />
                    </td>
                    <td className="px-4 py-3">
                      <div className="h-4 w-36 rounded bg-slate-100 animate-pulse" />
                    </td>
                    <td className="px-4 py-3">
                      <div className="h-4 w-10 rounded bg-slate-100 animate-pulse" />
                    </td>
                    <td className="px-4 py-3">
                      <div className="h-4 w-16 rounded bg-slate-100 animate-pulse" />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="ml-auto h-8 w-64 rounded bg-slate-100 animate-pulse" />
                    </td>
                  </tr>
                ))
              ) : salas.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-14 px-6 text-center">
                    <p className="font-display text-base font-semibold text-slate-900">
                      No hay salas registradas
                    </p>
                    <p className="text-sm text-slate-500 mt-1 mb-5">
                      Agrega una sala académica para generar su código QR y habilitar reportes.
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setAddModalOpen(true)}
                    >
                      <Plus className="h-4 w-4" />
                      <span>Agregar nueva sala</span>
                    </Button>
                  </td>
                </tr>
              ) : (
                salas.map((sala) => (
                  <tr
                    key={sala.id}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-3.5 px-4 align-middle whitespace-nowrap">
                      <span className="font-mono text-sm font-semibold tabular-nums text-slate-900">
                        {sala.codigo}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 align-middle">
                      <div className="font-medium text-slate-900">
                        {sala.edificio}
                      </div>
                      <div className="text-xs text-slate-500">
                        {[
                          sala.tieneProyector ? 'Proyector' : null,
                          sala.tienePC ? 'PC' : null,
                        ]
                          .filter(Boolean)
                          .join(' · ') || 'Sin equipamiento extra'}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 align-middle font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {sala.piso}
                    </td>
                    <td className="py-3.5 px-4 align-middle whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleToggleActiva(sala)}
                        title="Cambiar estado de la sala"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer hover:underline"
                      >
                        {sala.activa ? (
                          <span className="inline-flex items-center gap-1.5 text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                            <span>Activa</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-slate-500">
                            <XCircle className="h-3.5 w-3.5 shrink-0" />
                            <span>Inactiva</span>
                          </span>
                        )}
                      </button>
                    </td>
                    <td className="py-3.5 px-4 align-middle text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-2">
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => handleOpenQrModal(sala)}
                        >
                          <QrCode className="h-3.5 w-3.5" />
                          <span>Ver QR</span>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleDownloadQr(sala)}
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Descargar QR</span>
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            handleCopyText(
                              getWhatsAppUrl(sala.codigo, centralNumber),
                              `Link de WhatsApp copiado para sala ${sala.codigo}.`
                            )
                          }
                        >
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copiar link de WhatsApp</span>
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Ver QR Large Modal */}
      <Dialog
        open={Boolean(qrModalSala)}
        onOpenChange={(open) => {
          if (!open) {
            setQrModalSala(null);
            setQrDataUrl('');
          }
        }}
      >
        <DialogContent className="max-w-lg">
          {qrModalSala && (
            <>
              <DialogHeader>
                <DialogTitle>
                  Código QR — Sala {qrModalSala.codigo}
                </DialogTitle>
                <DialogDescription>
                  {qrModalSala.edificio} · Piso {qrModalSala.piso}
                </DialogDescription>
              </DialogHeader>

              <div className="flex flex-col items-center space-y-5 pt-2">
                <div className="rounded-lg border border-slate-200 bg-white p-5 flex items-center justify-center w-80 h-80">
                  {qrGenerating ? (
                    <div className="h-64 w-64 rounded bg-slate-100 animate-pulse" />
                  ) : qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt={`Código QR para reportar en sala ${qrModalSala.codigo}`}
                      className="h-72 w-72 object-contain"
                    />
                  ) : (
                    <p className="text-sm text-slate-500">
                      Error al generar el código QR.
                    </p>
                  )}
                </div>

                <div className="w-full rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-center">
                  <p className="text-xs font-medium text-slate-500 mb-1">
                    Enlace de destino del QR
                  </p>
                  <p className="font-mono text-xs text-slate-900 break-all select-all">
                    {getSalaQrUrl(qrModalSala.codigo)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2.5 w-full pt-2 border-t border-slate-200">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      handleCopyText(
                        getSalaQrUrl(qrModalSala.codigo),
                        'Enlace del QR copiado al portapapeles.'
                      )
                    }
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copiar enlace</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => handleDownloadQr(qrModalSala)}
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Descargar QR</span>
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Agregar nueva sala Modal */}
      <Dialog open={addModalOpen} onOpenChange={setAddModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Agregar nueva sala</DialogTitle>
            <DialogDescription>
              Registra una sala académica en Neon para habilitar reportes y códigos QR.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateSala} className="space-y-4 pt-1">
            {createError && (
              <div
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
              >
                {createError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="sala-codigo">Código</Label>
                <Input
                  id="sala-codigo"
                  required
                  value={codigo}
                  onChange={(e) => setCodigo(e.target.value)}
                  placeholder="Ej. C-301"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="sala-piso">Piso</Label>
                <Input
                  id="sala-piso"
                  type="number"
                  required
                  value={piso}
                  onChange={(e) => setPiso(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="sala-edificio">Edificio</Label>
              <Input
                id="sala-edificio"
                required
                value={edificio}
                onChange={(e) => setEdificio(e.target.value)}
                placeholder="Ej. Edificio C"
              />
            </div>

            <div className="space-y-2.5 pt-1">
              <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={tieneProyector}
                  onChange={(e) => setTieneProyector(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                />
                <span>Tiene proyector</span>
              </label>

              <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={tienePC}
                  onChange={(e) => setTienePC(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                />
                <span>Tiene PC en podio</span>
              </label>

              <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={activa}
                  onChange={(e) => setActiva(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                />
                <span>Sala activa para reportes</span>
              </label>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                onClick={() => setAddModalOpen(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={creating}>
                {creating ? 'Guardando...' : 'Guardar sala'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
