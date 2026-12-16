import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { extractApiError } from '../../api/client';
import { createActivoRequest, updateActivoRequest } from '../../api/activos.api';
import Combobox from '../../components/ui/Combobox';
import Modal from '../../components/ui/Modal';
import {
  CRITICIDADES,
  CRITICIDAD_LABELS,
  ESTADOS_ACTIVO,
  inputClass,
  labelClass,
} from '../../utils/activos';

const EMPTY = {
  codigo_activo: '',
  nombre: '',
  tipo_activo: 'EQUIPO',
  categoria_codigo: '',
  ubicacion_codigo: '',
  marca: '',
  modelo: '',
  serie: '',
  estado: 'OPERATIVO',
  criticidad: 'B',
  es_grupo: false,
  cantidad_total: 1,
};

const nullIfEmpty = (v) => (v === '' || v === undefined ? null : v);

export default function ActivoFormModal({
  isOpen,
  onClose,
  activo,
  ubicaciones,
  categorias,
  onSaved,
}) {
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setForm(
      activo
        ? {
            codigo_activo: activo.codigo_activo || '',
            nombre: activo.nombre || '',
            tipo_activo: activo.tipo_activo || 'EQUIPO',
            categoria_codigo: activo.categoria_codigo || '',
            ubicacion_codigo: activo.ubicacion_codigo || '',
            marca: activo.marca || '',
            modelo: activo.modelo || '',
            serie: activo.serie || '',
            estado: activo.estado,
            criticidad: activo.criticidad,
            es_grupo: activo.es_grupo,
            cantidad_total: activo.cantidad_total,
          }
        : EMPTY
    );
  }, [isOpen, activo]);

  const set = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        ...(activo ? { codigo_activo: form.codigo_activo.trim() } : {}),
        nombre: form.nombre.trim(),
        tipo_activo: form.tipo_activo.trim() || 'EQUIPO',
        categoria_codigo: nullIfEmpty(form.categoria_codigo),
        ubicacion_codigo: nullIfEmpty(form.ubicacion_codigo),
        marca: nullIfEmpty(form.marca.trim()),
        modelo: nullIfEmpty(form.modelo.trim()),
        serie: nullIfEmpty(form.serie.trim()),
        estado: form.estado,
        criticidad: form.criticidad,
        es_grupo: form.es_grupo,
        cantidad_total: form.es_grupo ? Number(form.cantidad_total) || 1 : 1,
      };
        if (activo) {
        const updated = await updateActivoRequest(activo.id, payload);
        onSaved(`Activo ${updated.codigo_activo} actualizado correctamente.`);
      } else {
        const created = await createActivoRequest(payload);
        onSaved(`Activo ${created.codigo_activo} creado automáticamente.`);
      }
      onClose();
    } catch (err) {
      setError(extractApiError(err, 'No se pudo guardar el activo.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={activo ? `Editar ${activo.codigo_activo}` : 'Nuevo Activo'}
      subtitle="Equipos individuales o grupos de unidades (ej. Coches de Secado)."
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={labelClass}>Código</label>
            {activo ? (
              <input
                required
                value={form.codigo_activo}
                onChange={(e) => set('codigo_activo', e.target.value.toUpperCase())}
                className={`${inputClass} font-mono`}
              />
            ) : (
              <div className="min-h-11 px-3.5 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 flex items-center text-xs font-mono font-bold text-zinc-500">
                Autonumérico (AF-{form.categoria_codigo || 'EQ'}-••••)
              </div>
            )}
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass}>Nombre *</label>
            <input
              required
              value={form.nombre}
              onChange={(e) => set('nombre', e.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={labelClass}>Tipo de activo</label>
            <input
              value={form.tipo_activo}
              onChange={(e) => set('tipo_activo', e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Categoría</label>
            <Combobox
              placeholder="— Sin categoría —"
              value={form.categoria_codigo}
              onChange={(v) => set('categoria_codigo', v)}
              options={categorias.map((c) => ({ value: c.codigo, label: `${c.codigo} · ${c.nombre}` }))}
            />
          </div>
          <div>
            <label className={labelClass}>Ubicación</label>
            <Combobox
              placeholder="— Sin ubicación —"
              value={form.ubicacion_codigo}
              onChange={(v) => set('ubicacion_codigo', v)}
              options={ubicaciones.map((u) => ({ value: u.codigo, label: `${u.codigo} · ${u.nombre}` }))}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={labelClass}>Marca</label>
            <input value={form.marca} onChange={(e) => set('marca', e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Modelo</label>
            <input value={form.modelo} onChange={(e) => set('modelo', e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Serie</label>
            <input value={form.serie} onChange={(e) => set('serie', e.target.value)} className={inputClass} />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Estado operativo</label>
            <select value={form.estado} onChange={(e) => set('estado', e.target.value)} className={inputClass}>
              {ESTADOS_ACTIVO.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>Criticidad</label>
            <select value={form.criticidad} onChange={(e) => set('criticidad', e.target.value)} className={inputClass}>
              {CRITICIDADES.map((c) => (
                <option key={c} value={c}>{CRITICIDAD_LABELS[c]}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200 space-y-3">
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={form.es_grupo}
              onChange={(e) => set('es_grupo', e.target.checked)}
              className="w-4.5 h-4.5 accent-[#D91E1E]"
            />
            <span className="text-sm font-bold text-zinc-800">
              Activo agrupado (conjunto de unidades idénticas)
            </span>
          </label>
          {form.es_grupo && (
            <div className="max-w-xs">
              <label className={labelClass}>Cantidad total de unidades</label>
              <input
                type="number"
                min={1}
                value={form.cantidad_total}
                onChange={(e) => set('cantidad_total', e.target.value)}
                className={inputClass}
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
            {activo ? 'Guardar Cambios' : 'Crear Activo'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
