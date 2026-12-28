import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, CheckSquare, Loader2, Plus, Square, Trash2 } from 'lucide-react';
import { extractApiError } from '../../api/client';
import {
  createOrdenTrabajoRequest,
  getPlanificacionTareasRangeRequest,
  getTareasAsignadasEnOtRequest,
} from '../../api/ordenesTrabajo.api';
import Combobox from '../../components/ui/Combobox';
import GroupedUnitsPicker from '../../components/ui/GroupedUnitsPicker';
import Modal from '../../components/ui/Modal';
import { showErrorAlert } from '../../utils/alerts';
import { inputClass, labelClass } from '../../utils/activos';
import {
  formatResponsableLabel,
  TIPOS_MANTENIMIENTO,
} from '../../utils/ordenesTrabajo';
import { formatShortDay, getIsoWeekInfo } from '../../utils/planificacion';

function getCurrentWeekBounds() {
  const { anio, numero_semana } = getIsoWeekInfo();
  const jan4 = new Date(Date.UTC(anio, 0, 4));
  const day = jan4.getUTCDay() || 7;
  const mon = new Date(jan4);
  mon.setUTCDate(jan4.getUTCDate() - day + 1 + (numero_semana - 1) * 7);
  const sun = new Date(mon);
  sun.setUTCDate(mon.getUTCDate() + 6);
  return {
    desde: mon.toISOString().slice(0, 10),
    hasta: sun.toISOString().slice(0, 10),
  };
}

export default function CrearOTModal({
  isOpen,
  onClose,
  activos = [],
  planMaestro = [],
  gruposOt = [],
  tecnicos = [],
  currentUser,
  onCreated,
}) {
  const [modo, setModo] = useState('planificacion'); // 'planificacion' | 'grupo_ot' | 'directa'

  // Modo 1: Desde Tareas Planificadas (multi-día / multi-tarea)
  const initialBounds = useMemo(() => getCurrentWeekBounds(), []);
  const [fechaDesde, setFechaDesde] = useState(initialBounds.desde);
  const [fechaHasta, setFechaHasta] = useState(initialBounds.hasta);
  const [taskSearch, setTaskSearch] = useState('');
  const [tareasDisponibles, setTareasDisponibles] = useState([]);
  const [assignedOtMap, setAssignedOtMap] = useState({});
  const [loadingTareas, setLoadingTareas] = useState(false);
  const [selectedTareaIds, setSelectedTareaIds] = useState([]);

  // Modo 2: Grupo OT / Plan Maestro
  const [selectedGrupoOt, setSelectedGrupoOt] = useState('');
  const [selectedPmId, setSelectedPmId] = useState('');

  // Campos comunes / Modo 3
  const [activoId, setActivoId] = useState('');
  const [areaZona, setAreaZona] = useState('');
  const [unidadRef, setUnidadRef] = useState('');
  const [cantidadUnidades, setCantidadUnidades] = useState('');
  const [tipoMtto, setTipoMtto] = useState('PREVENTIVO');
  const [realizadoPorId, setRealizadoPorId] = useState('');
  const [observacionesMtto, setObservacionesMtto] = useState('');
  const [manualItems, setManualItems] = useState([]);
  const [newManualItem, setNewManualItem] = useState('');

  const [saving, setSaving] = useState(false);

  const setError = (msg) => {
    if (msg) showErrorAlert(msg);
  };

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setSelectedTareaIds([]);
    setSelectedGrupoOt('');
    setSelectedPmId('');
    setActivoId('');
    setAreaZona('');
    setUnidadRef('');
    setCantidadUnidades('');
    setTipoMtto('PREVENTIVO');
    setRealizadoPorId(currentUser?.rol === 'TECNICO' ? String(currentUser.id) : '');
    setObservacionesMtto('');
    setManualItems([]);
    setNewManualItem('');
  }, [isOpen, currentUser]);

  useEffect(() => {
    if (!isOpen || modo !== 'planificacion') return;
    let cancelled = false;
    setLoadingTareas(true);
    const params = {
      fecha_desde: fechaDesde,
      fecha_hasta: fechaHasta,
    };
    if (currentUser?.rol === 'TECNICO') {
      params.responsable_id = currentUser.id;
    }
    Promise.all([
      getPlanificacionTareasRangeRequest(params),
      getTareasAsignadasEnOtRequest().catch(() => ({})),
    ])
      .then(([list, map]) => {
        if (!cancelled) {
          setTareasDisponibles(list || []);
          setAssignedOtMap(map || {});
        }
      })
      .catch(() => {
        if (!cancelled) {
          setTareasDisponibles([]);
          setAssignedOtMap({});
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingTareas(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, modo, fechaDesde, fechaHasta, currentUser]);

  const filteredTareas = useMemo(() => {
    const q = taskSearch.trim().toLowerCase();
    if (!q) return tareasDisponibles;
    return tareasDisponibles.filter((t) => {
      const text = `${t.activo?.codigo_activo || ''} ${t.activo?.nombre || ''} ${
        t.area_equipo_texto || ''
      } ${t.actividad || ''} ${t.unidad_ref || ''}`.toLowerCase();
      return text.includes(q);
    });
  }, [tareasDisponibles, taskSearch]);

  const tareasByDay = useMemo(() => {
    const map = {};
    for (const t of filteredTareas) {
      if (!map[t.fecha_programada]) map[t.fecha_programada] = [];
      map[t.fecha_programada].push(t);
    }
    return Object.entries(map).sort(([a], [b]) => a.localeCompare(b));
  }, [filteredTareas]);

  const toggleTareaId = (id) => {
    setSelectedTareaIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleWholeDay = (dayTasks) => {
    const dayIds = dayTasks
      .filter((t) => !assignedOtMap[t.id] && t.estado === 'COMPLETADA')
      .map((t) => t.id);
    if (dayIds.length === 0) return;
    const allSelected = dayIds.every((id) => selectedTareaIds.includes(id));
    if (allSelected) {
      setSelectedTareaIds((prev) => prev.filter((id) => !dayIds.includes(id)));
    } else {
      setSelectedTareaIds((prev) => Array.from(new Set([...prev, ...dayIds])));
    }
  };

  const autoAssignedResponsables = useMemo(() => {
    if (modo !== 'planificacion') return [];
    const map = new Map();
    for (const t of tareasDisponibles) {
      if (!selectedTareaIds.includes(t.id)) continue;
      for (const r of t.responsables || []) {
        if (!map.has(r.id)) map.set(r.id, r);
      }
    }
    return Array.from(map.values());
  }, [modo, tareasDisponibles, selectedTareaIds]);

  const selectedActivo = useMemo(
    () => activos.find((a) => String(a.id) === String(activoId)) || null,
    [activos, activoId]
  );

  const activoOptions = useMemo(
    () =>
      activos.map((a) => ({
        value: a.id,
        label: `${a.codigo_activo} · ${a.nombre}${a.es_grupo ? ` (×${a.cantidad_total})` : ''}`,
        search: `${a.ubicacion?.nombre || ''} ${a.categoria?.nombre || ''}`,
      })),
    [activos]
  );

  const grupoOptions = useMemo(
    () =>
      gruposOt.map((g) => ({
        value: `${g.grupo_ot}::${g.activo_id}`,
        label: `${g.grupo_ot} · ${g.codigo_activo} ${g.activo_nombre} (${g.total_tareas} ítems)`,
        search: `${g.frecuencia || ''}`,
        grupo_ot: g.grupo_ot,
        activo_id: g.activo_id,
      })),
    [gruposOt]
  );

  const pmOptions = useMemo(
    () =>
      planMaestro.map((pm) => ({
        value: pm.id,
        label: `${pm.codigo_tarea} · ${pm.activo?.nombre || 'Equipo'} — ${pm.actividad}`,
        search: `${pm.grupo_ot || ''} ${pm.frecuencia || ''}`,
      })),
    [planMaestro]
  );

  const tecnicoOptions = useMemo(
    () =>
      tecnicos.map((t) => ({
        value: t.id,
        label: formatResponsableLabel(t),
        search: `${t.codigo_tecnico || ''} ${t.nombre_completo} ${t.especialidad || ''}`,
      })),
    [tecnicos]
  );

  const handleAddManualItem = () => {
    const clean = newManualItem.trim();
    if (clean.length < 2) return;
    setManualItems((prev) => [...prev, clean]);
    setNewManualItem('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const payload = {
      tipo_mantenimiento: tipoMtto,
      realizado_por_id:
        modo === 'planificacion' ? null : realizadoPorId ? Number(realizadoPorId) : null,
      observaciones_mtto: observacionesMtto.trim() || null,
      checklist_items: manualItems.map((desc) => ({ descripcion_tarea: desc })),
    };

    if (modo === 'planificacion') {
      if (selectedTareaIds.length === 0) {
        setError('Selecciona al menos una tarea planificada (puedes combinar tareas de uno o varios días).');
        return;
      }
      payload.planificacion_tarea_ids = selectedTareaIds;
    } else if (modo === 'grupo_ot') {
      if (!selectedGrupoOt && !selectedPmId) {
        setError('Selecciona un Grupo OT o una tarea del Plan Maestro.');
        return;
      }
      if (selectedGrupoOt) {
        const [grp, actId] = selectedGrupoOt.split('::');
        payload.grupo_ot = grp;
        payload.activo_id = Number(actId);
      }
      if (selectedPmId) {
        payload.plan_maestro_id = Number(selectedPmId);
      }
    } else {
      if (!activoId && !areaZona.trim()) {
        setError('Selecciona un activo o escribe el área/zona del trabajo.');
        return;
      }
      if (activoId) payload.activo_id = Number(activoId);
      if (areaZona.trim()) payload.area_zona = areaZona.trim();
      if (unidadRef.trim()) payload.unidad_ref = unidadRef.trim();
      if (cantidadUnidades !== '') payload.cantidad_unidades = Number(cantidadUnidades);
    }

    setSaving(true);
    try {
      const created = await createOrdenTrabajoRequest(payload);
      onCreated(created);
      onClose();
    } catch (err) {
      setError(extractApiError(err, 'No se pudo crear la Orden de Trabajo.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Nueva Orden de Trabajo (RM-OTC-01)"
      subtitle="Combina tareas de un día o varios días de planificación, usa un Grupo OT o crea una OT directa."
      maxWidth="max-w-3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">

        {/* Selector de origen */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-1 rounded-xl bg-zinc-100 border border-zinc-200">
          {[
            { id: 'planificacion', label: 'Desde Planificación' },
            { id: 'grupo_ot', label: 'Grupo OT / Plan Maestro' },
            { id: 'directa', label: 'OT Directa / Correctiva' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setModo(tab.id)}
              className={`py-2 px-3 rounded-lg text-xs font-bold transition-colors ${
                modo === tab.id
                  ? 'bg-white text-[#D91E1E] shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* MODO 1: DESDE PLANIFICACIÓN (SELECCIÓN FLEXIBLE POR DÍA O VARIOS DÍAS) */}
        {modo === 'planificacion' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className={labelClass}>Desde fecha</label>
                <input
                  type="date"
                  value={fechaDesde}
                  onChange={(e) => setFechaDesde(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Hasta fecha</label>
                <input
                  type="date"
                  value={fechaHasta}
                  onChange={(e) => setFechaHasta(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Filtrar tareas</label>
                <input
                  type="text"
                  value={taskSearch}
                  onChange={(e) => setTaskSearch(e.target.value)}
                  placeholder="Equipo, actividad, coche..."
                  className={inputClass}
                />
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-zinc-600">
              <span>
                Puedes elegir todas las tareas de un día, solo algunas o combinar varios días.
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-red-50 text-[#D91E1E] border border-red-200 font-extrabold">
                {selectedTareaIds.length} seleccionada(s)
              </span>
            </div>

            <div className="max-h-72 overflow-y-auto rounded-xl border border-zinc-200 divide-y divide-zinc-200 bg-zinc-50/40">
              {loadingTareas ? (
                <div className="p-8 flex items-center justify-center gap-2 text-xs text-zinc-500">
                  <Loader2 className="w-4 h-4 animate-spin text-[#D91E1E]" />
                  Cargando tareas planificadas...
                </div>
              ) : tareasByDay.length === 0 ? (
                <div className="p-8 text-center text-xs text-zinc-400">
                  No hay tareas planificadas en el rango seleccionado.
                </div>
              ) : (
                tareasByDay.map(([dayIso, dayTasks]) => {
                  const { dayName, dayLabel } = formatShortDay(dayIso);
                  const allSelected = dayTasks.every((t) => selectedTareaIds.includes(t.id));
                  return (
                    <div key={dayIso} className="bg-white">
                      <div className="px-3 py-2 bg-zinc-100/80 border-b border-zinc-200 flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-zinc-800 inline-flex items-center gap-1.5">
                          <CalendarDays className="w-3.5 h-3.5 text-[#D91E1E]" />
                          {dayName} {dayLabel} ({dayIso}) · {dayTasks.length} tarea(s)
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleWholeDay(dayTasks)}
                          className="text-[11px] font-bold text-[#D91E1E] hover:underline inline-flex items-center gap-1"
                        >
                          {allSelected ? (
                            <>
                              <CheckSquare className="w-3.5 h-3.5" /> Deseleccionar día
                            </>
                          ) : (
                            <>
                              <Square className="w-3.5 h-3.5" /> Seleccionar todo el día
                            </>
                          )}
                        </button>
                      </div>
                      <div className="divide-y divide-zinc-100">
                        {dayTasks.map((t) => {
                          const existingOtCode = assignedOtMap[t.id];
                          const isNotCompleted = t.estado !== 'COMPLETADA';
                          const isDisabled = Boolean(existingOtCode) || isNotCompleted;
                          const checked = selectedTareaIds.includes(t.id);
                          return (
                            <label
                              key={t.id}
                              className={`flex items-start gap-2.5 px-3 py-2.5 transition-colors ${
                                isDisabled
                                  ? 'bg-zinc-100/70 opacity-65 cursor-not-allowed'
                                  : checked
                                    ? 'bg-red-50/60 cursor-pointer'
                                    : 'hover:bg-zinc-50 cursor-pointer'
                              }`}
                            >
                              <input
                                type="checkbox"
                                disabled={isDisabled}
                                checked={checked}
                                onChange={() => !isDisabled && toggleTareaId(t.id)}
                                className="mt-1 w-4 h-4 accent-[#D91E1E] rounded shrink-0 disabled:opacity-50"
                              />
                              <div className="min-w-0 flex-1 text-xs">
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                  <p className="font-bold text-zinc-900">
                                    {t.activo
                                      ? `${t.activo.codigo_activo} · ${t.activo.nombre}`
                                      : t.area_equipo_texto}
                                    {t.unidad_ref ? ` (${t.unidad_ref})` : ''}
                                  </p>
                                  {existingOtCode ? (
                                    <span className="px-2 py-0.5 rounded bg-zinc-900 text-[#F8B028] text-[10px] font-mono font-bold">
                                      Ya en {existingOtCode}
                                    </span>
                                  ) : isNotCompleted ? (
                                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200 text-[10px] font-bold">
                                      {t.estado} (sin completar)
                                    </span>
                                  ) : null}
                                </div>
                                <p className="text-zinc-600">{t.actividad}</p>
                                {(t.evidencias_count > 0 || t.evidencia_observacion || t.tiene_firma_tecnico) && (
                                  <div className="flex items-center gap-1.5 flex-wrap mt-1">
                                    {t.evidencia_observacion && (
                                      <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                                        Obs. lista
                                      </span>
                                    )}
                                    {t.evidencias_count > 0 && (
                                      <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200 text-[10px] font-bold">
                                        {t.evidencias_count} foto(s)
                                      </span>
                                    )}
                                    {t.tiene_firma_tecnico && (
                                      <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">
                                        Firmada por técnico
                                      </span>
                                    )}
                                  </div>
                                )}
                                {t.responsables?.length > 0 && (
                                  <p className="text-[11px] text-zinc-500 mt-0.5">
                                    Asignado a:{' '}
                                    {t.responsables.map((r) => formatResponsableLabel(r)).join(', ')}
                                  </p>
                                )}
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* MODO 2: GRUPO OT / PLAN MAESTRO */}
        {modo === 'grupo_ot' && (
          <div className="space-y-3">
            <div>
              <label className={labelClass}>Grupo OT (auto-genera todo su checklist)</label>
              <Combobox
                options={grupoOptions}
                value={selectedGrupoOt}
                onChange={(v) => {
                  setSelectedGrupoOt(v);
                  if (v) setSelectedPmId('');
                }}
                placeholder="Buscar por código GA-..., equipo o frecuencia..."
              />
            </div>
            <div>
              <label className={labelClass}>O tarea puntual del Plan Maestro</label>
              <Combobox
                options={pmOptions}
                value={selectedPmId}
                onChange={(v) => {
                  setSelectedPmId(v);
                  if (v) setSelectedGrupoOt('');
                }}
                placeholder="Buscar por código PM-... o actividad..."
              />
            </div>
          </div>
        )}

        {/* MODO 3: OT DIRECTA */}
        {modo === 'directa' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>Equipo / Activo</label>
                <Combobox
                  options={activoOptions}
                  value={activoId}
                  onChange={setActivoId}
                  placeholder="Buscar activo..."
                />
              </div>
              <div>
                <label className={labelClass}>Área / Zona (si no aplica activo)</label>
                <input
                  type="text"
                  value={areaZona}
                  onChange={(e) => setAreaZona(e.target.value)}
                  placeholder="Ej. Área de Empaque / Cuarto Frío"
                  className={inputClass}
                />
              </div>
            </div>

            {selectedActivo?.es_grupo && (
              <GroupedUnitsPicker
                activo={selectedActivo}
                unidadRef={unidadRef}
                cantidadUnidades={cantidadUnidades}
                onChange={({ unidad_ref: nextRef, cantidad_unidades: nextCnt }) => {
                  setUnidadRef(nextRef);
                  setCantidadUnidades(nextCnt);
                }}
              />
            )}
          </div>
        )}

        {/* Campos comunes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-zinc-200">
          <div>
            <label className={labelClass}>Tipo de mantenimiento</label>
            <Combobox
              clearable={false}
              options={TIPOS_MANTENIMIENTO.map((t) => ({ value: t, label: t }))}
              value={tipoMtto}
              onChange={(v) => v && setTipoMtto(v)}
            />
          </div>
          {modo === 'planificacion' ? (
            <div>
              <label className={labelClass}>Responsable (asignación automática)</label>
              <div className="min-h-11 px-3 py-2 rounded-xl border border-zinc-200 bg-zinc-50 text-xs text-zinc-700 flex items-center flex-wrap gap-1.5">
                {autoAssignedResponsables.length > 0 ? (
                  autoAssignedResponsables.map((r) => (
                    <span
                      key={r.id}
                      className="px-2 py-0.5 rounded-lg bg-zinc-900 text-[#F8B028] font-bold"
                    >
                      {formatResponsableLabel(r)}
                    </span>
                  ))
                ) : (
                  <span className="text-zinc-400 italic">
                    Se asignará automáticamente según las actividades que marques
                  </span>
                )}
              </div>
            </div>
          ) : (
            <div>
              <label className={labelClass}>Responsable de ejecución (Técnico o Jefe Mtto)</label>
              <Combobox
                options={tecnicoOptions}
                value={realizadoPorId}
                onChange={setRealizadoPorId}
                placeholder="Buscar por código o nombre..."
              />
            </div>
          )}
        </div>

        <div>
          <label className={labelClass}>Observaciones iniciales de mantenimiento (opcional)</label>
          <textarea
            rows={2}
            value={observacionesMtto}
            onChange={(e) => setObservacionesMtto(e.target.value)}
            placeholder="Indicaciones de seguridad, bloqueo LOTO o repuestos requeridos..."
            className={`${inputClass} py-2`}
          />
        </div>

        {/* Ítems adicionales de checklist manual */}
        <div className="space-y-2">
          <label className={labelClass}>Ítems adicionales de checklist (opcional)</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={newManualItem}
              onChange={(e) => setNewManualItem(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddManualItem();
                }
              }}
              placeholder="Ej. Verificar ajuste de guardas y limpieza final..."
              className={inputClass}
            />
            <button
              type="button"
              onClick={handleAddManualItem}
              className="px-3.5 rounded-xl bg-zinc-900 text-[#F8B028] text-xs font-bold inline-flex items-center gap-1 shrink-0"
            >
              <Plus className="w-4 h-4" /> Agregar
            </button>
          </div>
          {manualItems.length > 0 && (
            <ul className="space-y-1">
              {manualItems.map((item, idx) => (
                <li
                  key={`${item}-${idx}`}
                  className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-zinc-50 border border-zinc-200 text-xs"
                >
                  <span>{item}</span>
                  <button
                    type="button"
                    onClick={() => setManualItems((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-zinc-400 hover:text-red-700"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex justify-end gap-2.5 pt-3 border-t border-zinc-200">
          <button
            type="button"
            onClick={onClose}
            className="min-h-10.5 px-4 rounded-xl border border-zinc-300 text-sm font-semibold text-zinc-700 hover:bg-zinc-50"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="min-h-10.5 px-5 rounded-xl bg-[#D91E1E] hover:bg-[#b91818] text-white text-sm font-bold inline-flex items-center gap-2 disabled:opacity-60"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            Generar Orden de Trabajo
          </button>
        </div>
      </form>
    </Modal>
  );
}
