import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Clock, Edit3, Loader2, Plus, PowerOff, RefreshCw, Search, Trash2, X } from 'lucide-react';
import {
  deletePlanMaestroRequest,
  getActivosRequest,
  getGruposOtRequest,
  getPlanMaestroRequest,
} from '../../api/activos.api';
import { extractApiError } from '../../api/client';
import Pagination from '../../components/ui/Pagination';
import {
  ESPECIALIDADES_PM,
  FRECUENCIAS,
  cleanGrupoOt,
  inputClass,
} from '../../utils/activos';
import PlanMaestroFormModal from './PlanMaestroFormModal';

const PAGE_SIZE = 20;

export default function PlanMaestroTab({ canEdit, activoFilter, onClearActivoFilter, onFeedback }) {
  const [data, setData] = useState({ items: [], total: 0, total_pages: 0 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [q, setQ] = useState('');
  const [especialidad, setEspecialidad] = useState('');
  const [frecuencia, setFrecuencia] = useState('');
  const [grupoOt, setGrupoOt] = useState('');

  const [grupos, setGrupos] = useState([]);
  const [activosOpciones, setActivosOpciones] = useState([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  // Opciones para selector de activo y grupos OT
  useEffect(() => {
    getActivosRequest({ page: 1, page_size: 200 })
      .then((res) => setActivosOpciones(res.items))
      .catch(() => {});
  }, []);

  useEffect(() => {
    getGruposOtRequest(activoFilter ? { activo_id: activoFilter.id } : {})
      .then(setGrupos)
      .catch(() => setGrupos([]));
  }, [activoFilter]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getPlanMaestroRequest({
        page,
        page_size: PAGE_SIZE,
        q: q.trim(),
        activo_id: activoFilter?.id,
        especialidad,
        frecuencia,
        grupo_ot: grupoOt,
      });
      setData(res);
    } catch (err) {
      setError(extractApiError(err, 'No se pudo cargar el Plan Maestro.'));
    } finally {
      setLoading(false);
    }
  }, [page, q, activoFilter, especialidad, frecuencia, grupoOt]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  const resetPageAnd = (setter) => (value) => {
    setPage(1);
    setter(value);
  };

  const handleDelete = async (t) => {
    if (!window.confirm(`¿Eliminar la tarea ${t.codigo_tarea}?`)) return;
    try {
      await deletePlanMaestroRequest(t.id);
      onFeedback('Tarea eliminada del Plan Maestro.');
      load();
    } catch (err) {
      setError(extractApiError(err, 'No se pudo eliminar la tarea.'));
    }
  };

  return (
    <div className="space-y-4">
      {activoFilter && (
        <div className="p-3 rounded-xl bg-[#F8B028]/15 border border-[#F8B028]/60 flex items-center justify-between gap-3 text-sm">
          <span className="text-amber-900">
            Mostrando tareas de <b>{activoFilter.codigo_activo}</b> · {activoFilter.nombre}
          </span>
          <button
            type="button"
            onClick={onClearActivoFilter}
            className="inline-flex items-center gap-1 text-xs font-bold text-amber-900 hover:underline"
          >
            <X className="w-3.5 h-3.5" /> Quitar filtro
          </button>
        </div>
      )}

      <div className="bg-white p-4 rounded-2xl border border-zinc-200 shadow-xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-5 relative">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={q}
              onChange={(e) => resetPageAnd(setQ)(e.target.value)}
              placeholder="Buscar código, actividad, grupo OT o equipo..."
              className={`${inputClass} pl-10`}
            />
          </div>
          <div className="sm:col-span-2">
            <select value={especialidad} onChange={(e) => resetPageAnd(setEspecialidad)(e.target.value)} className={inputClass}>
              <option value="">Especialidad</option>
              {ESPECIALIDADES_PM.map((e) => (
                <option key={e} value={e}>{e}</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <select value={frecuencia} onChange={(e) => resetPageAnd(setFrecuencia)(e.target.value)} className={inputClass}>
              <option value="">Frecuencia</option>
              {FRECUENCIAS.map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-3">
            <select value={grupoOt} onChange={(e) => resetPageAnd(setGrupoOt)(e.target.value)} className={inputClass}>
              <option value="">Grupo OT</option>
              {[...new Set(grupos.map((g) => g.grupo_ot))].map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex gap-2 justify-end">
          <button type="button" onClick={load} title="Recargar" className="min-h-11 px-3.5 rounded-xl border border-zinc-300 hover:bg-zinc-50 text-zinc-600">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setModalOpen(true);
              }}
              className="min-h-11 px-4 rounded-xl bg-[#D91E1E] hover:bg-[#b91818] text-white text-sm font-bold inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" /> Nueva Tarea
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 flex items-center gap-2.5 text-sm">
          <AlertCircle className="w-5 h-5 text-[#D91E1E] shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && data.items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-zinc-200 p-10 flex flex-col items-center gap-3 text-zinc-500">
          <Loader2 className="w-7 h-7 animate-spin text-[#D91E1E]" />
          <span className="text-sm font-medium">Cargando Plan Maestro...</span>
        </div>
      ) : data.items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-zinc-200 p-10 text-center text-sm text-zinc-500">
          No hay tareas del Plan Maestro con los filtros seleccionados.
        </div>
      ) : (
        <>
          <div className="space-y-3">
            {data.items.map((t) => {
              const grupo = cleanGrupoOt(t.grupo_ot);
              return (
                <div key={t.id} className="bg-white rounded-2xl border border-zinc-200 p-4 shadow-xs hover:border-[#D91E1E]/50 transition-colors">
                  <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
                    <div className="min-w-0 space-y-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 rounded-md bg-zinc-900 text-[#F8B028] text-[11px] font-mono font-extrabold">
                          {t.codigo_tarea}
                        </span>
                        {grupo && (
                          <span className="px-2 py-0.5 rounded-md bg-red-50 text-[#D91E1E] border border-red-200 text-[11px] font-mono font-bold">
                            {grupo}
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-700 text-[11px] font-bold">
                          {t.frecuencia}
                        </span>
                        {t.especialidad && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold">
                            {t.especialidad}
                          </span>
                        )}
                        {t.requiere_equipo_parado && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-600 text-white text-[11px] font-bold">
                            <PowerOff className="w-3 h-3" /> Equipo parado
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-semibold text-zinc-900 leading-snug">{t.actividad}</p>
                      <p className="text-xs text-zinc-500">
                        <span className="font-mono font-bold text-zinc-700">{t.activo?.codigo_activo}</span> ·{' '}
                        {t.activo?.nombre}
                        {t.activo?.es_grupo && ` (grupo × ${t.activo.cantidad_total})`}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 lg:flex-col lg:items-end shrink-0">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-600">
                        <Clock className="w-3.5 h-3.5 text-[#D91E1E]" />
                        {t.tiempo_estimado_min} min · {t.numero_tecnicos} téc.
                      </span>
                      {canEdit && (
                        <div className="flex gap-1.5 ml-auto lg:ml-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditing(t);
                              setModalOpen(true);
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-zinc-200 hover:bg-zinc-100 text-xs font-semibold text-zinc-700 inline-flex items-center gap-1"
                          >
                            <Edit3 className="w-3.5 h-3.5" /> Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(t)}
                            className="px-2.5 py-1.5 rounded-lg border border-red-200 hover:bg-red-50 text-xs font-semibold text-red-700 inline-flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <Pagination
            page={page}
            totalPages={data.total_pages}
            total={data.total}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
          />
        </>
      )}

      <PlanMaestroFormModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        tarea={editing}
        activos={activosOpciones}
        defaultActivoId={activoFilter?.id}
        onSaved={(msg) => {
          onFeedback(msg);
          load();
        }}
      />
    </div>
  );
}
