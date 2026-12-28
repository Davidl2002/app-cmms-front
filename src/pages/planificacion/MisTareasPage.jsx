import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Layers,
  Loader2,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Timer,
  Users,
} from 'lucide-react';
import CrearTareaManualModal from './CrearTareaManualModal';
import TareaEvidenciasModal from './TareaEvidenciasModal';
import { extractApiError } from '../../api/client';
import {
  getHorariosTecnicosRequest,
  getMisTareasRequest,
  pausarTareaRequest,
  reanudarTareaRequest,
  updateTareaEstadoRequest,
} from '../../api/planificacion.api';
import Combobox from '../../components/ui/Combobox';
import { showErrorAlert } from '../../utils/alerts';
import {
  ESTADOS_TAREA,
  ESTADO_TAREA_CLASSES,
  ESTADO_TAREA_LABELS,
  formatMinutesSummary,
  formatShortDay,
  formatTimer,
  getElapsedSeconds,
  getIsoWeekInfo,
  getTodayIso,
} from '../../utils/planificacion';

export default function MisTareasPage() {
  const initialIso = useMemo(() => getIsoWeekInfo(), []);
  const [evidenciasTarea, setEvidenciasTarea] = useState(null);
  const [showCreateManual, setShowCreateManual] = useState(false);

  const [scope, setScope] = useState('semana'); // 'hoy' | 'semana' | 'todas'
  const [estadoFilter, setEstadoFilter] = useState('');
  const [tareas, setTareas] = useState([]);
  const [horarios, setHorarios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());

  const todayIso = getTodayIso();

  const loadTareas = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (scope === 'hoy') {
        params.fecha = todayIso;
      } else if (scope === 'semana') {
        params.anio = initialIso.anio;
        params.numero_semana = initialIso.numero_semana;
      }
      if (estadoFilter) {
        params.estado = estadoFilter;
      }
      const data = await getMisTareasRequest(params);
      setTareas(data || []);
      const horariosRes = await getHorariosTecnicosRequest({
        fecha_desde: scope === 'hoy' ? todayIso : undefined,
      }).catch(() => []);
      setHorarios(horariosRes || []);
    } catch (err) {
      setError(extractApiError(err, 'No se pudieron cargar tus tareas asignadas.'));
    } finally {
      setLoading(false);
    }
  }, [scope, estadoFilter, todayIso, initialIso]);

  useEffect(() => {
    loadTareas();
  }, [loadTareas]);

  // Refresco automático en vivo cuando el Jefe de Mantenimiento asigna o reasigna una tarea
  useEffect(() => {
    const onWs = (e) => {
      const evName = e.detail?.event || '';
      if (evName.startsWith('planificacion.')) {
        loadTareas();
      }
    };
    window.addEventListener('cmms:ws-event', onWs);
    return () => window.removeEventListener('cmms:ws-event', onWs);
  }, [loadTareas]);

  // Cronómetro en vivo cada segundo cuando hay al menos una tarea corriendo sin pausa
  const hasRunningTask = useMemo(
    () => tareas.some((t) => t.estado === 'EN_PROCESO' && !t.en_pausa && t.inicio_tramo_at),
    [tareas]
  );

  useEffect(() => {
    if (!hasRunningTask) return undefined;
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [hasRunningTask]);

  const handleChangeEstado = async (tarea, nuevoEstado) => {
    if (
      nuevoEstado === 'COMPLETADA' &&
      (!tarea.evidencia_observacion?.trim() || !(tarea.evidencias_count > 0))
    ) {
      showErrorAlert(
        'Para marcar la tarea como completada debes registrar la observación y subir al menos una foto en Evidencias.'
      );
      setEvidenciasTarea(tarea);
      return;
    }

    setUpdatingId(tarea.id);
    setError('');
    try {
      await updateTareaEstadoRequest(tarea.id, nuevoEstado);
      setFeedback(`Estado actualizado a ${ESTADO_TAREA_LABELS[nuevoEstado] || nuevoEstado}.`);
      setTimeout(() => setFeedback(''), 3500);
      loadTareas();
    } catch (err) {
      const msg = extractApiError(err, 'No se pudo actualizar el estado de la tarea.');
      setError(msg);
      showErrorAlert(msg);
    } finally {
      setUpdatingId(null);
    }
  };

  const handlePausar = async (tarea) => {
    setUpdatingId(tarea.id);
    setError('');
    try {
      const updated = await pausarTareaRequest(tarea.id);
      setFeedback(
        `Tarea en pausa (${formatMinutesSummary(updated.tiempo_acumulado_seg)} acumulados).`
      );
      setTimeout(() => setFeedback(''), 4000);
      loadTareas();
    } catch (err) {
      setError(extractApiError(err, 'No se pudo pausar la tarea.'));
    } finally {
      setUpdatingId(null);
    }
  };

  const handleReanudar = async (tarea) => {
    setUpdatingId(tarea.id);
    setError('');
    try {
      await reanudarTareaRequest(tarea.id);
      setFeedback('Tarea reanudada. El cronómetro continúa sumando.');
      setTimeout(() => setFeedback(''), 3500);
      loadTareas();
    } catch (err) {
      setError(extractApiError(err, 'No se pudo reanudar la tarea.'));
    } finally {
      setUpdatingId(null);
    }
  };

  // Agrupar tareas por fecha programada (priorizando hoy arriba)
  const groupedDays = useMemo(() => {
    const groups = {};
    for (const t of tareas) {
      if (!groups[t.fecha_programada]) groups[t.fecha_programada] = [];
      groups[t.fecha_programada].push(t);
    }
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
  }, [tareas]);

  return (
    <div className="space-y-4">
      {/* Encabezado */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-zinc-900">Mis Tareas Asignadas</h2>
          <p className="text-xs sm:text-sm text-zinc-500">
            Semana {initialIso.anio}-S{String(initialIso.numero_semana).padStart(2, '0')} • Agenda operativa en planta
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setShowCreateManual(true)}
            className="min-h-10 px-3.5 rounded-xl bg-[#D91E1E] hover:bg-[#b91818] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs"
          >
            <Plus className="w-4 h-4" />
            Nueva Actividad
          </button>
          <button
            type="button"
            onClick={loadTareas}
            className="min-h-10 px-3.5 rounded-xl border border-zinc-300 bg-white hover:bg-zinc-50 text-xs font-bold text-zinc-700 inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Actualizar
          </button>
        </div>
      </div>

      {/* Mi Horario de Trabajo */}
      {horarios.length > 0 && (
        <div className="bg-white p-3.5 rounded-2xl border border-zinc-200 shadow-xs space-y-2">
          <p className="text-xs font-extrabold uppercase tracking-wide text-zinc-500 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-[#D91E1E]" />
            Mi Horario de Trabajo Asignado
          </p>
          <div className="flex flex-wrap gap-2">
            {horarios.slice(0, 7).map((h) => {
              const { dayName, dayLabel } = formatShortDay(h.fecha);
              return (
                <div
                  key={h.id}
                  className={`px-3 py-1.5 rounded-xl border text-xs ${
                    h.es_descanso
                      ? 'bg-zinc-100 border-zinc-200 text-zinc-600'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  }`}
                >
                  <span className="font-bold">
                    {dayName} {dayLabel}:
                  </span>{' '}
                  {h.es_descanso
                    ? 'Descanso'
                    : `${String(h.hora_inicio || '').slice(0, 5)} - ${String(h.hora_fin || '').slice(0, 5)}`}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Filtros rápidos táctiles */}
      <div className="bg-white p-3.5 rounded-2xl border border-zinc-200 shadow-xs flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
        <div className="grid grid-cols-3 gap-1.5 p-1 bg-zinc-100 rounded-xl w-full sm:w-auto">
          {[
            { id: 'hoy', label: 'Hoy' },
            { id: 'semana', label: 'Esta Semana' },
            { id: 'todas', label: 'Todas' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setScope(tab.id)}
              className={`min-h-9.5 px-3.5 rounded-lg text-xs font-bold transition-all ${
                scope === tab.id
                  ? 'bg-white text-[#D91E1E] shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="w-full sm:w-56">
          <Combobox
            placeholder="Todos los estados"
            value={estadoFilter}
            onChange={setEstadoFilter}
            options={ESTADOS_TAREA.map((st) => ({
              value: st,
              label: ESTADO_TAREA_LABELS[st] || st,
            }))}
          />
        </div>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center gap-2.5 text-sm font-medium">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 flex items-center gap-2.5 text-sm">
          <AlertCircle className="w-5 h-5 text-[#D91E1E] shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && tareas.length === 0 ? (
        <div className="bg-white rounded-2xl border border-zinc-200 p-10 flex flex-col items-center gap-3 text-zinc-500">
          <Loader2 className="w-7 h-7 animate-spin text-[#D91E1E]" />
          <span className="text-sm font-medium">Cargando tus tareas...</span>
        </div>
      ) : groupedDays.length === 0 ? (
        <div className="bg-white rounded-2xl border border-zinc-200 p-12 text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-zinc-100 text-zinc-400 flex items-center justify-center mx-auto">
            <ClipboardCheck className="w-6 h-6" />
          </div>
          <p className="text-sm font-bold text-zinc-700">No tienes tareas asignadas en este filtro</p>
          <p className="text-xs text-zinc-500">
            Cuando Jefatura te asigne una actividad semanal aparecerá aquí al instante.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {groupedDays.map(([fecha, dayList]) => {
            const { dayName, dayLabel } = formatShortDay(fecha);
            const isToday = fecha === todayIso;

            return (
              <section key={fecha} className="space-y-2.5">
                <div className="flex items-center gap-2 px-1">
                  <Calendar className={`w-4 h-4 ${isToday ? 'text-[#D91E1E]' : 'text-zinc-500'}`} />
                  <h3
                    className={`text-xs font-extrabold uppercase tracking-wider ${
                      isToday ? 'text-[#D91E1E]' : 'text-zinc-700'
                    }`}
                  >
                    {isToday ? `Hoy · ${dayName} ${dayLabel}` : `${dayName} ${dayLabel} (${fecha})`}
                  </h3>
                  <span className="px-2 py-0.5 rounded-full bg-zinc-200/80 text-zinc-700 text-[11px] font-bold">
                    {dayList.length}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {dayList.map((t) => {
                    const busy = updatingId === t.id;
                    const elapsedSec = getElapsedSeconds(t, nowMs);
                    const isRunning = t.estado === 'EN_PROCESO' && !t.en_pausa;
                    const isPaused = t.estado === 'EN_PROCESO' && t.en_pausa;

                    return (
                      <div
                        key={t.id}
                        className="bg-white rounded-2xl border border-zinc-200 p-4 shadow-xs space-y-3 flex flex-col justify-between"
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                                  ESTADO_TAREA_CLASSES[t.estado] || 'bg-zinc-100'
                                }`}
                              >
                                {isPaused
                                  ? 'En Pausa'
                                  : ESTADO_TAREA_LABELS[t.estado] || t.estado}
                              </span>

                              {(isRunning || isPaused) && (
                                <span
                                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-extrabold border ${
                                    isPaused
                                      ? 'bg-amber-50 text-amber-800 border-amber-300'
                                      : 'bg-sky-50 text-sky-800 border-sky-200'
                                  }`}
                                >
                                  <Timer className="w-3 h-3" />
                                  {formatTimer(elapsedSec)}
                                </span>
                              )}

                              {t.estado === 'COMPLETADA' && t.tiempo_acumulado_seg > 0 && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                  <Timer className="w-3 h-3" />
                                  Real: {formatMinutesSummary(t.tiempo_acumulado_seg)}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2 text-xs font-bold text-zinc-600">
                              <span className="inline-flex items-center gap-1" title="Tiempo estimado">
                                <Clock className="w-3.5 h-3.5 text-[#D91E1E]" />
                                Est. {t.tiempo_estimado_min}m
                              </span>
                              {t.hora_inicio && t.hora_fin && (
                                <span className="px-2 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200 font-mono text-[11px]">
                                  {String(t.hora_inicio).slice(0, 5)}-{String(t.hora_fin).slice(0, 5)}
                                </span>
                              )}
                              {t.plan_maestro?.codigo_tarea && (
                                <span className="px-2 py-0.5 rounded bg-zinc-900 text-[#F8B028] font-mono text-[11px]">
                                  {t.plan_maestro.codigo_tarea}
                                </span>
                              )}
                            </div>
                          </div>

                          <div>
                            <p className="text-xs font-extrabold text-[#D91E1E] uppercase tracking-wide">
                              {t.activo
                                ? `${t.activo.codigo_activo} · ${t.activo.nombre}`
                                : t.area_equipo_texto}
                            </p>
                            <p className="text-sm sm:text-base font-bold text-zinc-900 mt-0.5 leading-snug">
                              {t.actividad}
                            </p>
                          </div>

                          {t.unidad_ref && (
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900">
                              <Layers className="w-3.5 h-3.5" />
                              {t.unidad_ref}
                              {t.cantidad_unidades ? ` (${t.cantidad_unidades} u.)` : ''}
                            </div>
                          )}

                          {(t.responsables || []).length > 1 && (
                            <div className="flex items-center gap-1.5 flex-wrap text-xs text-zinc-500">
                              <Users className="w-3.5 h-3.5 shrink-0" />
                              <span>Equipo:</span>
                              {t.responsables.map((u) => (
                                <span
                                  key={u.id}
                                  className="px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-700 font-semibold text-[11px]"
                                >
                                  {u.codigo_tecnico ? `${u.codigo_tecnico} · ` : ''}
                                  {u.nombre_completo}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Acciones táctiles rápidas en planta */}
                        <div className="pt-3 border-t border-zinc-100 flex flex-wrap gap-2">
                          {t.estado === 'PENDIENTE' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleChangeEstado(t, 'EN_PROCESO')}
                              className="flex-1 min-h-11 px-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                            >
                              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                              Iniciar
                            </button>
                          )}

                          {t.estado === 'EN_PROCESO' && !t.en_pausa && (
                            <>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handlePausar(t)}
                                className="flex-1 min-h-11 px-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                              >
                                {busy ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  <Pause className="w-4 h-4" />
                                )}
                                Pausar
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleChangeEstado(t, 'COMPLETADA')}
                                className="flex-1 min-h-11 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                              >
                                {busy ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  <CheckCircle2 className="w-4 h-4" />
                                )}
                                Completar
                              </button>
                            </>
                          )}

                          {t.estado === 'EN_PROCESO' && t.en_pausa && (
                            <>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleReanudar(t)}
                                className="flex-1 min-h-11 px-3 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                              >
                                {busy ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  <Play className="w-4 h-4" />
                                )}
                                Reanudar
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleChangeEstado(t, 'COMPLETADA')}
                                className="flex-1 min-h-11 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                              >
                                {busy ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  <CheckCircle2 className="w-4 h-4" />
                                )}
                                Completar
                              </button>
                            </>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              if (t.estado !== 'EN_PROCESO' && t.estado !== 'COMPLETADA') {
                                showErrorAlert(
                                  'Debes iniciar la tarea primero antes de subir o registrar evidencias.'
                                );
                                return;
                              }
                              setEvidenciasTarea(t);
                            }}
                            className="flex-1 min-h-11 px-3 rounded-xl bg-[#D91E1E] hover:bg-[#b91818] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
                          >
                            <Camera className="w-4 h-4" />
                            <span>
                              Evidencias
                              {t.evidencias_count > 0 ? ` (${t.evidencias_count})` : ''}
                            </span>
                            {t.tiene_firma_tecnico && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      <TareaEvidenciasModal
        isOpen={Boolean(evidenciasTarea)}
        onClose={() => setEvidenciasTarea(null)}
        tarea={evidenciasTarea}
        onSaved={loadTareas}
      />

      <CrearTareaManualModal
        isOpen={showCreateManual}
        onClose={() => setShowCreateManual(false)}
        onCreated={loadTareas}
      />
    </div>
  );
}
