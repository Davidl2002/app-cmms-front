import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRightLeft,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Edit3,
  History,
  Layers,
  LayoutGrid,
  List,
  Loader2,
  Maximize2,
  Plus,
  RefreshCw,
  Users,
} from 'lucide-react';
import { getActivosRequest, getPlanMaestroRequest } from '../../api/activos.api';
import { getTecnicosActivosRequest } from '../../api/auth.api';
import { extractApiError } from '../../api/client';
import {
  createSemanaRequest,
  getSemanaHistorialRequest,
  getSemanaPorPeriodoRequest,
  moverTareasSemanaRequest,
  updateSemanaRequest,
} from '../../api/planificacion.api';
import Combobox from '../../components/ui/Combobox';
import Modal from '../../components/ui/Modal';
import { confirmAppAction, showErrorAlert, showSuccessAlert } from '../../utils/alerts';
import { inputClass, labelClass } from '../../utils/activos';
import {
  ESTADO_TAREA_CLASSES,
  ESTADO_TAREA_LABELS,
  buildDateRange,
  formatMinutesSummary,
  formatShortDay,
  getIsoWeekInfo,
  getTodayIso,
} from '../../utils/planificacion';
import HorariosSemanaPanel from './HorariosSemanaPanel';
import TareaFormModal from './TareaFormModal';

const PLANIF_ACCION_LABELS = {
  SEMANA_CREADA: 'Semana creada',
  SEMANA_ACTUALIZADA: 'Semana actualizada',
  TAREA_PROGRAMADA: 'Actividad programada',
  TAREA_MANUAL_CREADA: 'Actividad manual creada',
  TAREA_ACTUALIZADA: 'Actividad modificada',
  ESTADO_CAMBIADO: 'Cambio de estado',
  TAREA_MOVIDA_SALIDA: 'Reprogramada a otra semana',
  TAREA_MOVIDA_ENTRADA: 'Recibida de otra semana',
};

export default function PlanificacionPage() {
  const initialIso = useMemo(() => getIsoWeekInfo(), []);
  const [anio, setAnio] = useState(initialIso.anio);
  const [numeroSemana, setNumeroSemana] = useState(initialIso.numero_semana);

  const [semana, setSemana] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [loading, setLoading] = useState(true);

  const setError = (msg) => {
    if (msg) showErrorAlert(msg);
  };

  const showFeedback = (msg) => {
    if (msg) showSuccessAlert(msg);
  };

  // Catálogos auxiliares para el formulario de tareas
  const [activos, setActivos] = useState([]);
  const [planMaestro, setPlanMaestro] = useState([]);
  const [tecnicos, setTecnicos] = useState([]);

  // Modal de tarea
  const [tareaModalOpen, setTareaModalOpen] = useState(false);
  const [editingTarea, setEditingTarea] = useState(null);
  const [defaultFecha, setDefaultFecha] = useState('');

  // Modal crear / editar semana
  const [semanaModalOpen, setSemanaModalOpen] = useState(false);
  const [obsSemana, setObsSemana] = useState('');
  const [savingSemana, setSavingSemana] = useState(false);

  // Vista expandible por día y por tarea
  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'expanded'
  const [activeTab, setActiveTab] = useState('tareas'); // 'tareas' | 'horarios' | 'historial'
  const [focusedDay, setFocusedDay] = useState('ALL'); // 'ALL' | 'YYYY-MM-DD'
  const [expandedTaskIds, setExpandedTaskIds] = useState({});

  // Historial y mover tareas no completadas
  const [historial, setHistorial] = useState([]);
  const [loadingHistorial, setLoadingHistorial] = useState(false);
  const [moverModalTareas, setMoverModalTareas] = useState(null);
  const [anioDestino, setAnioDestino] = useState(initialIso.anio);
  const [semanaDestino, setSemanaDestino] = useState(
    initialIso.numero_semana < 52 ? initialIso.numero_semana + 1 : 1
  );
  const [fechaDestino, setFechaDestino] = useState('');
  const [motivoMover, setMotivoMover] = useState('');
  const [movingTareas, setMovingTareas] = useState(false);

  const toggleExpandTask = (id) =>
    setExpandedTaskIds((prev) => ({ ...prev, [id]: !prev[id] }));

  const reloadPlanMaestro = useCallback(() => {
    getPlanMaestroRequest({ page: 1, page_size: 200 })
      .then((r) => setPlanMaestro(r.items || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    getActivosRequest({ page: 1, page_size: 200 })
      .then((r) => setActivos(r.items || []))
      .catch(() => {});
    reloadPlanMaestro();
    getTecnicosActivosRequest()
      .then((r) => setTecnicos(r || []))
      .catch(() => {});
  }, [reloadPlanMaestro]);

  const loadSemana = useCallback(async () => {
    setLoading(true);
    setError('');
    setNotFound(false);
    try {
      const data = await getSemanaPorPeriodoRequest(anio, numeroSemana);
      setSemana(data);
    } catch (err) {
      if (err.response?.status === 404) {
        setSemana(null);
        setNotFound(true);
      } else {
        setError(extractApiError(err, 'No se pudo cargar la planificación semanal.'));
      }
    } finally {
      setLoading(false);
    }
  }, [anio, numeroSemana]);

  useEffect(() => {
    loadSemana();
  }, [loadSemana]);

  // Refresco en vivo cuando un técnico actualiza el estado de una tarea por WebSocket
  useEffect(() => {
    const onWs = (e) => {
      const evName = e.detail?.event || '';
      if (evName.startsWith('planificacion.')) {
        loadSemana();
      }
    };
    window.addEventListener('cmms:ws-event', onWs);
    return () => window.removeEventListener('cmms:ws-event', onWs);
  }, [loadSemana]);

  const shiftWeek = (delta) => {
    let nextW = numeroSemana + delta;
    let nextY = anio;
    if (nextW < 1) {
      nextY -= 1;
      nextW = 52;
    } else if (nextW > 53) {
      nextY += 1;
      nextW = 1;
    }
    setAnio(nextY);
    setNumeroSemana(nextW);
  };

  const handleCreateOrUpdateSemana = async (e) => {
    e.preventDefault();
    if (semana) {
      const ok = await confirmAppAction({
        title: 'Actualizar semana',
        message: '¿Confirmas actualizar las observaciones de esta semana operativa?',
        confirmLabel: 'Sí, actualizar',
        tone: 'primary',
      });
      if (!ok) return;
    }
    setSavingSemana(true);
    setError('');
    try {
      if (semana) {
        await updateSemanaRequest(semana.id, { observaciones: obsSemana.trim() || null });
        showFeedback('Observaciones de la semana actualizadas.');
      } else {
        await createSemanaRequest({
          anio,
          numero_semana: numeroSemana,
          observaciones: obsSemana.trim() || null,
        });
        showFeedback(`Semana ${anio}-S${String(numeroSemana).padStart(2, '0')} creada.`);
      }
      setSemanaModalOpen(false);
      loadSemana();
    } catch (err) {
      setError(extractApiError(err, 'No se pudo guardar la semana operativa.'));
    } finally {
      setSavingSemana(false);
    }
  };

  const computeIsoMonday = (y, w) => {
    const jan4 = new Date(Date.UTC(Number(y), 0, 4));
    const day = jan4.getUTCDay() || 7;
    const mon = new Date(jan4);
    mon.setUTCDate(jan4.getUTCDate() - day + 1 + (Number(w) - 1) * 7);
    return mon.toISOString().slice(0, 10);
  };

  const openMoverModal = (tareasList) => {
    const nextWeek = numeroSemana < 52 ? numeroSemana + 1 : 1;
    const nextYear = numeroSemana < 52 ? anio : anio + 1;
    setAnioDestino(nextYear);
    setSemanaDestino(nextWeek);
    setFechaDestino(computeIsoMonday(nextYear, nextWeek));
    setMotivoMover('');
    setMoverModalTareas(tareasList);
  };

  const handleConfirmMover = async (e) => {
    e.preventDefault();
    if (!moverModalTareas?.length) return;
    setMovingTareas(true);
    try {
      const res = await moverTareasSemanaRequest({
        tarea_ids: moverModalTareas.map((t) => t.id),
        anio_destino: Number(anioDestino),
        numero_semana_destino: Number(semanaDestino),
        fecha_destino: fechaDestino,
        motivo: motivoMover.trim() || null,
      });
      showFeedback(
        `${res.movidas} tarea(s) movida(s) a ${res.anio_destino}-S${String(res.numero_semana_destino).padStart(2, '0')} y registradas en auditoría.`
      );
      setMoverModalTareas(null);
      loadSemana();
    } catch (err) {
      setError(extractApiError(err, 'No se pudieron mover las tareas a la semana destino.'));
    } finally {
      setMovingTareas(false);
    }
  };

  useEffect(() => {
    if (activeTab !== 'historial' || !semana?.id) return;
    setLoadingHistorial(true);
    getSemanaHistorialRequest(semana.id)
      .then((items) => setHistorial(items || []))
      .catch(() => setHistorial([]))
      .finally(() => setLoadingHistorial(false));
  }, [activeTab, semana?.id]);

  const days = useMemo(
    () => (semana ? buildDateRange(semana.fecha_inicio, semana.fecha_fin) : []),
    [semana]
  );

  const tasksByDay = useMemo(() => {
    const map = {};
    for (const d of days) map[d] = [];
    for (const t of semana?.tareas || []) {
      if (!map[t.fecha_programada]) map[t.fecha_programada] = [];
      map[t.fecha_programada].push(t);
    }
    return map;
  }, [days, semana]);

  const stats = useMemo(() => {
    const tareas = semana?.tareas || [];
    const total = tareas.length;
    const completadas = tareas.filter((t) => t.estado === 'COMPLETADA').length;
    const minutos = tareas.reduce((acc, t) => acc + (t.tiempo_estimado_min || 0), 0);
    return { total, completadas, minutos };
  }, [semana]);

  const todayIso = getTodayIso();

  const weekOptions = useMemo(
    () =>
      Array.from({ length: 53 }, (_, i) => ({
        value: i + 1,
        label: `Semana ${String(i + 1).padStart(2, '0')}`,
      })),
    []
  );

  const yearOptions = useMemo(
    () => [2025, 2026, 2027, 2028].map((y) => ({ value: y, label: `Año ${y}` })),
    []
  );

  return (
    <div className="space-y-5">
      {/* Encabezado y selector de período */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-md bg-zinc-900 text-[#F8B028] text-xs font-mono font-extrabold">
              RM-PSM-01
            </span>
            <h2 className="text-xl font-extrabold text-zinc-900">Planificación Semanal</h2>
          </div>
          <p className="text-xs sm:text-sm text-zinc-500 mt-0.5">
            Cronograma operativo por día y asignación múltiple de técnicos con aviso en tiempo real.
          </p>
        </div>

        {/* Selector Año / Semana */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => shiftWeek(-1)}
            className="min-h-11 px-3 rounded-xl border border-zinc-300 bg-white hover:bg-zinc-50 text-zinc-700"
            title="Semana anterior"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="w-32">
            <Combobox
              clearable={false}
              options={yearOptions}
              value={anio}
              onChange={(v) => v && setAnio(Number(v))}
            />
          </div>

          <div className="w-38">
            <Combobox
              clearable={false}
              options={weekOptions}
              value={numeroSemana}
              onChange={(v) => v && setNumeroSemana(Number(v))}
            />
          </div>

          <button
            type="button"
            onClick={() => shiftWeek(1)}
            className="min-h-11 px-3 rounded-xl border border-zinc-300 bg-white hover:bg-zinc-50 text-zinc-700"
            title="Semana siguiente"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={loadSemana}
            className="min-h-11 px-3 rounded-xl border border-zinc-300 bg-white hover:bg-zinc-50 text-zinc-700"
            title="Recargar"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {loading && !semana && !notFound ? (
        <div className="bg-white rounded-2xl border border-zinc-200 p-12 flex flex-col items-center gap-3 text-zinc-500">
          <Loader2 className="w-7 h-7 animate-spin text-[#D91E1E]" />
          <span className="text-sm font-medium">Cargando tablero semanal...</span>
        </div>
      ) : notFound ? (
        <div className="bg-white rounded-2xl border border-zinc-200 p-10 text-center space-y-4 max-w-xl mx-auto">
          <div className="w-14 h-14 rounded-2xl bg-red-50 border border-red-200 text-[#D91E1E] flex items-center justify-center mx-auto">
            <CalendarDays className="w-7 h-7" />
          </div>
          <div>
            <h3 className="text-lg font-extrabold text-zinc-900">
              Semana {anio}-S{String(numeroSemana).padStart(2, '0')} sin planificación
            </h3>
            <p className="text-sm text-zinc-500 mt-1">
              Aún no se ha abierto esta semana operativa. Créala para comenzar a programar tareas.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setObsSemana('');
              setSemanaModalOpen(true);
            }}
            className="min-h-11 px-5 rounded-xl bg-[#D91E1E] hover:bg-[#b91818] text-white text-sm font-bold inline-flex items-center gap-2 shadow-sm"
          >
            <CalendarPlus className="w-4 h-4" />
            Crear Semana {anio}-S{String(numeroSemana).padStart(2, '0')}
          </button>
        </div>
      ) : (
        semana && (
          <>
            {/* Barra de resumen semanal */}
            <div className="bg-white rounded-2xl border border-zinc-200 p-4 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="text-sm font-extrabold text-zinc-900">
                    Del {semana.fecha_inicio} al {semana.fecha_fin}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-red-50 text-[#D91E1E] border border-red-200 text-xs font-bold">
                    {stats.completadas} / {stats.total} completadas
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-zinc-100 text-zinc-700 text-xs font-bold inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> {stats.minutos} min estimados
                  </span>
                </div>
                <p className="text-xs text-zinc-500">
                  {semana.observaciones || 'Sin observaciones generales para esta semana.'}
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <div className="inline-flex rounded-xl border border-zinc-200 bg-zinc-100 p-1">
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                      viewMode === 'grid'
                        ? 'bg-white text-zinc-900 shadow-xs'
                        : 'text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" /> Semana
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setViewMode('expanded');
                      setFocusedDay('ALL');
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                      viewMode === 'expanded'
                        ? 'bg-white text-[#D91E1E] shadow-xs'
                        : 'text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    <List className="w-3.5 h-3.5" /> Vista Expandida
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setObsSemana(semana.observaciones || '');
                    setSemanaModalOpen(true);
                  }}
                  className="min-h-10.5 px-3.5 rounded-xl border border-zinc-300 hover:bg-zinc-50 text-xs font-bold text-zinc-700 inline-flex items-center gap-1.5"
                >
                  <Edit3 className="w-3.5 h-3.5" /> Observaciones
                </button>
                {(semana.tareas || []).some((t) => t.estado !== 'COMPLETADA') && (
                  <button
                    type="button"
                    onClick={() =>
                      openMoverModal((semana.tareas || []).filter((t) => t.estado !== 'COMPLETADA'))
                    }
                    className="min-h-10.5 px-3.5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-xs font-bold text-amber-900 inline-flex items-center gap-1.5"
                  >
                    <ArrowRightLeft className="w-3.5 h-3.5" /> Mover no completadas
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setEditingTarea(null);
                    setDefaultFecha(semana.fecha_inicio);
                    setTareaModalOpen(true);
                  }}
                  className="min-h-10.5 px-4 rounded-xl bg-[#D91E1E] hover:bg-[#b91818] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 shadow-sm"
                >
                  <Plus className="w-4 h-4" /> Programar Tarea
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-xl border border-zinc-200 bg-white p-1 shadow-xs">
                <button
                  type="button"
                  onClick={() => setActiveTab('tareas')}
                  className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    activeTab === 'tareas'
                      ? 'bg-[#D91E1E] text-white'
                      : 'text-zinc-600 hover:bg-zinc-100'
                  }`}
                >
                  Tareas de la Semana ({stats.total})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('horarios')}
                  className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    activeTab === 'horarios'
                      ? 'bg-zinc-900 text-[#F8B028]'
                      : 'text-zinc-600 hover:bg-zinc-100'
                  }`}
                >
                  Horarios de Técnicos
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('historial')}
                  className={`px-4 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                    activeTab === 'historial'
                      ? 'bg-zinc-900 text-[#F8B028]'
                      : 'text-zinc-600 hover:bg-zinc-100'
                  }`}
                >
                  <History className="w-3.5 h-3.5" /> Historial de Auditoría
                </button>
              </div>
            </div>

            {activeTab === 'horarios' ? (
              <HorariosSemanaPanel semana={semana} tecnicos={tecnicos} />
            ) : activeTab === 'historial' ? (
              <div className="bg-white rounded-2xl border border-zinc-200 shadow-xs overflow-hidden">
                <div className="p-4 border-b border-zinc-200 bg-zinc-50/70">
                  <h3 className="text-sm font-extrabold text-zinc-900 flex items-center gap-2">
                    <History className="w-4 h-4 text-[#D91E1E]" />
                    Historial de Auditoría de la Semana
                  </h3>
                  <p className="text-xs text-zinc-500">
                    Registro inmutable de programación, cambios de estado y movimientos entre semanas.
                  </p>
                </div>
                {loadingHistorial ? (
                  <div className="p-10 flex items-center justify-center gap-2 text-xs text-zinc-500">
                    <Loader2 className="w-4 h-4 animate-spin text-[#D91E1E]" />
                    Cargando historial...
                  </div>
                ) : historial.length === 0 ? (
                  <div className="p-10 text-center text-xs text-zinc-500">
                    No hay eventos de auditoría registrados aún para esta semana.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-zinc-900 text-white text-[11px] uppercase">
                          <th className="py-2.5 px-3 font-bold">Fecha / Hora</th>
                          <th className="py-2.5 px-3 font-bold">Usuario</th>
                          <th className="py-2.5 px-3 font-bold">Acción</th>
                          <th className="py-2.5 px-3 font-bold">Detalle</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-200">
                        {historial.map((h) => (
                          <tr key={h.id} className="hover:bg-zinc-50">
                            <td className="py-2.5 px-3 font-mono whitespace-nowrap text-zinc-600">
                              {new Date(h.created_at).toLocaleString('es-EC')}
                            </td>
                            <td className="py-2.5 px-3 font-bold text-zinc-900 whitespace-nowrap">
                              {h.usuario?.nombre_completo || 'Sistema'}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <span className="px-2 py-0.5 rounded bg-zinc-100 border border-zinc-200 text-[11px] font-bold text-zinc-800">
                                {PLANIF_ACCION_LABELS[h.accion] || h.accion}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-zinc-700">{h.detalle}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ) : viewMode === 'expanded' ? (
              <div className="space-y-4">
                {/* Selector rápido de día */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setFocusedDay('ALL')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors ${
                      focusedDay === 'ALL'
                        ? 'bg-zinc-900 text-[#F8B028] border-zinc-900'
                        : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50'
                    }`}
                  >
                    Toda la semana ({stats.total})
                  </button>
                  {days.map((dayIso) => {
                    const { dayName, dayLabel } = formatShortDay(dayIso);
                    const count = (tasksByDay[dayIso] || []).length;
                    const active = focusedDay === dayIso;
                    return (
                      <button
                        key={dayIso}
                        type="button"
                        onClick={() => setFocusedDay(dayIso)}
                        className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors ${
                          active
                            ? 'bg-[#D91E1E] text-white border-[#D91E1E]'
                            : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50'
                        }`}
                      >
                        {dayName} {dayLabel} ({count})
                      </button>
                    );
                  })}
                </div>

                {(focusedDay === 'ALL' ? days : days.filter((d) => d === focusedDay)).map(
                  (dayIso) => {
                    const { dayName, dayLabel } = formatShortDay(dayIso);
                    const dayTasks = tasksByDay[dayIso] || [];
                    const isToday = dayIso === todayIso;
                    const dayMinutes = dayTasks.reduce(
                      (acc, t) => acc + (t.tiempo_estimado_min || 0),
                      0
                    );

                    return (
                      <div
                        key={dayIso}
                        className={`rounded-2xl border bg-white shadow-xs overflow-hidden ${
                          isToday ? 'border-[#D91E1E] ring-1 ring-[#D91E1E]/25' : 'border-zinc-200'
                        }`}
                      >
                        <div
                          className={`px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2 ${
                            isToday ? 'bg-red-50 border-red-200' : 'bg-zinc-50 border-zinc-200'
                          }`}
                        >
                          <div className="flex items-center gap-3 flex-wrap">
                            <h3
                              className={`text-sm font-extrabold uppercase ${
                                isToday ? 'text-[#D91E1E]' : 'text-zinc-900'
                              }`}
                            >
                              {dayName} · {dayLabel} ({dayIso})
                            </h3>
                            <span className="px-2.5 py-0.5 rounded-full bg-white border border-zinc-200 text-xs font-bold text-zinc-700">
                              {dayTasks.length} {dayTasks.length === 1 ? 'tarea' : 'tareas'}
                            </span>
                            <span className="text-xs font-semibold text-zinc-500 inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5" /> {dayMinutes} min estimados
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTarea(null);
                              setDefaultFecha(dayIso);
                              setTareaModalOpen(true);
                            }}
                            className="px-3 py-1.5 rounded-xl bg-white border border-zinc-300 hover:border-[#D91E1E] hover:text-[#D91E1E] text-xs font-bold text-zinc-700 inline-flex items-center gap-1.5"
                          >
                            <Plus className="w-3.5 h-3.5" /> Agregar tarea este día
                          </button>
                        </div>

                        {dayTasks.length === 0 ? (
                          <p className="text-sm text-zinc-400 text-center py-8">
                            Sin tareas programadas para este día.
                          </p>
                        ) : (
                          <div className="divide-y divide-zinc-100">
                            {dayTasks.map((t) => (
                              <div
                                key={t.id}
                                className="p-4 hover:bg-zinc-50/70 transition-colors flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4"
                              >
                                <div className="space-y-2 flex-1 min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span
                                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                                        t.estado === 'EN_PROCESO' && t.en_pausa
                                          ? 'bg-amber-50 text-amber-800 border-amber-300'
                                          : ESTADO_TAREA_CLASSES[t.estado] || 'bg-zinc-100'
                                      }`}
                                    >
                                      {t.estado === 'EN_PROCESO' && t.en_pausa
                                        ? 'En Pausa'
                                        : ESTADO_TAREA_LABELS[t.estado] || t.estado}
                                    </span>
                                    {t.plan_maestro?.codigo_tarea && (
                                      <span className="px-2 py-0.5 rounded bg-zinc-100 text-zinc-700 text-[11px] font-mono font-bold">
                                        {t.plan_maestro.codigo_tarea}
                                      </span>
                                    )}
                                    {t.frecuencia && (
                                      <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-800 text-[11px] font-bold">
                                        {t.frecuencia}
                                      </span>
                                    )}
                                    <span className="text-xs font-mono font-bold text-zinc-500">
                                      {t.tiempo_acumulado_seg > 0
                                        ? `${formatMinutesSummary(t.tiempo_acumulado_seg)} / ${t.tiempo_estimado_min} min`
                                        : `${t.tiempo_estimado_min} min est.`}
                                    </span>
                                  </div>

                                  <div>
                                    <p className="text-xs font-extrabold text-[#D91E1E]">
                                      {t.activo
                                        ? `${t.activo.codigo_activo} · ${t.activo.nombre}`
                                        : t.area_equipo_texto}
                                      {t.activo?.ubicacion?.nombre
                                        ? ` — ${t.activo.ubicacion.nombre}`
                                        : ''}
                                    </p>
                                    <p className="text-sm font-semibold text-zinc-900 mt-0.5 leading-relaxed">
                                      {t.actividad}
                                    </p>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-2">
                                    {t.unidad_ref && (
                                      <span className="text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2 py-0.5 inline-flex items-center gap-1">
                                        <Layers className="w-3.5 h-3.5" />
                                        {t.unidad_ref}
                                        {t.cantidad_unidades ? ` (×${t.cantidad_unidades})` : ''}
                                      </span>
                                    )}
                                    {(t.responsables || []).length > 0 ? (
                                      t.responsables.map((u) => (
                                        <span
                                          key={u.id}
                                          className="px-2.5 py-0.5 rounded-lg bg-zinc-900 text-[#F8B028] text-xs font-bold"
                                        >
                                          {u.codigo_tecnico
                                            ? `${u.codigo_tecnico} · ${u.nombre_completo}`
                                            : u.nombre_completo}
                                        </span>
                                      ))
                                    ) : (
                                      <span className="text-xs text-zinc-400 italic inline-flex items-center gap-1">
                                        <Users className="w-3.5 h-3.5" /> Sin responsables asignados
                                      </span>
                                    )}
                                    {t.apoyo_externo && (
                                      <span className="text-xs text-zinc-600">
                                        Apoyo externo: <b>{t.apoyo_externo}</b>
                                      </span>
                                    )}
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingTarea(t);
                                      setDefaultFecha(t.fecha_programada);
                                      setTareaModalOpen(true);
                                    }}
                                    className="px-3 py-2 rounded-xl border border-zinc-200 text-xs font-bold text-zinc-700 hover:bg-zinc-100 inline-flex items-center gap-1.5"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" /> Editar
                                  </button>
                                  {t.estado !== 'COMPLETADA' && (
                                    <button
                                      type="button"
                                      onClick={() => openMoverModal([t])}
                                      className="px-3 py-2 rounded-xl border border-amber-200 bg-amber-50 text-xs font-bold text-amber-900 hover:bg-amber-100 inline-flex items-center gap-1.5"
                                    >
                                      <ArrowRightLeft className="w-3.5 h-3.5" /> Mover semana
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  }
                )}
              </div>
            ) : (
            /* Grilla de los 7 días de la semana */
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-7 gap-3">
              {days.map((dayIso) => {
                const { dayName, dayLabel } = formatShortDay(dayIso);
                const dayTasks = tasksByDay[dayIso] || [];
                const isToday = dayIso === todayIso;

                return (
                  <div
                    key={dayIso}
                    className={`rounded-2xl border bg-white flex flex-col min-h-[260px] shadow-xs overflow-hidden ${
                      isToday ? 'border-[#D91E1E] ring-1 ring-[#D91E1E]/30' : 'border-zinc-200'
                    }`}
                  >
                    {/* Cabecera del día */}
                    <div
                      className={`px-3 py-2.5 border-b flex items-center justify-between gap-2 ${
                        isToday ? 'bg-red-50 border-red-200' : 'bg-zinc-50 border-zinc-200'
                      }`}
                    >
                      <div>
                        <p
                          className={`text-xs font-extrabold uppercase ${
                            isToday ? 'text-[#D91E1E]' : 'text-zinc-800'
                          }`}
                        >
                          {dayName} · {dayLabel}
                        </p>
                        <p className="text-[11px] text-zinc-500 font-medium">
                          {dayTasks.length} {dayTasks.length === 1 ? 'tarea' : 'tareas'}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setFocusedDay(dayIso);
                            setViewMode('expanded');
                          }}
                          className="p-1.5 rounded-lg bg-white border border-zinc-200 hover:border-zinc-400 text-zinc-600 transition-colors"
                          title={`Expandir día ${dayIso}`}
                        >
                          <Maximize2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTarea(null);
                            setDefaultFecha(dayIso);
                            setTareaModalOpen(true);
                          }}
                          className="p-1.5 rounded-lg bg-white border border-zinc-200 hover:border-[#D91E1E] hover:text-[#D91E1E] text-zinc-600 transition-colors"
                          title={`Agregar tarea el ${dayIso}`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Lista de tarjetas del día */}
                    <div className="p-2.5 space-y-2.5 flex-1">
                      {dayTasks.length === 0 ? (
                        <p className="text-[11px] text-zinc-400 text-center py-6">Sin tareas</p>
                      ) : (
                        dayTasks.map((t) => {
                          const isTaskExpanded = Boolean(expandedTaskIds[t.id]);
                          return (
                          <div
                            key={t.id}
                            className="p-2.5 rounded-xl border border-zinc-200 bg-zinc-50/60 hover:bg-white hover:border-[#D91E1E]/50 transition-all space-y-2"
                          >
                            <div className="flex items-start justify-between gap-1.5">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                  t.estado === 'EN_PROCESO' && t.en_pausa
                                    ? 'bg-amber-50 text-amber-800 border-amber-300'
                                    : ESTADO_TAREA_CLASSES[t.estado] || 'bg-zinc-100'
                                }`}
                              >
                                {t.estado === 'EN_PROCESO' && t.en_pausa
                                  ? 'En Pausa'
                                  : ESTADO_TAREA_LABELS[t.estado] || t.estado}
                              </span>
                              <span className="text-[10px] font-mono font-bold text-zinc-500">
                                {t.tiempo_acumulado_seg > 0
                                  ? `${formatMinutesSummary(t.tiempo_acumulado_seg)} / ${t.tiempo_estimado_min}m`
                                  : `${t.tiempo_estimado_min}m`}
                              </span>
                            </div>

                            <div>
                              <p
                                className={`text-[11px] font-extrabold text-[#D91E1E] ${
                                  isTaskExpanded ? '' : 'truncate'
                                }`}
                              >
                                {t.activo
                                  ? `${t.activo.codigo_activo} · ${t.activo.nombre}`
                                  : t.area_equipo_texto}
                              </p>
                              <p
                                className={`text-xs font-semibold text-zinc-800 mt-0.5 leading-snug ${
                                  isTaskExpanded ? '' : 'line-clamp-3'
                                }`}
                              >
                                {t.actividad}
                              </p>
                            </div>

                            {isTaskExpanded && (t.plan_maestro?.codigo_tarea || t.frecuencia) && (
                              <div className="flex flex-wrap gap-1 text-[10px]">
                                {t.plan_maestro?.codigo_tarea && (
                                  <span className="px-1.5 py-0.5 rounded bg-zinc-200 text-zinc-800 font-mono font-bold">
                                    {t.plan_maestro.codigo_tarea}
                                  </span>
                                )}
                                {t.frecuencia && (
                                  <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-800 font-bold">
                                    {t.frecuencia}
                                  </span>
                                )}
                              </div>
                            )}

                            {t.unidad_ref && (
                              <p className="text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-1.5 py-0.5 inline-flex items-center gap-1">
                                <Layers className="w-3 h-3" />
                                {t.unidad_ref}
                                {t.cantidad_unidades ? ` (×${t.cantidad_unidades})` : ''}
                              </p>
                            )}

                            {/* Técnicos responsables N:M */}
                            <div className="flex flex-wrap gap-1">
                              {(t.responsables || []).length > 0 ? (
                                t.responsables.map((u) => (
                                  <span
                                    key={u.id}
                                    className="px-1.5 py-0.5 rounded bg-zinc-900 text-[#F8B028] text-[10px] font-bold"
                                    title={u.nombre_completo}
                                  >
                                    {u.codigo_tecnico
                                      ? `${u.codigo_tecnico} · ${u.nombre_completo}`
                                      : u.nombre_completo}
                                  </span>
                                ))
                              ) : (
                                <span className="text-[10px] text-zinc-400 italic inline-flex items-center gap-1">
                                  <Users className="w-3 h-3" /> Sin asignar
                                </span>
                              )}
                            </div>

                            {t.apoyo_externo && (
                              <p className="text-[10px] text-zinc-500 truncate">
                                Apoyo: <b>{t.apoyo_externo}</b>
                              </p>
                            )}

                            <div className="flex items-center justify-between gap-1 pt-1 border-t border-zinc-200/70">
                              <button
                                type="button"
                                onClick={() => toggleExpandTask(t.id)}
                                className="px-1.5 py-1 rounded-lg text-[10px] font-bold text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/70 inline-flex items-center gap-0.5"
                                title={isTaskExpanded ? 'Contraer' : 'Expandir detalle'}
                              >
                                {isTaskExpanded ? (
                                  <>
                                    <ChevronUp className="w-3 h-3" /> Menos
                                  </>
                                ) : (
                                  <>
                                    <ChevronDown className="w-3 h-3" /> Más
                                  </>
                                )}
                              </button>
                              <div className="flex gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingTarea(t);
                                    setDefaultFecha(t.fecha_programada);
                                    setTareaModalOpen(true);
                                  }}
                                  className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/70"
                                  title="Editar / Reasignar"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                {t.estado !== 'COMPLETADA' && (
                                  <button
                                    type="button"
                                    onClick={() => openMoverModal([t])}
                                    className="p-1.5 rounded-lg text-amber-700 hover:bg-amber-50"
                                    title="Mover a otra semana"
                                  >
                                    <ArrowRightLeft className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            )}
          </>
        )
      )}

      <TareaFormModal
        isOpen={tareaModalOpen}
        onClose={() => setTareaModalOpen(false)}
        semana={semana}
        tarea={editingTarea}
        defaultFecha={defaultFecha}
        activos={activos}
        planMaestro={planMaestro}
        tecnicos={tecnicos}
        onPlanMaestroUpdated={reloadPlanMaestro}
        onSaved={(msg) => {
          showFeedback(msg);
          loadSemana();
        }}
      />

      <Modal
        isOpen={semanaModalOpen}
        onClose={() => setSemanaModalOpen(false)}
        title={
          semana
            ? `Observaciones — ${semana.anio}-S${String(semana.numero_semana).padStart(2, '0')}`
            : `Crear Semana ${anio}-S${String(numeroSemana).padStart(2, '0')}`
        }
        subtitle="Las fechas lunes–domingo se calculan automáticamente según el calendario ISO."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleCreateOrUpdateSemana} className="space-y-4">
          <div>
            <label className={labelClass}>Observaciones generales (opcional)</label>
            <textarea
              rows={3}
              value={obsSemana}
              onChange={(e) => setObsSemana(e.target.value)}
              placeholder="Ej. Parada programada de línea de extrusión el miércoles..."
              className={`${inputClass} py-2.5`}
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2 border-t border-zinc-200">
            <button
              type="button"
              onClick={() => setSemanaModalOpen(false)}
              className="min-h-10.5 px-4 rounded-xl border border-zinc-300 text-sm font-semibold text-zinc-700"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={savingSemana}
              className="min-h-10.5 px-5 rounded-xl bg-[#D91E1E] hover:bg-[#b91818] text-white text-sm font-bold flex items-center gap-2 disabled:opacity-60"
            >
              {savingSemana && <Loader2 className="w-4 h-4 animate-spin" />}
              {semana ? 'Guardar' : 'Crear Semana'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Mover Tareas a Otra Semana */}
      <Modal
        isOpen={Boolean(moverModalTareas)}
        onClose={() => setMoverModalTareas(null)}
        title="Mover Actividades a Otra Semana"
        subtitle={
          moverModalTareas
            ? `${moverModalTareas.length} actividad(es) seleccionada(s) • Se registrará en auditoría`
            : ''
        }
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleConfirmMover} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={labelClass}>Año destino *</label>
              <input
                type="number"
                min={2020}
                max={2100}
                required
                value={anioDestino}
                onChange={(e) => {
                  const y = Number(e.target.value);
                  setAnioDestino(y);
                  setFechaDestino(computeIsoMonday(y, semanaDestino));
                }}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Semana destino *</label>
              <input
                type="number"
                min={1}
                max={53}
                required
                value={semanaDestino}
                onChange={(e) => {
                  const w = Number(e.target.value);
                  setSemanaDestino(w);
                  setFechaDestino(computeIsoMonday(anioDestino, w));
                }}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Fecha destino *</label>
              <input
                type="date"
                required
                value={fechaDestino}
                onChange={(e) => setFechaDestino(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label className={labelClass}>Motivo de reprogramación (auditoría)</label>
            <textarea
              rows={2}
              value={motivoMover}
              onChange={(e) => setMotivoMover(e.target.value)}
              placeholder="Ej. Falta de repuesto / prioridad producción..."
              className={`${inputClass} py-2`}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-zinc-200">
            <button
              type="button"
              onClick={() => setMoverModalTareas(null)}
              className="min-h-10 px-4 rounded-xl border border-zinc-300 text-sm font-semibold text-zinc-700"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={movingTareas}
              className="min-h-10 px-5 rounded-xl bg-[#D91E1E] hover:bg-[#b91818] text-white text-sm font-bold inline-flex items-center gap-2 disabled:opacity-50"
            >
              {movingTareas && <Loader2 className="w-4 h-4 animate-spin" />}
              Mover y Registrar
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
