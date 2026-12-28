import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  CheckSquare,
  ClipboardList,
  Clock,
  Cpu,
  FileSpreadsheet,
  Loader2,
  RefreshCw,
  Users,
  Wrench,
} from 'lucide-react';
import { extractApiError } from '../../api/client';
import { getDashboardKpisRequest } from '../../api/reportes.api';
import { useAuth } from '../../context/AuthContext';
import { showErrorAlert } from '../../utils/alerts';
import { ESTADO_TAREA_CLASSES, ESTADO_TAREA_LABELS } from '../../utils/planificacion';
import { ROLE_LABELS, ROLES } from '../../utils/roles';

function getPeriodBounds(preset) {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const todayStr = `${yyyy}-${mm}-${dd}`;

  if (preset === 'semana') {
    const day = now.getDay() || 7;
    const mon = new Date(now);
    mon.setDate(now.getDate() - day + 1);
    const sun = new Date(mon);
    sun.setDate(mon.getDate() + 6);
    return {
      desde: mon.toISOString().slice(0, 10),
      hasta: sun.toISOString().slice(0, 10),
    };
  }
  if (preset === 'mes') {
    const lastDay = new Date(yyyy, now.getMonth() + 1, 0).getDate();
    return {
      desde: `${yyyy}-${mm}-01`,
      hasta: `${yyyy}-${mm}-${String(lastDay).padStart(2, '0')}`,
    };
  }
  if (preset === 'hoy') {
    return { desde: todayStr, hasta: todayStr };
  }
  return { desde: '', hasta: '' };
}

function ProgressRow({ label, count, total, colorClass = 'bg-[#D91E1E]' }) {
  const pct = total > 0 ? Math.round((count / total) * 100) : 0;
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-zinc-700">{label}</span>
        <span className="font-mono font-bold text-zinc-900">
          {count} <span className="text-zinc-400 font-normal">({pct}%)</span>
        </span>
      </div>
      <div className="w-full h-2 rounded-full bg-zinc-100 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${colorClass}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const isTecnico = user?.rol === ROLES.TECNICO;

  const [preset, setPreset] = useState('todo');
  const [fechaDesde, setFechaDesde] = useState('');
  const [fechaHasta, setFechaHasta] = useState('');
  const [kpis, setKpis] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadKpis = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getDashboardKpisRequest({
        fecha_desde: fechaDesde || undefined,
        fecha_hasta: fechaHasta || undefined,
      });
      setKpis(data);
    } catch (err) {
      showErrorAlert(extractApiError(err, 'No se pudieron cargar los KPIs del dashboard.'));
    } finally {
      setLoading(false);
    }
  }, [fechaDesde, fechaHasta]);

  useEffect(() => {
    loadKpis();
  }, [loadKpis]);

  const applyPreset = (p) => {
    setPreset(p);
    const bounds = getPeriodBounds(p);
    setFechaDesde(bounds.desde);
    setFechaHasta(bounds.hasta);
  };

  const quickCards = [
    {
      to: '/mis-tareas',
      title: 'Mis Tareas',
      code: 'PLANTA',
      desc: 'Iniciar, pausar, subir evidencias y firmar tareas asignadas.',
      icon: CheckSquare,
      roles: [ROLES.TECNICO],
      accent: 'bg-red-50 text-[#D91E1E] border-red-200',
    },
    {
      to: '/planificacion',
      title: 'Planificación Semanal',
      code: 'RM-PSM-01',
      desc: 'Organizar cronograma semanal y asignar técnicos responsables.',
      icon: CalendarDays,
      roles: [ROLES.SUPERADMIN, ROLES.ADMIN],
      accent: 'bg-red-50 text-[#D91E1E] border-red-200',
    },
    {
      to: '/ordenes-trabajo',
      title: 'Órdenes de Trabajo',
      code: 'RM-OTC-01',
      desc: 'Seguimiento de ejecución, evidencias y firmas de cierre.',
      icon: ClipboardList,
      roles: [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.VERIFICADOR],
      accent: 'bg-amber-50 text-amber-700 border-amber-200',
    },
    {
      to: '/bitacora',
      title: 'Bitácora de Mantenimiento',
      code: 'RM-BTM-01',
      desc: 'Hallazgos diarios, tareas ejecutadas y control de tiempos.',
      icon: BookOpen,
      roles: [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.TECNICO],
      accent: 'bg-red-50 text-[#D91E1E] border-red-200',
    },
    {
      to: '/activos',
      title: 'Activos y Plan Maestro',
      code: 'MAESTROS',
      desc: 'Equipos, ubicaciones, activos agrupados y frecuencias.',
      icon: Cpu,
      roles: [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.VERIFICADOR, ROLES.TECNICO],
      accent: 'bg-zinc-100 text-zinc-800 border-zinc-300',
    },
    {
      to: '/reportes',
      title: 'Reportes y Auditoría',
      code: 'PDF / EXCEL',
      desc: 'Descarga oficial de formatos con imágenes y firmas.',
      icon: FileSpreadsheet,
      roles: [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.VERIFICADOR],
      accent: 'bg-amber-50 text-amber-700 border-amber-200',
    },
    {
      to: '/usuarios',
      title: 'Gestión de Usuarios',
      code: 'RBAC',
      desc: 'Personal, códigos de técnico y control de acceso.',
      icon: Users,
      roles: [ROLES.SUPERADMIN],
      accent: 'bg-red-50 text-[#D91E1E] border-red-200',
    },
  ].filter((card) => user && card.roles.includes(user.rol));

  const tareas = kpis?.tareas || {};
  const bitacora = kpis?.bitacora || {};
  const ots = kpis?.ordenes_trabajo || {};
  const activos = kpis?.activos || {};
  const tecData = kpis?.tecnico || {};
  const porTipo = tareas.por_tipo || {};
  const porPrioridad = tareas.por_prioridad || {};

  return (
    <div className="space-y-6">
      {/* Banner corporativo ANDESFOODS */}
      <div className="relative overflow-hidden bg-gradient-to-r from-[#B91C1C] via-[#D91E1E] to-[#991B1B] rounded-2xl p-5 sm:p-6 text-white shadow-md flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#F8B028]" />
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#F8B028]">
              {isTecnico ? 'Mi Panel de Desempeño CMMS' : 'Dashboard de KPIs • CMMS ANDESFOODS'}
            </p>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold">
            Hola, {user?.nombre_completo}
          </h2>
          <p className="text-xs sm:text-sm text-red-100">
            {isTecnico
              ? 'Indicadores en tiempo real de tus tareas asignadas, horas trabajadas y bitácora.'
              : 'Indicadores clave de cumplimiento, horas hombre, órdenes de trabajo y disponibilidad de equipos.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center px-3.5 py-1.5 rounded-full text-xs font-extrabold bg-white text-[#B91C1C] shadow-xs">
            {ROLE_LABELS[user?.rol] || user?.rol}
          </span>
          <button
            type="button"
            onClick={loadKpis}
            disabled={loading}
            className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold inline-flex items-center gap-1.5 border border-white/25"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Actualizar
          </button>
        </div>
      </div>

      {/* Filtro de período */}
      <div className="bg-white rounded-2xl border border-zinc-200 p-3.5 flex flex-col md:flex-row md:items-center md:justify-between gap-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'todo', label: 'Todo el historial' },
            { id: 'mes', label: 'Este mes' },
            { id: 'semana', label: 'Esta semana' },
            { id: 'hoy', label: 'Hoy' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => applyPreset(item.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                preset === item.id
                  ? 'bg-zinc-900 text-[#F8B028]'
                  : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-zinc-500 font-semibold">Rango:</span>
          <input
            type="date"
            value={fechaDesde}
            onChange={(e) => {
              setPreset('custom');
              setFechaDesde(e.target.value);
            }}
            className="px-2.5 py-1.5 rounded-lg border border-zinc-300 text-xs text-zinc-800"
          />
          <span className="text-zinc-400">a</span>
          <input
            type="date"
            value={fechaHasta}
            onChange={(e) => {
              setPreset('custom');
              setFechaHasta(e.target.value);
            }}
            className="px-2.5 py-1.5 rounded-lg border border-zinc-300 text-xs text-zinc-800"
          />
        </div>
      </div>

      {loading && !kpis ? (
        <div className="bg-white rounded-2xl border border-zinc-200 p-12 flex flex-col items-center gap-2 text-zinc-500 text-sm">
          <Loader2 className="w-6 h-6 animate-spin text-[#D91E1E]" />
          Calculando KPIs operativos...
        </div>
      ) : isTecnico ? (
        <>
          {/* KPIs principales del TÉCNICO */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-zinc-200 p-4 shadow-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-zinc-500 uppercase">Mi Cumplimiento</span>
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              </div>
              <p className="text-2xl font-extrabold text-zinc-900">
                {tareas.cumplimiento_pct ?? 0}%
              </p>
              <p className="text-xs text-zinc-500">
                <b>{tareas.completadas ?? 0}</b> de <b>{tareas.total ?? 0}</b> tareas completadas
              </p>
              <div className="w-full h-1.5 rounded-full bg-zinc-100 overflow-hidden">
                <div
                  className="h-full bg-emerald-500 rounded-full"
                  style={{ width: `${tareas.cumplimiento_pct ?? 0}%` }}
                />
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-zinc-200 p-4 shadow-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-zinc-500 uppercase">Agenda de Hoy</span>
                <CalendarDays className="w-5 h-5 text-[#D91E1E]" />
              </div>
              <p className="text-2xl font-extrabold text-zinc-900">
                {tecData.tareas_hoy ?? 0}
              </p>
              <p className="text-xs text-zinc-500">
                <b>{tecData.pendientes_hoy ?? 0}</b> pendiente(s) por finalizar hoy
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-zinc-200 p-4 shadow-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-zinc-500 uppercase">Horas Trabajadas</span>
                <Clock className="w-5 h-5 text-sky-600" />
              </div>
              <p className="text-2xl font-extrabold text-zinc-900">
                {tareas.horas_reales ?? 0} h
              </p>
              <p className="text-xs text-zinc-500">
                Estimado planificado: <b>{tareas.horas_estimadas ?? 0} h</b>
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-zinc-200 p-4 shadow-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-zinc-500 uppercase">Evidencias y Firmas</span>
                <AlertTriangle className="w-5 h-5 text-amber-500" />
              </div>
              <p className="text-2xl font-extrabold text-zinc-900">
                {tecData.sin_evidencia ?? 0}
              </p>
              <p className="text-xs text-zinc-500">
                Sin foto/obs. • <b>{tecData.pendientes_firma ?? 0}</b> por firmar
              </p>
            </div>
          </div>

          {/* Distribución Técnico */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl border border-zinc-200 p-5 shadow-xs space-y-4">
              <h3 className="text-sm font-extrabold text-zinc-900 flex items-center gap-2">
                <Wrench className="w-4 h-4 text-[#D91E1E]" />
                Mis Tareas por Tipo de Mantenimiento
              </h3>
              <div className="space-y-3">
                <ProgressRow
                  label="Preventivo"
                  count={porTipo.PREVENTIVO || 0}
                  total={tareas.total || 0}
                  colorClass="bg-emerald-500"
                />
                <ProgressRow
                  label="Correctivo"
                  count={porTipo.CORRECTIVO || 0}
                  total={tareas.total || 0}
                  colorClass="bg-[#D91E1E]"
                />
                <ProgressRow
                  label="Temporal"
                  count={porTipo.TEMPORAL || 0}
                  total={tareas.total || 0}
                  colorClass="bg-amber-500"
                />
                <ProgressRow
                  label="Otro"
                  count={porTipo.OTRO || 0}
                  total={tareas.total || 0}
                  colorClass="bg-zinc-500"
                />
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-zinc-200 p-5 shadow-xs space-y-4">
              <h3 className="text-sm font-extrabold text-zinc-900 flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#D91E1E]" />
                Prioridad de Tareas & Mi Bitácora
              </h3>
              <div className="space-y-3">
                <ProgressRow
                  label="Prioridad Alta"
                  count={porPrioridad.ALTA || 0}
                  total={tareas.total || 0}
                  colorClass="bg-red-600"
                />
                <ProgressRow
                  label="Prioridad Media"
                  count={porPrioridad.MEDIA || 0}
                  total={tareas.total || 0}
                  colorClass="bg-amber-500"
                />
                <ProgressRow
                  label="Prioridad Baja"
                  count={porPrioridad.BAJA || 0}
                  total={tareas.total || 0}
                  colorClass="bg-sky-500"
                />
              </div>
              <div className="pt-2 border-t border-zinc-100 grid grid-cols-3 gap-2 text-center text-xs">
                <div className="p-2 rounded-xl bg-zinc-50">
                  <p className="font-extrabold text-zinc-900 text-base">{bitacora.total ?? 0}</p>
                  <p className="text-zinc-500">Bitácora</p>
                </div>
                <div className="p-2 rounded-xl bg-emerald-50">
                  <p className="font-extrabold text-emerald-700 text-base">
                    {bitacora.completadas ?? 0}
                  </p>
                  <p className="text-emerald-700">Completadas</p>
                </div>
                <div className="p-2 rounded-xl bg-amber-50">
                  <p className="font-extrabold text-amber-800 text-base">
                    {bitacora.pendientes ?? 0}
                  </p>
                  <p className="text-amber-800">Pendientes</p>
                </div>
              </div>
            </div>
          </div>

          {/* Próximas tareas activas del técnico */}
          <div className="bg-white rounded-2xl border border-zinc-200 p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-zinc-900">
                Tareas Pendientes / En Proceso
              </h3>
              <Link
                to="/mis-tareas"
                className="text-xs font-extrabold text-[#D91E1E] hover:underline inline-flex items-center gap-1"
              >
                Ir a Mis Tareas <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            {(tecData.proximas_tareas || []).length === 0 ? (
              <p className="text-xs text-zinc-500 py-4 text-center">
                No tienes tareas pendientes o en proceso en este período.
              </p>
            ) : (
              <div className="divide-y divide-zinc-100">
                {tecData.proximas_tareas.map((t) => (
                  <div
                    key={t.id}
                    className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-[#D91E1E]">{t.equipo}</p>
                      <p className="font-semibold text-zinc-900 truncate">{t.actividad}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-zinc-500">{t.fecha_programada}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                          ESTADO_TAREA_CLASSES[t.estado] || 'bg-zinc-100'
                        }`}
                      >
                        {t.en_pausa ? 'En Pausa' : ESTADO_TAREA_LABELS[t.estado] || t.estado}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      ) : (
        <>
          {/* KPIs principales del JEFE / SUPERADMIN / VERIFICADOR */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-zinc-200 p-4 shadow-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-zinc-500 uppercase">Cumplimiento Tareas</span>
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              </div>
              <p className="text-2xl font-extrabold text-zinc-900">
                {tareas.cumplimiento_pct ?? 0}%
              </p>
              <p className="text-xs text-zinc-500">
                <b>{tareas.completadas ?? 0}</b> completadas de <b>{tareas.total ?? 0}</b>
              </p>
              <div className="w-full h-1.5 rounded-full bg-zinc-100 overflow-hidden">
                <div
                  className="h-full bg-emerald-500 rounded-full"
                  style={{ width: `${tareas.cumplimiento_pct ?? 0}%` }}
                />
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-zinc-200 p-4 shadow-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-zinc-500 uppercase">Horas Hombre</span>
                <Clock className="w-5 h-5 text-sky-600" />
              </div>
              <p className="text-2xl font-extrabold text-zinc-900">
                {tareas.horas_reales ?? 0} h
              </p>
              <p className="text-xs text-zinc-500">
                Estimadas: <b>{tareas.horas_estimadas ?? 0} h</b>
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-zinc-200 p-4 shadow-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-zinc-500 uppercase">Órdenes de Trabajo</span>
                <ClipboardList className="w-5 h-5 text-[#D91E1E]" />
              </div>
              <p className="text-2xl font-extrabold text-zinc-900">
                {ots.total ?? 0}
              </p>
              <p className="text-xs text-zinc-500">
                <b>{ots.cerradas ?? 0}</b> cerradas ({ots.tasa_cierre_pct ?? 0}%) •{' '}
                <b>{ots.pendientes_aprobacion ?? 0}</b> por aprobar
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-zinc-200 p-4 shadow-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-zinc-500 uppercase">Disponibilidad Equipos</span>
                <Cpu className="w-5 h-5 text-amber-500" />
              </div>
              <p className="text-2xl font-extrabold text-zinc-900">
                {activos.disponibilidad_pct ?? 0}%
              </p>
              <p className="text-xs text-zinc-500">
                <b>{activos.operativos ?? 0}</b> operativos de <b>{activos.total ?? 0}</b> •{' '}
                <b>{activos.fuera_servicio ?? 0}</b> fuera de servicio
              </p>
            </div>
          </div>

          {/* Gráficos de distribución */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl border border-zinc-200 p-5 shadow-xs space-y-4">
              <h3 className="text-sm font-extrabold text-zinc-900 flex items-center gap-2">
                <Wrench className="w-4 h-4 text-[#D91E1E]" />
                Preventivo vs Correctivo (Tareas)
              </h3>
              <div className="space-y-3">
                <ProgressRow
                  label="Preventivo"
                  count={porTipo.PREVENTIVO || 0}
                  total={tareas.total || 0}
                  colorClass="bg-emerald-500"
                />
                <ProgressRow
                  label="Correctivo"
                  count={porTipo.CORRECTIVO || 0}
                  total={tareas.total || 0}
                  colorClass="bg-[#D91E1E]"
                />
                <ProgressRow
                  label="Temporal"
                  count={porTipo.TEMPORAL || 0}
                  total={tareas.total || 0}
                  colorClass="bg-amber-500"
                />
                <ProgressRow
                  label="Otro"
                  count={porTipo.OTRO || 0}
                  total={tareas.total || 0}
                  colorClass="bg-zinc-500"
                />
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-zinc-200 p-5 shadow-xs space-y-4">
              <h3 className="text-sm font-extrabold text-zinc-900 flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#D91E1E]" />
                Estado de Órdenes de Trabajo & Bitácora
              </h3>
              <div className="space-y-3">
                <ProgressRow
                  label="OTs Abiertas"
                  count={ots.abiertas || 0}
                  total={ots.total || 0}
                  colorClass="bg-zinc-500"
                />
                <ProgressRow
                  label="OTs En Proceso"
                  count={ots.en_proceso || 0}
                  total={ots.total || 0}
                  colorClass="bg-sky-500"
                />
                <ProgressRow
                  label="OTs Pendientes de Firma/Verificación"
                  count={ots.pendientes_aprobacion || 0}
                  total={ots.total || 0}
                  colorClass="bg-amber-500"
                />
                <ProgressRow
                  label="OTs Cerradas"
                  count={ots.cerradas || 0}
                  total={ots.total || 0}
                  colorClass="bg-emerald-500"
                />
              </div>
              <div className="pt-2 border-t border-zinc-100 grid grid-cols-3 gap-2 text-center text-xs">
                <div className="p-2 rounded-xl bg-zinc-50">
                  <p className="font-extrabold text-zinc-900 text-base">{bitacora.total ?? 0}</p>
                  <p className="text-zinc-500">Bitácora Total</p>
                </div>
                <div className="p-2 rounded-xl bg-red-50">
                  <p className="font-extrabold text-[#D91E1E] text-base">
                    {bitacora.prioridad_alta ?? 0}
                  </p>
                  <p className="text-[#D91E1E]">Prioridad Alta</p>
                </div>
                <div className="p-2 rounded-xl bg-amber-50">
                  <p className="font-extrabold text-amber-800 text-base">
                    {bitacora.escaladas_ot ?? 0}
                  </p>
                  <p className="text-amber-800">Escaladas a OT</p>
                </div>
              </div>
            </div>
          </div>

          {/* Productividad por Técnico */}
          <div className="bg-white rounded-2xl border border-zinc-200 p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-zinc-900">
                Productividad por Técnico
              </h3>
              <Link
                to="/reportes"
                className="text-xs font-extrabold text-[#D91E1E] hover:underline inline-flex items-center gap-1"
              >
                Ver reporte completo <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            {(kpis?.tecnicos_ranking || []).length === 0 ? (
              <p className="text-xs text-zinc-500 py-4 text-center">
                Sin registros de técnicos en el período seleccionado.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-zinc-200 text-zinc-500 uppercase text-[11px]">
                      <th className="py-2 pr-3 font-bold">Técnico</th>
                      <th className="py-2 px-3 font-bold text-center">Asignadas</th>
                      <th className="py-2 px-3 font-bold text-center">Completadas</th>
                      <th className="py-2 px-3 font-bold text-center">Cumplimiento</th>
                      <th className="py-2 pl-3 font-bold text-right">Horas Reales</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {kpis.tecnicos_ranking.map((tec) => (
                      <tr key={tec.tecnico_id} className="hover:bg-zinc-50">
                        <td className="py-2.5 pr-3 font-bold text-zinc-900">
                          {tec.codigo_tecnico ? `${tec.codigo_tecnico} · ` : ''}
                          {tec.nombre_completo}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono">
                          {tec.tareas_asignadas}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono font-bold text-emerald-700">
                          {tec.tareas_completadas}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono font-bold">
                          {tec.cumplimiento_pct}%
                        </td>
                        <td className="py-2.5 pl-3 text-right font-mono font-bold text-zinc-800">
                          {tec.horas_trabajadas} h
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* Accesos rápidos */}
      <div className="space-y-3">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-zinc-500">
          Accesos rápidos
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {quickCards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.to}
                to={card.to}
                className="group bg-white rounded-2xl border border-zinc-200 hover:border-[#D91E1E] p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={`w-10 h-10 rounded-xl border flex items-center justify-center ${card.accent}`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-zinc-100 text-zinc-700 border border-zinc-200">
                      {card.code}
                    </span>
                  </div>
                  <div>
                    <h4 className="text-base font-bold text-zinc-900 group-hover:text-[#D91E1E] transition-colors">
                      {card.title}
                    </h4>
                    <p className="text-xs text-zinc-500 mt-1 leading-relaxed">{card.desc}</p>
                  </div>
                </div>

                <div className="flex items-center gap-1 text-xs font-bold text-[#D91E1E]">
                  <span>Abrir módulo</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
