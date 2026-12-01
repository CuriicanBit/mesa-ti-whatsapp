import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatElapsedTime(
  createdAtIso: string,
  closedAtIso?: string | null,
  nowMs: number = Date.now()
): string {
  const startMs = new Date(createdAtIso).getTime();
  const endMs = closedAtIso ? new Date(closedAtIso).getTime() : nowMs;
  const diffMinutes = Math.max(0, Math.floor((endMs - startMs) / 60000));

  if (diffMinutes < 1) {
    return '< 1 min';
  }
  if (diffMinutes < 60) {
    return `${diffMinutes} min`;
  }
  const hours = Math.floor(diffMinutes / 60);
  const mins = diffMinutes % 60;
  if (hours < 24) {
    return mins > 0 ? `${hours} h ${mins} m` : `${hours} h`;
  }
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours > 0 ? `${days} d ${remHours} h` : `${days} d`;
}

export const CATEGORIA_LABELS: Record<string, string> = {
  PROYECTOR: 'Proyector',
  INTERNET: 'Internet / Red',
  AUDIO: 'Audio',
  PC: 'PC / Cómputo',
  OTRO: 'Otro',
};

export const ESTADO_LABELS: Record<string, string> = {
  ABIERTO: 'Abierto',
  EN_PROCESO: 'En proceso',
  CERRADO: 'Cerrado',
};

export const PRIORIDAD_LABELS: Record<string, string> = {
  BAJA: 'Baja',
  MEDIA: 'Media',
  ALTA: 'Alta',
};

export const CARRERAS_UNIVERSITARIAS = [
  'Ingeniería en Informática',
  'Ingeniería Civil Industrial',
  'Arquitectura',
  'Derecho',
  'Medicina',
  'Administración de Empresas',
  'Psicología',
  'Diseño Gráfico',
  'Pedagogía',
  'Otra',
];
