export const ESTADOS_TAREA = [
  'PENDIENTE',
  'EN_PROCESO',
  'COMPLETADA',
  'REPROGRAMADA',
  'CANCELADA',
];

export const ESTADO_TAREA_LABELS = {
  PENDIENTE: 'Pendiente',
  EN_PROCESO: 'En Proceso',
  COMPLETADA: 'Completada',
  REPROGRAMADA: 'Reprogramada',
  CANCELADA: 'Cancelada',
};

export const ESTADO_TAREA_CLASSES = {
  PENDIENTE: 'bg-zinc-100 text-zinc-700 border-zinc-300',
  EN_PROCESO: 'bg-amber-50 text-amber-800 border-amber-300',
  COMPLETADA: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  REPROGRAMADA: 'bg-sky-50 text-sky-700 border-sky-200',
  CANCELADA: 'bg-red-50 text-red-700 border-red-200',
};

/** Calcula el año ISO y número de semana ISO (1..53) para una fecha dada. */
export function getIsoWeekInfo(dateObj = new Date()) {
  const d = new Date(Date.UTC(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return { anio: d.getUTCFullYear(), numero_semana: weekNo };
}

/** Genera la lista de fechas ISO (YYYY-MM-DD) entre fecha_inicio y fecha_fin. */
export function buildDateRange(fechaInicio, fechaFin) {
  if (!fechaInicio || !fechaFin) return [];
  const start = new Date(`${fechaInicio}T00:00:00`);
  const end = new Date(`${fechaFin}T00:00:00`);
  const days = [];
  const cur = new Date(start);
  while (cur <= end && days.length < 14) {
    const y = cur.getFullYear();
    const m = String(cur.getMonth() + 1).padStart(2, '0');
    const dd = String(cur.getDate()).padStart(2, '0');
    days.push(`${y}-${m}-${dd}`);
    cur.setDate(cur.getDate() + 1);
  }
  return days;
}

const DIAS_SEMANA = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export function formatShortDay(isoDate) {
  if (!isoDate) return { dayName: '', dayLabel: '' };
  const d = new Date(`${isoDate}T00:00:00`);
  return {
    dayName: DIAS_SEMANA[d.getDay()],
    dayLabel: `${d.getDate()} ${MESES_CORTOS[d.getMonth()]}`,
  };
}

export function getTodayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Calcula los segundos activos acumulados (base guardada + tramo en curso si no está en pausa). */
export function getElapsedSeconds(tarea, nowMs = Date.now()) {
  const base = Number(tarea?.tiempo_acumulado_seg || 0);
  if (tarea?.estado === 'EN_PROCESO' && !tarea?.en_pausa && tarea?.inicio_tramo_at) {
    const startMs = new Date(tarea.inicio_tramo_at).getTime();
    if (!Number.isNaN(startMs)) {
      return base + Math.max(0, Math.floor((nowMs - startMs) / 1000));
    }
  }
  return base;
}

/** Formatea segundos a HH:MM:SS o MM:SS para el cronómetro en vivo. */
export function formatTimer(totalSec) {
  const sec = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

/** Formatea una duración acumulada en minutos/horas legibles (ej. '25 min'). */
export function formatMinutesSummary(totalSec) {
  const sec = Math.max(0, Math.floor(totalSec));
  const mins = Math.round(sec / 60);
  if (mins === 0 && sec > 0) return `${sec} seg`;
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${h}h ${rem}m` : `${h}h`;
}
