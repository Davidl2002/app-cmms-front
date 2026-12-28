import imageCompression from 'browser-image-compression';

export const ESTADOS_OT = [
  'ABIERTA',
  'EN_PROCESO',
  'PENDIENTE_APROBACION',
  'CERRADA',
];

export const ESTADO_OT_LABELS = {
  ABIERTA: 'Abierta',
  EN_PROCESO: 'En Proceso',
  PENDIENTE_APROBACION: 'Pendiente Firma',
  CERRADA: 'Cerrada',
};

export const ESTADO_OT_CLASSES = {
  ABIERTA: 'bg-zinc-100 text-zinc-700 border-zinc-300',
  EN_PROCESO: 'bg-blue-50 text-blue-800 border-blue-200',
  PENDIENTE_APROBACION: 'bg-amber-50 text-amber-800 border-amber-300',
  CERRADA: 'bg-emerald-50 text-emerald-800 border-emerald-200',
};

export const TIPOS_MANTENIMIENTO = ['PREVENTIVO', 'CORRECTIVO', 'PREDICTIVO'];

export const TIPOS_MANTENIMIENTO_TAREA_OPTIONS = [
  { value: 'PREVENTIVO', label: 'PREVENTIVO' },
  { value: 'CORRECTIVO', label: 'CORRECTIVO' },
  { value: 'TEMPORAL', label: 'TEMPORAL' },
  { value: 'OTRO', label: 'OTRO' },
];

export function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export async function compressEvidenceImage(file) {
  const options = {
    maxSizeMB: 0.9,
    maxWidthOrHeight: 1600,
    useWebWorker: true,
    initialQuality: 0.82,
  };
  const compressed = await imageCompression(file, options);
  const safeName = file.name || `evidencia_${Date.now()}.jpg`;
  return new File([compressed], safeName, {
    type: compressed.type || file.type || 'image/jpeg',
  });
}

export function formatResponsableLabel(u) {
  if (!u) return 'Sin asignar';
  const rolTag =
    u.rol === 'ADMIN'
      ? 'Jefe Mtto'
      : u.rol === 'SUPERADMIN'
        ? 'Superadmin'
        : null;
  const prefix = u.codigo_tecnico
    ? `${u.codigo_tecnico} · `
    : rolTag
      ? `${rolTag} · `
      : '';
  return `${prefix}${u.nombre_completo}`;
}
