import { useEffect, useMemo, useState } from 'react';
import { Camera, Loader2 } from 'lucide-react';
import {
  createBitacoraRequest,
  updateBitacoraRequest,
  uploadBitacoraEvidenciaRequest,
} from '../../api/bitacora.api';
import { extractApiError } from '../../api/client';
import Combobox, { MultiCombobox } from '../../components/ui/Combobox';
import GroupedUnitsPicker from '../../components/ui/GroupedUnitsPicker';
import Modal from '../../components/ui/Modal';
import PhotoSourcePicker from '../../components/ui/PhotoSourcePicker';
import { confirmAppAction, showErrorAlert } from '../../utils/alerts';
import { inputClass, labelClass } from '../../utils/activos';
import { PRIORIDADES, PRIORIDAD_LABELS } from '../../utils/bitacora';
import {
  compressEvidenceImage,
  formatResponsableLabel,
  TIPOS_MANTENIMIENTO,
} from '../../utils/ordenesTrabajo';
import { ESTADOS_TAREA, ESTADO_TAREA_LABELS, getTodayIso } from '../../utils/planificacion';

export default function BitacoraFormModal({
  isOpen,
  onClose,
  registro,
  activos = [],
  tecnicos = [],
  currentUser,
  onSaved,
}) {
  const [activoId, setActivoId] = useState('');
  const [equipoTexto, setEquipoTexto] = useState('');
  const [unidadRef, setUnidadRef] = useState('');
  const [cantidadUnidades, setCantidadUnidades] = useState('');
  const [descripcionHallazgo, setDescripcionHallazgo] = useState('');
  const [actividadRealizada, setActividadRealizada] = useState('');
  const [tipoMtto, setTipoMtto] = useState('CORRECTIVO');
  const [prioridad, setPrioridad] = useState('MEDIA');
  const [estado, setEstado] = useState('COMPLETADA');
  const [fechaInicio, setFechaInicio] = useState(getTodayIso());
  const [fechaFin, setFechaFin] = useState('');
  const [tiempoEmpleadoMin, setTiempoEmpleadoMin] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [responsableIds, setResponsableIds] = useState([]);
  const [initialPhoto, setInitialPhoto] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (registro) {
      setActivoId(registro.activo_id || '');
      setEquipoTexto(registro.equipo_texto || '');
      setUnidadRef(registro.unidad_ref || '');
      setCantidadUnidades('');
      setDescripcionHallazgo(registro.descripcion_hallazgo || '');
      setActividadRealizada(registro.actividad_realizada || '');
      setTipoMtto(registro.tipo_mantenimiento || 'CORRECTIVO');
      setPrioridad(registro.prioridad || 'MEDIA');
      setEstado(registro.estado || 'COMPLETADA');
      setFechaInicio(registro.fecha_inicio || getTodayIso());
      setFechaFin(registro.fecha_fin || '');
      setTiempoEmpleadoMin(registro.tiempo_empleado_min ?? '');
      setObservaciones(registro.observaciones || '');
      setResponsableIds((registro.responsables || []).map((r) => r.id));
    } else {
      setActivoId('');
      setEquipoTexto('');
      setUnidadRef('');
      setCantidadUnidades('');
      setDescripcionHallazgo('');
      setActividadRealizada('');
      setTipoMtto('CORRECTIVO');
      setPrioridad('MEDIA');
      setEstado('EN_PROCESO');
      setFechaInicio(getTodayIso());
      setFechaFin('');
      setTiempoEmpleadoMin('');
      setObservaciones('');
      setResponsableIds(currentUser?.rol === 'TECNICO' ? [currentUser.id] : []);
      setInitialPhoto(null);
    }
  }, [isOpen, registro, currentUser]);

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

  const tecnicoOptions = useMemo(
    () =>
      tecnicos.map((t) => ({
        value: t.id,
        chip: formatResponsableLabel(t),
        label: formatResponsableLabel(t),
        search: `${t.codigo_tecnico || ''} ${t.nombre_completo} ${t.especialidad || ''}`,
      })),
    [tecnicos]
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!activoId && !equipoTexto.trim()) {
      showErrorAlert('Selecciona un equipo del catálogo o escribe el nombre del equipo/área.');
      return;
    }
    if (actividadRealizada.trim().length < 3) {
      showErrorAlert('Describe la actividad realizada (mínimo 3 caracteres).');
      return;
    }

    if (!registro && estado === 'COMPLETADA' && !initialPhoto) {
      showErrorAlert(
        'Si marcas el registro como Completada, debes subir o tomar por lo menos una fotografía.'
      );
      return;
    }
    if (
      registro &&
      estado === 'COMPLETADA' &&
      !initialPhoto &&
      (registro.evidencias?.length || registro.total_evidencias || 0) === 0
    ) {
      showErrorAlert(
        'Debes subir o tomar por lo menos una fotografía antes de marcar el registro como Completada.'
      );
      return;
    }

    if (registro) {
      const ok = await confirmAppAction({
        title: 'Actualizar registro de bitácora',
        message: '¿Confirmas guardar los cambios en este registro de bitácora?',
        confirmLabel: 'Sí, actualizar',
        tone: 'primary',
      });
      if (!ok) return;
    }

    setSaving(true);
    try {
      const payload = {
        activo_id: activoId ? Number(activoId) : null,
        equipo_texto: activoId ? null : equipoTexto.trim() || null,
        unidad_ref: unidadRef.trim() || null,
        descripcion_hallazgo: descripcionHallazgo.trim() || null,
        actividad_realizada: actividadRealizada.trim(),
        tipo_mantenimiento: tipoMtto,
        prioridad,
        estado,
        fecha_inicio: fechaInicio || getTodayIso(),
        fecha_fin: fechaFin || null,
        tiempo_empleado_min: tiempoEmpleadoMin !== '' ? Number(tiempoEmpleadoMin) : null,
        observaciones: observaciones.trim() || null,
        responsable_ids: responsableIds.map(Number),
      };

      let saved;
      if (registro) {
        if (initialPhoto) {
          let fileToUpload = initialPhoto;
          try {
            fileToUpload = await compressEvidenceImage(initialPhoto);
          } catch {
            fileToUpload = initialPhoto;
          }
          const fd = new FormData();
          fd.append('archivo', fileToUpload);
          await uploadBitacoraEvidenciaRequest(registro.id, fd);
        }
        saved = await updateBitacoraRequest(registro.id, payload);
        onSaved(saved, 'Registro de bitácora actualizado.');
      } else {
        const createPayload = initialPhoto && estado === 'COMPLETADA'
          ? { ...payload, estado: 'EN_PROCESO' }
          : payload;
        saved = await createBitacoraRequest(createPayload);
        if (initialPhoto) {
          let fileToUpload = initialPhoto;
          try {
            fileToUpload = await compressEvidenceImage(initialPhoto);
          } catch {
            fileToUpload = initialPhoto;
          }
          const fd = new FormData();
          fd.append('archivo', fileToUpload);
          await uploadBitacoraEvidenciaRequest(saved.id, fd);
          if (estado === 'COMPLETADA') {
            saved = await updateBitacoraRequest(saved.id, { estado: 'COMPLETADA' });
          }
        }
        onSaved(saved, 'Hallazgo registrado en la Bitácora (RM-BTM-01).');
      }
      onClose();
    } catch (err) {
      showErrorAlert(extractApiError(err, 'No se pudo guardar el registro de bitácora.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={registro ? `Editar Bitácora #${registro.id}` : 'Nuevo Registro en Bitácora (RM-BTM-01)'}
      subtitle="Registro rápido de hallazgos diarios, emergencias o trabajos no planificados."
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Equipo / Activo del catálogo</label>
            <Combobox
              options={activoOptions}
              value={activoId}
              onChange={(v) => {
                setActivoId(v);
                setUnidadRef('');
                setCantidadUnidades('');
              }}
              placeholder="Buscar por código o nombre..."
            />
          </div>
          <div>
            <label className={labelClass}>O equipo / área texto libre</label>
            <input
              type="text"
              disabled={Boolean(activoId)}
              value={equipoTexto}
              onChange={(e) => setEquipoTexto(e.target.value)}
              placeholder={activoId ? 'Cubierto por activo seleccionado' : 'Ej. Pasillo Empaque'}
              className={`${inputClass} disabled:bg-zinc-100`}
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

        <div>
          <label className={labelClass}>Descripción del hallazgo / falla (opcional)</label>
          <textarea
            rows={2}
            value={descripcionHallazgo}
            onChange={(e) => setDescripcionHallazgo(e.target.value)}
            placeholder="Ej. Fuga leve en sello mecánico, ruido anormal en rodamiento..."
            className={`${inputClass} py-2`}
          />
        </div>

        <div>
          <label className={labelClass}>Actividad realizada / Solución aplicada *</label>
          <textarea
            required
            rows={2}
            value={actividadRealizada}
            onChange={(e) => setActividadRealizada(e.target.value)}
            placeholder="Describe la intervención ejecutada..."
            className={`${inputClass} py-2`}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={labelClass}>Tipo de mantenimiento</label>
            <Combobox
              clearable={false}
              options={TIPOS_MANTENIMIENTO.map((t) => ({ value: t, label: t }))}
              value={tipoMtto}
              onChange={(v) => v && setTipoMtto(v)}
            />
          </div>
          <div>
            <label className={labelClass}>Prioridad</label>
            <Combobox
              clearable={false}
              options={PRIORIDADES.map((p) => ({
                value: p,
                label: PRIORIDAD_LABELS[p] || p,
              }))}
              value={prioridad}
              onChange={(v) => v && setPrioridad(v)}
            />
          </div>
          <div>
            <label className={labelClass}>Estado</label>
            <Combobox
              clearable={false}
              options={ESTADOS_TAREA.map((st) => ({
                value: st,
                label: ESTADO_TAREA_LABELS[st] || st,
              }))}
              value={estado}
              onChange={(v) => v && setEstado(v)}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={labelClass}>Fecha inicio *</label>
            <input
              type="date"
              required
              value={fechaInicio}
              onChange={(e) => setFechaInicio(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Fecha fin (opcional)</label>
            <input
              type="date"
              value={fechaFin}
              onChange={(e) => setFechaFin(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Tiempo empleado (min)</label>
            <input
              type="number"
              min={0}
              value={tiempoEmpleadoMin}
              onChange={(e) => setTiempoEmpleadoMin(e.target.value)}
              placeholder="Ej. 35"
              className={inputClass}
            />
          </div>
        </div>

        {tecnicos.length > 0 && (
          <div>
            <label className={labelClass}>Responsables participantes (N:M)</label>
            <MultiCombobox
              options={tecnicoOptions}
              value={responsableIds}
              onChange={setResponsableIds}
              placeholder="Buscar técnicos o jefe de mantenimiento..."
            />
          </div>
        )}

        <div>
          <label className={labelClass}>Observaciones adicionales (opcional)</label>
          <input
            type="text"
            value={observaciones}
            onChange={(e) => setObservaciones(e.target.value)}
            placeholder="Repuestos usados, recomendaciones, seguimiento..."
            className={inputClass}
          />
        </div>

        <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 space-y-2">
          <label className={labelClass}>
            Fotografía de evidencia{' '}
            {estado === 'COMPLETADA' &&
            (registro?.evidencias?.length || registro?.total_evidencias || 0) === 0
              ? '(obligatoria para completar) *'
              : '(opcional / agregar otra)'}
          </label>
          <PhotoSourcePicker
            label={initialPhoto ? `Foto lista: ${initialPhoto.name}` : 'Tomar foto / Subir imagen'}
            onFileSelected={(file) => setInitialPhoto(file)}
          />
          {initialPhoto && (
            <p className="text-[11px] font-bold text-emerald-700 inline-flex items-center gap-1">
              <Camera className="w-3.5 h-3.5" /> Lista para subir: {initialPhoto.name}
            </p>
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
            {registro ? 'Guardar Cambios' : 'Registrar en Bitácora'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
