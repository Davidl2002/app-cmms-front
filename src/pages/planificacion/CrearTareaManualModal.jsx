import { useEffect, useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { getActivosRequest } from '../../api/activos.api';
import { extractApiError } from '../../api/client';
import { createTareaManualRequest } from '../../api/planificacion.api';
import Combobox from '../../components/ui/Combobox';
import GroupedUnitsPicker from '../../components/ui/GroupedUnitsPicker';
import Modal from '../../components/ui/Modal';
import { inputClass, labelClass } from '../../utils/activos';
import { showErrorAlert, showSuccessAlert } from '../../utils/alerts';
import { PRIORIDADES, PRIORIDAD_LABELS } from '../../utils/bitacora';
import { TIPOS_MANTENIMIENTO_TAREA_OPTIONS } from '../../utils/ordenesTrabajo';
import { getTodayIso } from '../../utils/planificacion';

export default function CrearTareaManualModal({ isOpen, onClose, onCreated }) {
  const [activos, setActivos] = useState([]);
  const [loadingActivos, setLoadingActivos] = useState(false);

  const [activoId, setActivoId] = useState('');
  const [areaEquipoTexto, setAreaEquipoTexto] = useState('');
  const [unidadRef, setUnidadRef] = useState('');
  const [cantidadUnidades, setCantidadUnidades] = useState('');
  const [fechaProgramada, setFechaProgramada] = useState(() => getTodayIso());
  const [actividad, setActividad] = useState('');
  const [tiempoEstimadoMin, setTiempoEstimadoMin] = useState('60');
  const [tipoMantenimiento, setTipoMantenimiento] = useState('PREVENTIVO');
  const [prioridad, setPrioridad] = useState('MEDIA');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setActivoId('');
    setAreaEquipoTexto('');
    setUnidadRef('');
    setCantidadUnidades('');
    setFechaProgramada(getTodayIso());
    setActividad('');
    setTiempoEstimadoMin('60');
    setTipoMantenimiento('PREVENTIVO');
    setPrioridad('MEDIA');

    if (activos.length === 0) {
      setLoadingActivos(true);
      getActivosRequest({ page_size: 200 })
        .then((res) => setActivos(res.items || []))
        .catch(() => setActivos([]))
        .finally(() => setLoadingActivos(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const selectedActivo = useMemo(
    () => activos.find((a) => String(a.id) === String(activoId)) || null,
    [activos, activoId]
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!activoId && !areaEquipoTexto.trim()) {
      showErrorAlert('Selecciona un equipo o escribe el área/equipo manual.');
      return;
    }
    if (!actividad.trim() || actividad.trim().length < 3) {
      showErrorAlert('Describe la actividad a realizar (mínimo 3 caracteres).');
      return;
    }

    setSaving(true);
    try {
      await createTareaManualRequest({
        activo_id: activoId ? Number(activoId) : null,
        area_equipo_texto: areaEquipoTexto.trim() || null,
        fecha_programada: fechaProgramada,
        actividad: actividad.trim(),
        tiempo_estimado_min: Math.max(0, Number(tiempoEstimadoMin) || 0),
        tipo_mantenimiento: tipoMantenimiento,
        prioridad: prioridad || 'MEDIA',
        unidad_ref: unidadRef.trim() || null,
        cantidad_unidades: cantidadUnidades ? Number(cantidadUnidades) : null,
      });
      showSuccessAlert('Actividad manual creada en tu lista de tareas.');
      if (onCreated) onCreated();
      onClose();
    } catch (err) {
      showErrorAlert(extractApiError(err, 'No se pudo crear la actividad manual.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Nueva Actividad Manual"
      subtitle="Registra una actividad propia en tu agenda (sin Plan Maestro)."
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Equipo / Activo (opcional)</label>
            <Combobox
              options={activos.map((a) => ({
                value: String(a.id),
                label: `${a.codigo_activo} · ${a.nombre}`,
              }))}
              value={activoId}
              onChange={(v) => {
                setActivoId(v);
                setUnidadRef('');
                setCantidadUnidades('');
              }}
              placeholder={loadingActivos ? 'Cargando equipos...' : 'Buscar equipo...'}
            />
          </div>

          <div>
            <label className={labelClass}>O Área / Equipo manual</label>
            <input
              type="text"
              value={areaEquipoTexto}
              onChange={(e) => setAreaEquipoTexto(e.target.value)}
              placeholder="Ej. Empaque / Línea 2"
              className={inputClass}
            />
          </div>
        </div>

        {selectedActivo?.es_grupo && (
          <GroupedUnitsPicker
            activo={selectedActivo}
            unidadRef={unidadRef}
            cantidadUnidades={cantidadUnidades}
            onChange={({ unidad_ref, cantidad_unidades }) => {
              setUnidadRef(unidad_ref);
              setCantidadUnidades(cantidad_unidades);
            }}
          />
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
          <div>
            <label className={labelClass}>Fecha programada *</label>
            <input
              type="date"
              required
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
              value={tiempoEstimadoMin}
              onChange={(e) => setTiempoEstimadoMin(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <label className={labelClass}>Actividad a realizar *</label>
          <textarea
            rows={3}
            required
            value={actividad}
            onChange={(e) => setActividad(e.target.value)}
            placeholder="Describe la actividad manual a ejecutar..."
            className="w-full px-3 py-2 rounded-xl border border-zinc-300 bg-white text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-[#D91E1E]/25 focus:border-[#D91E1E]"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-zinc-200">
          <button
            type="button"
            onClick={onClose}
            className="min-h-10 px-4 rounded-xl border border-zinc-300 text-sm font-semibold text-zinc-700 hover:bg-zinc-50"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="min-h-10 px-5 rounded-xl bg-[#D91E1E] hover:bg-[#b91818] text-white text-sm font-bold inline-flex items-center gap-2 disabled:opacity-50"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            Crear Actividad
          </button>
        </div>
      </form>
    </Modal>
  );
}
