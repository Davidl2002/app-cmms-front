import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { extractApiError } from '../../api/client';
import { createPlanMaestroRequest, updatePlanMaestroRequest } from '../../api/activos.api';
import Combobox from '../../components/ui/Combobox';
import Modal from '../../components/ui/Modal';
import {
  ESPECIALIDADES_PM,
  FRECUENCIAS,
  TIPOS_MANTENIMIENTO,
  cleanGrupoOt,
  inputClass,
  labelClass,
} from '../../utils/activos';

const EMPTY = {
  codigo_tarea: '',
  activo_id: '',
  actividad: '',
  tipo_mantenimiento: 'PREVENTIVO',
  especialidad: '',
  area_responsable: '',
  numero_tecnicos: 1,
  tiempo_estimado_min: 30,
  frecuencia: 'SEMANAL',
  codigo_frecuencia: '',
  fecha_primer_vencimiento: '',
  tolerancia_dias: 0,
  requiere_equipo_parado: false,
  grupo_ot: '',
  estado: 'VALIDADO',
};

const nullIfEmpty = (v) => (v === '' || v === undefined || v === null ? null : v);

export default function PlanMaestroFormModal({ isOpen, onClose, tarea, activos, defaultActivoId, onSaved }) {
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (tarea) {
      setForm({
        codigo_tarea: tarea.codigo_tarea,
        activo_id: tarea.activo_id,
        actividad: tarea.actividad,
        tipo_mantenimiento: tarea.tipo_mantenimiento,
        especialidad: tarea.especialidad || '',
        area_responsable: tarea.area_responsable || '',
        numero_tecnicos: tarea.numero_tecnicos,
        tiempo_estimado_min: tarea.tiempo_estimado_min,
        frecuencia: tarea.frecuencia,
        codigo_frecuencia: tarea.codigo_frecuencia || '',
        fecha_primer_vencimiento: tarea.fecha_primer_vencimiento || '',
        tolerancia_dias: tarea.tolerancia_dias ?? 0,
        requiere_equipo_parado: tarea.requiere_equipo_parado,
        grupo_ot: cleanGrupoOt(tarea.grupo_ot) || '',
        estado: tarea.estado,
      });
    } else {
      setForm({ ...EMPTY, activo_id: defaultActivoId || '' });
    }
  }, [isOpen, tarea, defaultActivoId]);

  const set = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.activo_id) {
      setError('Selecciona un activo.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...(tarea ? { codigo_tarea: form.codigo_tarea.trim() } : {}),
        activo_id: Number(form.activo_id),
        actividad: form.actividad.trim(),
        tipo_mantenimiento: form.tipo_mantenimiento,
        especialidad: nullIfEmpty(form.especialidad),
        area_responsable: nullIfEmpty(form.area_responsable.trim()),
        numero_tecnicos: Number(form.numero_tecnicos) || 1,
        tiempo_estimado_min: Number(form.tiempo_estimado_min) || 0,
        frecuencia: form.frecuencia.trim(),
        codigo_frecuencia: nullIfEmpty(form.codigo_frecuencia.trim()),
        fecha_primer_vencimiento: nullIfEmpty(form.fecha_primer_vencimiento),
        tolerancia_dias: Number(form.tolerancia_dias) || 0,
        requiere_equipo_parado: form.requiere_equipo_parado,
        grupo_ot: nullIfEmpty(form.grupo_ot.trim()),
        estado: form.estado.trim() || 'VALIDADO',
      };
      if (tarea) {
        const updated = await updatePlanMaestroRequest(tarea.id, payload);
        onSaved(`Tarea ${updated.codigo_tarea} actualizada.`);
      } else {
        const created = await createPlanMaestroRequest(payload);
        onSaved(`Tarea ${created.codigo_tarea} creada con código automático.`);
      }
      onClose();
    } catch (err) {
      setError(extractApiError(err, 'No se pudo guardar la tarea.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={tarea ? `Editar ${tarea.codigo_tarea}` : 'Nueva Tarea del Plan Maestro'}
      subtitle="Define actividad preventiva, frecuencia y agrupación en OT."
      maxWidth="max-w-3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs">{error}</div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={labelClass}>Código tarea</label>
            {tarea ? (
              <input
                required
                value={form.codigo_tarea}
                onChange={(e) => set('codigo_tarea', e.target.value.toUpperCase())}
                className={`${inputClass} font-mono`}
              />
            ) : (
              <div className="min-h-11 px-3.5 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 flex items-center text-xs font-mono font-bold text-zinc-500">
                Autonumérico (PM-•••)
              </div>
            )}
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass}>Activo *</label>
            <Combobox
              placeholder="— Buscar o seleccionar activo —"
              clearable={false}
              value={form.activo_id}
              onChange={(v) => set('activo_id', v)}
              options={activos.map((a) => ({ value: a.id, label: `${a.codigo_activo} · ${a.nombre}` }))}
            />
          </div>
        </div>

        <div>
          <label className={labelClass}>Actividad *</label>
          <textarea
            required
            rows={3}
            value={form.actividad}
            onChange={(e) => set('actividad', e.target.value)}
            className={`${inputClass} py-2.5`}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={labelClass}>Tipo de mantenimiento</label>
            <select value={form.tipo_mantenimiento} onChange={(e) => set('tipo_mantenimiento', e.target.value)} className={inputClass}>
              {TIPOS_MANTENIMIENTO.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>Especialidad</label>
            <Combobox
              placeholder="— Sin definir —"
              value={form.especialidad}
              onChange={(v) => set('especialidad', v)}
              options={ESPECIALIDADES_PM.map((t) => ({ value: t, label: t }))}
            />
          </div>
          <div>
            <label className={labelClass}>Área responsable</label>
            <input value={form.area_responsable} onChange={(e) => set('area_responsable', e.target.value)} placeholder="PRODUCCIÓN" className={inputClass} />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={labelClass}>Frecuencia *</label>
            <input
              required
              list="frecuencias-list"
              value={form.frecuencia}
              onChange={(e) => set('frecuencia', e.target.value.toUpperCase())}
              className={inputClass}
            />
            <datalist id="frecuencias-list">
              {FRECUENCIAS.map((f) => (
                <option key={f} value={f} />
              ))}
            </datalist>
          </div>
          <div>
            <label className={labelClass}>Código frecuencia</label>
            <input value={form.codigo_frecuencia} onChange={(e) => set('codigo_frecuencia', e.target.value.toUpperCase())} placeholder="S01" className={`${inputClass} font-mono`} />
          </div>
          <div>
            <label className={labelClass}>Grupo OT</label>
            <input value={form.grupo_ot} onChange={(e) => set('grupo_ot', e.target.value.toUpperCase())} placeholder="GA-001" className={`${inputClass} font-mono`} />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className={labelClass}>N° técnicos</label>
            <input type="number" min={1} value={form.numero_tecnicos} onChange={(e) => set('numero_tecnicos', e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Tiempo est. (min)</label>
            <input type="number" min={0} value={form.tiempo_estimado_min} onChange={(e) => set('tiempo_estimado_min', e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Tolerancia (días)</label>
            <input type="number" min={0} value={form.tolerancia_dias} onChange={(e) => set('tolerancia_dias', e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Primer vencimiento</label>
            <input type="date" value={form.fecha_primer_vencimiento} onChange={(e) => set('fecha_primer_vencimiento', e.target.value)} className={inputClass} />
          </div>
        </div>

        <label className="flex items-center gap-2.5 cursor-pointer p-3 rounded-xl bg-zinc-50 border border-zinc-200">
          <input
            type="checkbox"
            checked={form.requiere_equipo_parado}
            onChange={(e) => set('requiere_equipo_parado', e.target.checked)}
            className="w-4.5 h-4.5 accent-[#D91E1E]"
          />
          <span className="text-sm font-bold text-zinc-800">Requiere equipo parado</span>
        </label>

        <div className="flex justify-end gap-2.5 pt-3 border-t border-zinc-200">
          <button type="button" onClick={onClose} className="min-h-10.5 px-4 rounded-xl border border-zinc-300 text-sm font-semibold text-zinc-700 hover:bg-zinc-50">
            Cancelar
          </button>
          <button type="submit" disabled={saving} className="min-h-10.5 px-5 rounded-xl bg-[#D91E1E] hover:bg-[#b91818] text-white text-sm font-bold flex items-center gap-2 disabled:opacity-60">
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            {tarea ? 'Guardar Cambios' : 'Crear Tarea'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
