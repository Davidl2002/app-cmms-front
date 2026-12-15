import { useEffect, useMemo, useState } from 'react';
import { Layers, Loader2 } from 'lucide-react';
import { extractApiError } from '../../api/client';
import {
  createTareaEnSemanaRequest,
  updateTareaRequest,
} from '../../api/planificacion.api';
import Combobox, { MultiCombobox } from '../../components/ui/Combobox';
import Modal from '../../components/ui/Modal';
import { FRECUENCIAS, inputClass, labelClass } from '../../utils/activos';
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
}) {
  const [modo, setModo] = useState('plan_maestro'); // 'plan_maestro' | 'manual'
  const [planMaestroId, setPlanMaestroId] = useState('');
  const [activoId, setActivoId] = useState('');
  const [areaEquipoTexto, setAreaEquipoTexto] = useState('');
  const [fechaProgramada, setFechaProgramada] = useState('');
  const [actividad, setActividad] = useState('');
  const [tiempoEst, setTiempoEst] = useState(60);
  const [frecuencia, setFrecuencia] = useState('');
  const [estado, setEstado] = useState('PENDIENTE');
  const [unidadRef, setUnidadRef] = useState('');
  const [cantidadUnidades, setCantidadUnidades] = useState('');
  const [apoyoExterno, setApoyoExterno] = useState('');
  const [responsableIds, setResponsableIds] = useState([]);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (tarea) {
      setModo(tarea.plan_maestro_id ? 'plan_maestro' : 'manual');
      setPlanMaestroId(tarea.plan_maestro_id || '');
      setActivoId(tarea.activo_id || '');
      setAreaEquipoTexto(tarea.area_equipo_texto || '');
      setFechaProgramada(tarea.fecha_programada || semana?.fecha_inicio || '');
      setActividad(tarea.actividad || '');
      setTiempoEst(tarea.tiempo_estimado_min ?? 60);
      setFrecuencia(tarea.frecuencia || '');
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
      setFrecuencia('');
      setEstado('PENDIENTE');
      setUnidadRef('');
      setCantidadUnidades('');
      setApoyoExterno('');
      setResponsableIds([]);
    }
  }, [isOpen, tarea, defaultFecha, semana]);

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

  const tecnicoOptions = useMemo(
    () =>
      tecnicos.map((t) => ({
        value: t.id,
        chip: t.codigo_tecnico ? `${t.codigo_tecnico} · ${t.nombre_completo}` : t.nombre_completo,
        label: `${t.codigo_tecnico ? `[${t.codigo_tecnico}] ` : ''}${t.nombre_completo}${
          t.especialidad ? ` (${t.especialidad})` : ''
        }`,
        search: `${t.especialidad || ''}`,
      })),
    [tecnicos]
  );

  const handleSelectPlanMaestro = (pmId) => {
    setPlanMaestroId(pmId);
    const pm = planMaestro.find((p) => String(p.id) === String(pmId));
    if (pm) {
      setActivoId(pm.activo_id);
      setActividad(pm.actividad);
      setTiempoEst(pm.tiempo_estimado_min > 0 ? pm.tiempo_estimado_min : 60);
      setFrecuencia(pm.frecuencia || '');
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

    setSaving(true);
    try {
      const payload = {
        plan_maestro_id: modo === 'plan_maestro' && planMaestroId ? Number(planMaestroId) : null,
        activo_id: activoId ? Number(activoId) : null,
        area_equipo_texto: activoId ? null : areaEquipoTexto.trim() || null,
        fecha_programada: fechaProgramada,
        actividad: actividad.trim(),
        tiempo_estimado_min: Number(tiempoEst) || 60,
        frecuencia: frecuencia.trim() ? frecuencia.trim().toUpperCase() : null,
        estado,
        unidad_ref: unidadRef.trim() || null,
        cantidad_unidades: cantidadUnidades !== '' ? Number(cantidadUnidades) : null,
        apoyo_externo: apoyoExterno.trim() || null,
        responsable_ids: responsableIds.map(Number),
      };

      if (tarea) {
        await updateTareaRequest(tarea.id, payload);
        onSaved('Tarea planificada actualizada y notificada.');
      } else {
        await createTareaEnSemanaRequest(semana.id, payload);
        onSaved('Tarea programada en la semana y notificada en tiempo real.');
      }
      onClose();
    } catch (err) {
      setError(extractApiError(err, 'No se pudo guardar la tarea planificada.'));
    } finally {
      setSaving(false);
    }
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
        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs">
            {error}
          </div>
        )}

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

        {/* Bloque contextual para activos agrupados (ej. Coches de Secado) */}
        {selectedActivo?.es_grupo && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-extrabold text-amber-900">
              <Layers className="w-4 h-4 text-amber-700" />
              <span>
                Activo Agrupado: {selectedActivo.nombre} ({selectedActivo.cantidad_total} unidades totales)
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>Unidad puntual o lote intervenido</label>
                <input
                  type="text"
                  value={unidadRef}
                  onChange={(e) => setUnidadRef(e.target.value)}
                  placeholder="Ej. Coches #01 al #20"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>
                  Cantidad de unidades (máx. {selectedActivo.cantidad_total})
                </label>
                <input
                  type="number"
                  min={1}
                  max={selectedActivo.cantidad_total}
                  value={cantidadUnidades}
                  onChange={(e) => setCantidadUnidades(e.target.value)}
                  placeholder="Ej. 20"
                  className={inputClass}
                />
              </div>
            </div>
          </div>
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
            <label className={labelClass}>Frecuencia</label>
            <Combobox
              options={FRECUENCIAS.map((f) => ({ value: f, label: f }))}
              value={frecuencia}
              onChange={(v) => setFrecuencia(v)}
              placeholder="Opcional..."
            />
          </div>
        </div>

        <div>
          <label className={labelClass}>Técnicos responsables (N:M — notifica en tiempo real)</label>
          <MultiCombobox
            options={tecnicoOptions}
            value={responsableIds}
            onChange={setResponsableIds}
            placeholder="Buscar y seleccionar uno o varios técnicos..."
          />
        </div>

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
