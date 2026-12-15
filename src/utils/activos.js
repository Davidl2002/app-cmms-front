export const ESTADOS_ACTIVO = ['OPERATIVO', 'MANTENIMIENTO', 'FUERA DE SERVICIO'];
export const CRITICIDADES = ['A', 'B', 'C'];
export const TIPOS_MANTENIMIENTO = ['PREVENTIVO', 'CORRECTIVO', 'TEMPORAL', 'OTRO'];
export const FRECUENCIAS = [
  'DIARIA',
  'SEMANAL',
  'QUINCENAL',
  'MENSUAL',
  'TRIMESTRAL',
  'SEMESTRAL',
  'ANUAL',
  '250 HORAS',
  '600 HORAS',
  '3000 HORAS',
];
export const ESPECIALIDADES_PM = ['MECANICO', 'ELECTRICO', 'OPERATIVO'];

export const ESTADO_ACTIVO_CLASSES = {
  OPERATIVO: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  MANTENIMIENTO: 'bg-amber-50 text-amber-800 border-amber-200',
  'FUERA DE SERVICIO': 'bg-red-50 text-red-700 border-red-200',
};

export const CRITICIDAD_CLASSES = {
  A: 'bg-red-600 text-white',
  B: 'bg-[#F8B028] text-zinc-900',
  C: 'bg-zinc-200 text-zinc-700',
};

export const CRITICIDAD_LABELS = {
  A: 'A · Crítica',
  B: 'B · Media',
  C: 'C · Baja',
};

export const inputClass =
  'w-full min-h-11 px-3.5 rounded-xl border border-zinc-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#D91E1E] focus:border-[#D91E1E]';

export const labelClass = 'block text-xs font-bold text-zinc-700 mb-1';

export function cleanGrupoOt(value) {
  if (!value) return null;
  const v = String(value).trim();
  return !v || ['nan', 'none', 'null'].includes(v.toLowerCase()) ? null : v;
}
