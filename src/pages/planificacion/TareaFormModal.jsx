import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { updatePlanMaestroRequest } from '../../api/activos.api';
import { extractApiError } from '../../api/client';
import {
  createTareaEnSemanaRequest,
  getHorariosTecnicosRequest,
  updateTareaRequest,
} from '../../api/planificacion.api';
import Combobox, { MultiCombobox } from '../../components/ui/Combobox';
import GroupedUnitsPicker from '../../components/ui/GroupedUnitsPicker';
import Modal from '../../components/ui/Modal';
import { confirmAppAction, showErrorAlert } from '../../utils/alerts';
import { FRECUENCIAS, inputClass, labelClass } from '../../utils/activos';
import { PRIORIDADES, PRIORIDAD_LABELS } from '../../utils/bitacora';
import { TIPOS_MANTENIMIENTO_TAREA_OPTIONS } from '../../utils/ordenesTrabajo';
import { ESTADOS_TAREA, ESTADO_TAREA_LABELS } from '../../utils/planificacion';

export default function TareaFormModal({
  isOpen,
  onClose,
  semana,
  tarea,
  defaultFecha,
  activos = [],
  planMaestro = [],
  tecnicos = [],
  onSaved,
  onPlanMaestroUpdated,
}) {
  const [modo, setModo] = useState('plan_maestro'); // 'plan_maestro' | 'manual'
  const [planMaestroId, setPlanMaestroId] = useState('');
  const [activoId, setActivoId] = useState('');
  const [areaEquipoTexto, setAreaEquipoTexto] = useState('');
  const [fechaProgramada, setFechaProgramada] = useState('');
  const [actividad, setActividad] = useState('');
  const [tiempoEst, setTiempoEst] = useState(60);
  const [horaInicio, setHoraInicio] = useState('');
  const [horaFin, setHoraFin] = useState('');
  const [frecuencia, setFrecuencia] = useState('');
  const [tipoMantenimiento, setTipoMantenimiento] = useState('PREVENTIVO');
  const [prioridad, setPrioridad] = useState('MEDIA');
  const [estado, setEstado] = useState('PENDIENTE');
  const [unidadRef, setUnidadRef] = useState('');
  const [cantidadUnidades, setCantidadUnidades] = useState('');
  const [apoyoExterno, setApoyoExterno] = useState('');
  const [responsableIds, setResponsableIds] = useState([]);

  const [saving, setSaving] = useState(false);
  const [confirmPmOverride, setConfirmPmOverride] = useState(null);
  const [restingUserIds, setRestingUserIds] = useState(() => new Set());

  const setError = (msg) => {
    if (msg) showErrorAlert(msg);
  };

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setConfirmPmOverride(null);
    if (tarea) {
      setModo(tarea.plan_maestro_id ? 'plan_maestro' : 'manual');
      setPlanMaestroId(tarea.plan_maestro_id || '');
      setActivoId(tarea.activo_id || '');
      setAreaEquipoTexto(tarea.area_equipo_texto || '');
      setFechaProgramada(tarea.fecha_programada || semana?.fecha_inicio || '');
      setActividad(tarea.actividad || '');
      setTiempoEst(tarea.tiempo_estimado_min ?? 60);
      setHoraInicio(tarea.hora_inicio ? String(tarea.hora_inicio).slice(0, 5) : '');
      setHoraFin(tarea.hora_fin ? String(tarea.hora_fin).slice(0, 5) : '');
      setFrecuencia(tarea.frecuencia || '');
      setTipoMantenimiento(tarea.tipo_mantenimiento || 'PREVENTIVO');
      setPrioridad(tarea.prioridad || 'MEDIA');
      setEstado(tarea.estado || 'PENDIENTE');
      setUnidadRef(tarea.unidad_ref || '');
      setCantidadUnidades(tarea.cantidad_unidades ?? '');
      setApoyoExterno(tarea.apoyo_externo || '');
      setResponsableIds((tarea.responsables || []).map((u) => u.id));
    } else {
      setModo('plan_maestro');
      setPlanMaestroId('');
      setActivoId('');
      setAreaEquipoTexto('');
      setFechaProgramada(defaultFecha || semana?.fecha_inicio || '');
      setActividad('');
      setTiempoEst(60);
      setHoraInicio('');
      setHoraFin('');
      setFrecuencia('');
      setTipoMantenimiento('PREVENTIVO');
      setPrioridad('MEDIA');
      setEstado('PENDIENTE');
      setUnidadRef('');
      setCantidadUnidades('');
      setApoyoExterno('');
      setResponsableIds([]);
    }
  }, [isOpen, tarea, defaultFecha, semana]);

  useEffect(() => {
    if (!isOpen || !fechaProgramada) {
      setRestingUserIds(new Set());
      return;
    }
    let cancelled = false;
    getHorariosTecnicosRequest({
      fecha_desde: fechaProgramada,
      fecha_hasta: fechaProgramada,
    })
      .then((list) => {
        if (cancelled) return;
        const ids = new Set(
          (list || []).filter((h) => h.es_descanso).map((h) => Number(h.usuario_id))
        );
        setRestingUserIds(ids);
      })
      .catch(() => {
        if (!cancelled) setRestingUserIds(new Set());
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, fechaProgramada]);

  const selectedActivo = useMemo(
    () => activos.find((a) => String(a.id) === String(activoId)) || null,
    [activos, activoId]
  );

  const planOptions = useMemo(
    () =>
      planMaestro.map((pm) => ({
        value: pm.id,
        label: `${pm.codigo_tarea} · ${pm.activo?.nombre || 'Equipo'} — ${pm.actividad}`,
        search: `${pm.activo?.codigo_activo || ''} ${pm.frecuencia} ${pm.especialidad || ''} ${pm.grupo_ot || ''}`,
      })),
    [planMaestro]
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

  const selectedPlanMaestro = useMemo(() => {
    if (modo !== 'plan_maestro' || !planMaestroId) return null;
    return (
      planMaestro.find((p) => String(p.id) === String(planMaestroId)) ||
      (tarea?.plan_maestro?.id === Number(planMaestroId) ? tarea.plan_maestro : null)
    );
  }, [modo, planMaestroId, planMaestro, tarea]);

  const tecnicoOptions = useMemo(
    () =>
      tecnicos.map((t) => {
        const rolTag =
          t.rol === 'ADMIN'
            ? 'Jefe Mtto'
            : t.rol === 'SUPERADMIN'
              ? 'Superadmin'
              : null;
        const prefix = t.codigo_tecnico
          ? `${t.codigo_tecnico} · `
          : rolTag
            ? `${rolTag} · `
            : '';
        const isResting = restingUserIds.has(Number(t.id));
        return {
          value: t.id,
          chip: `${prefix}${t.nombre_completo}${isResting ? ' (DESCANSO)' : ''}`,
          label: `${prefix}${t.nombre_completo}${
            t.especialidad ? ` (${t.especialidad})` : ''
          }${isResting ? ' — EN DESCANSO' : ''}`,
          search: `${t.codigo_tecnico || ''} ${t.nombre_completo} ${t.especialidad || ''} ${rolTag || ''}`,
        };
      }),
    [tecnicos, restingUserIds]
  );

  const handleSelectPlanMaestro = (pmId) => {
    setPlanMaestroId(pmId);
    const pm = planMaestro.find((p) => String(p.id) === String(pmId));
    if (pm) {
      setActivoId(pm.activo_id);
      setActividad(pm.actividad);
      setTiempoEst(pm.tiempo_estimado_min > 0 ? pm.tiempo_estimado_min : 60);
      setFrecuencia(pm.frecuencia || '');
      if (pm.tipo_mantenimiento) setTipoMantenimiento(pm.tipo_mantenimiento);
    }
  };

  const executeSave = async (shouldUpdatePmCount = false) => {
    setSaving(true);
    setError('');
    try {
      if (shouldUpdatePmCount && selectedPlanMaestro) {
        await updatePlanMaestroRequest(selectedPlanMaestro.id, {
          numero_tecnicos: responsableIds.length,
        });
        onPlanMaestroUpdated?.();
      }

      const payload = {
        plan_maestro_id: modo === 'plan_maestro' && planMaestroId ? Number(planMaestroId) : null,
        activo_id: activoId ? Number(activoId) : null,
        area_equipo_texto: activoId ? null : areaEquipoTexto.trim() || null,
        fecha_programada: fechaProgramada,
        actividad: actividad.trim(),
        tiempo_estimado_min: Number(tiempoEst) || 60,
        hora_inicio: horaInicio ? `${horaInicio}:00` : null,
        hora_fin: horaFin ? `${horaFin}:00` : null,
        frecuencia: frecuencia.trim() ? frecuencia.trim().toUpperCase() : null,
        tipo_mantenimiento: tipoMantenimiento || 'PREVENTIVO',
        prioridad: prioridad || 'MEDIA',
        estado,
        unidad_ref: unidadRef.trim() || null,
        cantidad_unidades: cantidadUnidades !== '' ? Number(cantidadUnidades) : null,
        apoyo_externo: apoyoExterno.trim() || null,
        responsable_ids: responsableIds.map(Number),
      };

      if (tarea) {
        const ok = await confirmAppAction({
          title: 'Actualizar tarea planificada',
          message: '¿Confirmas guardar los cambios realizados en esta tarea?',
          confirmLabel: 'Sí, actualizar',
          tone: 'primary',
        });
        if (!ok) {
          setSaving(false);
          return;
        }
        await updateTareaRequest(tarea.id, payload);
        onSaved(
          shouldUpdatePmCount
            ? `Tarea actualizada y Plan Maestro ajustado a ${responsableIds.length} técnico(s).`
            : 'Tarea planificada actualizada y notificada.'
        );
      } else {
        await createTareaEnSemanaRequest(semana.id, payload);
        onSaved(
          shouldUpdatePmCount
            ? `Tarea programada y Plan Maestro actualizado a ${responsableIds.length} técnico(s).`
            : 'Tarea programada en la semana y notificada en tiempo real.'
        );
      }
      setConfirmPmOverride(null);
      onClose();
    } catch (err) {
      setError(extractApiError(err, 'No se pudo guardar la tarea planificada.'));
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (modo === 'plan_maestro' && !planMaestroId) {
      setError('Selecciona una tarea del Plan Maestro o cambia a modo Tarea Manual.');
      return;
    }
    if (modo === 'manual' && !activoId && !areaEquipoTexto.trim()) {
      setError('En tareas manuales debes seleccionar un activo o escribir un área/equipo.');
      return;
    }
    if (!actividad.trim() || actividad.trim().length < 3) {
      setError('Describe la actividad a ejecutar (mínimo 3 caracteres).');
      return;
    }

    const restingSelected = responsableIds.filter((id) => restingUserIds.has(Number(id)));
    if (restingSelected.length > 0) {
      const names = restingSelected
        .map((id) => tecnicos.find((t) => Number(t.id) === Number(id))?.nombre_completo || `ID ${id}`)
        .join(', ');
      setError(`No puedes asignar tareas en su día de descanso a: ${names}.`);
      return;
    }

    const proposedCount = selectedPlanMaestro?.numero_tecnicos || 0;
    if (
      selectedPlanMaestro &&
      proposedCount > 0 &&
      responsableIds.length > proposedCount
    ) {
      setConfirmPmOverride({
        proposedCount,
        assignedCount: responsableIds.length,
        codigoTarea: selectedPlanMaestro.codigo_tarea,
      });
      return;
    }

    await executeSave(false);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={tarea ? 'Editar Tarea Planificada' : 'Programar Tarea en la Semana'}
      subtitle={
        semana
          ? `Semana ${semana.anio}-S${String(semana.numero_semana).padStart(2, '0')} (${semana.fecha_inicio} al ${semana.fecha_fin})`
          : ''
      }
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">

        {/* Selector de origen */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-zinc-100">
          <button
            type="button"
            onClick={() => setModo('plan_maestro')}
            className={`py-2 rounded-lg text-xs sm:text-sm font-bold transition-all ${
              modo === 'plan_maestro'
                ? 'bg-white text-[#D91E1E] shadow-xs'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            Desde Plan Maestro
          </button>
          <button
            type="button"
            onClick={() => {
              setModo('manual');
              setPlanMaestroId('');
            }}
            className={`py-2 rounded-lg text-xs sm:text-sm font-bold transition-all ${
              modo === 'manual'
                ? 'bg-white text-[#D91E1E] shadow-xs'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            Tarea Manual / Área
          </button>
        </div>

        {modo === 'plan_maestro' ? (
          <div>
            <label className={labelClass}>Tarea del Plan Maestro *</label>
            <Combobox
              options={planOptions}
              value={planMaestroId}
              onChange={handleSelectPlanMaestro}
              placeholder="Buscar por código (PM-001), equipo o actividad..."
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Activo del catálogo (opcional)</label>
              <Combobox
                options={activoOptions}
                value={activoId}
                onChange={(v) => setActivoId(v)}
                placeholder="Buscar código o nombre de equipo..."
              />
            </div>
            <div>
              <label className={labelClass}>Área / Equipo texto libre</label>
              <input
                type="text"
                disabled={Boolean(activoId)}
                value={areaEquipoTexto}
                onChange={(e) => setAreaEquipoTexto(e.target.value)}
                placeholder={activoId ? 'Cubierto por activo seleccionado' : 'Ej. Cuarto de Máquinas'}
                className={inputClass}
              />
            </div>
          </div>
        )}

        {/* Selector individual de unidades numeradas para activos agrupados (ej. Coche 1 y 34) */}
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

        <div>
          <label className={labelClass}>Actividad a ejecutar *</label>
          <textarea
            required
            rows={2}
            value={actividad}
            onChange={(e) => setActividad(e.target.value)}
            placeholder="Describe la tarea preventiva o correctiva..."
            className={`${inputClass} py-2.5`}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={labelClass}>Fecha programada *</label>
            <input
              type="date"
              required
              min={semana?.fecha_inicio}
              max={semana?.fecha_fin}
              value={fechaProgramada}
              onChange={(e) => setFechaProgramada(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Tiempo estimado (min)</label>
            <input
              type="number"
              min={0}
              value={tiempoEst}
              onChange={(e) => setTiempoEst(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Hora inicio (opcional)</label>
            <input
              type="time"
              value={horaInicio}
              onChange={(e) => setHoraInicio(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Hora fin (opcional)</label>
            <input
              type="time"
              value={horaFin}
              onChange={(e) => setHoraFin(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Frecuencia</label>
            <Combobox
              options={FRECUENCIAS.map((f) => ({ value: f, label: f }))}
              value={frecuencia}
              onChange={(v) => setFrecuencia(v)}
              placeholder="Opcional..."
            />
          </div>
          <div>
            <label className={labelClass}>Tipo de mantenimiento *</label>
            <Combobox
              options={TIPOS_MANTENIMIENTO_TAREA_OPTIONS}
              value={tipoMantenimiento}
              onChange={(v) => setTipoMantenimiento(v || 'PREVENTIVO')}
              placeholder="Tipo..."
            />
          </div>
          <div>
            <label className={labelClass}>Prioridad *</label>
            <Combobox
              options={PRIORIDADES.map((p) => ({
                value: p,
                label: PRIORIDAD_LABELS[p] || p,
              }))}
              value={prioridad}
              onChange={(v) => setPrioridad(v || 'MEDIA')}
              placeholder="Prioridad..."
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-2 mb-1">
            <label className="text-xs font-bold uppercase tracking-wide text-zinc-600">
              Responsables (Técnicos o Jefe de Mtto — N:M)
            </label>
            {selectedPlanMaestro && (
              <span className="px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-700 text-[11px] font-bold">
                Propuesto en Plan Maestro: {selectedPlanMaestro.numero_tecnicos || 1} técnico(s)
              </span>
            )}
          </div>
          <MultiCombobox
            options={tecnicoOptions}
            value={responsableIds}
            onChange={(next) => {
              setResponsableIds(next);
              setConfirmPmOverride(null);
            }}
            placeholder="Buscar por código o nombre (técnicos o jefe de mtto)..."
          />
        </div>

        {confirmPmOverride && (
          <div className="p-3.5 rounded-xl bg-amber-50 border-2 border-amber-300 text-amber-950 space-y-2.5">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="text-xs space-y-1">
                <p className="font-extrabold">
                  Cantidad de responsables mayor a la del Plan Maestro ({confirmPmOverride.codigoTarea})
                </p>
                <p>
                  Esta tarea estaba propuesta para{' '}
                  <b>{confirmPmOverride.proposedCount} técnico(s)</b>, pero estás asignando{' '}
                  <b>{confirmPmOverride.assignedCount}</b>. Si continúas, se guardará la tarea y
                  se actualizará el Plan Maestro a{' '}
                  <b>{confirmPmOverride.assignedCount} técnico(s)</b>.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmPmOverride(null)}
                className="px-3 py-1.5 rounded-lg border border-amber-300 bg-white text-xs font-bold text-amber-900 hover:bg-amber-100"
              >
                Revisar asignación
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => executeSave(true)}
                className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Confirmar y actualizar Plan Maestro
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Apoyo externo / Contratista (opcional)</label>
            <input
              type="text"
              value={apoyoExterno}
              onChange={(e) => setApoyoExterno(e.target.value)}
              placeholder="Ej. TermoAndes S.A."
              className={inputClass}
            />
          </div>
          {tarea && (
            <div>
              <label className={labelClass}>Estado</label>
              <Combobox
                clearable={false}
                options={ESTADOS_TAREA.map((st) => ({
                  value: st,
                  label: ESTADO_TAREA_LABELS[st] || st,
                }))}
                value={estado}
                onChange={(v) => setEstado(v)}
              />
            </div>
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
            className="min-h-10.5 px-5 rounded-xl bg-[#D91E1E] hover:bg-[#b91818] text-white text-sm font-bold flex items-center gap-2 disabled:opacity-60"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            {tarea ? 'Guardar Cambios' : 'Programar Tarea'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
