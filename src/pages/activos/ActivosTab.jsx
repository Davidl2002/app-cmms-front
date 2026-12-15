import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Edit3, Layers, ListChecks, Loader2, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
import { deleteActivoRequest, getActivosRequest } from '../../api/activos.api';
import { extractApiError } from '../../api/client';
import Pagination from '../../components/ui/Pagination';
import {
  CRITICIDADES,
  CRITICIDAD_CLASSES,
  CRITICIDAD_LABELS,
  ESTADOS_ACTIVO,
  ESTADO_ACTIVO_CLASSES,
  inputClass,
} from '../../utils/activos';
import ActivoFormModal from './ActivoFormModal';

const PAGE_SIZE = 20;

function EstadoBadge({ estado }) {
  return (
    <span
      className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
        ESTADO_ACTIVO_CLASSES[estado] || 'bg-zinc-100 text-zinc-700 border-zinc-200'
      }`}
    >
      {estado}
    </span>
  );
}

function CriticidadBadge({ value }) {
  return (
    <span
      className={`inline-flex items-center justify-center w-6 h-6 rounded-md text-xs font-extrabold ${
        CRITICIDAD_CLASSES[value] || 'bg-zinc-200'
      }`}
      title={CRITICIDAD_LABELS[value]}
    >
      {value}
    </span>
  );
}

function GrupoBadge({ activo }) {
  if (!activo.es_grupo) return null;
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F8B028]/20 text-amber-900 border border-[#F8B028]/60 text-[11px] font-extrabold">
      <Layers className="w-3 h-3" />
      GRUPO × {activo.cantidad_total}
    </span>
  );
}

export default function ActivosTab({ canEdit, ubicaciones, categorias, onViewPlan, onFeedback }) {
  const [data, setData] = useState({ items: [], total: 0, total_pages: 0 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [q, setQ] = useState('');
  const [ubicacion, setUbicacion] = useState('');
  const [categoria, setCategoria] = useState('');
  const [criticidad, setCriticidad] = useState('');
  const [estado, setEstado] = useState('');
  const [soloGrupos, setSoloGrupos] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getActivosRequest({
        page,
        page_size: PAGE_SIZE,
        q: q.trim(),
        ubicacion_codigo: ubicacion,
        categoria_codigo: categoria,
        criticidad,
        estado,
        es_grupo: soloGrupos ? true : '',
      });
      setData(res);
    } catch (err) {
      setError(extractApiError(err, 'No se pudo cargar el catálogo de activos.'));
    } finally {
      setLoading(false);
    }
  }, [page, q, ubicacion, categoria, criticidad, estado, soloGrupos]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  const resetPageAnd = (setter) => (value) => {
    setPage(1);
    setter(value);
  };

  const handleDelete = async (a) => {
    if (!window.confirm(`¿Eliminar el activo ${a.codigo_activo} — ${a.nombre}?`)) return;
    try {
      await deleteActivoRequest(a.id);
      onFeedback('Activo eliminado correctamente.');
      load();
    } catch (err) {
      setError(extractApiError(err, 'No se pudo eliminar el activo.'));
    }
  };

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };
  const openEdit = (a) => {
    setEditing(a);
    setModalOpen(true);
  };

  return (
    <div className="space-y-4">
      {/* Filtros */}
      <div className="bg-white p-4 rounded-2xl border border-zinc-200 shadow-xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-5 relative">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={q}
              onChange={(e) => resetPageAnd(setQ)(e.target.value)}
              placeholder="Buscar código, nombre, marca, modelo o serie..."
              className={`${inputClass} pl-10`}
            />
          </div>
          <div className="sm:col-span-3">
            <select value={ubicacion} onChange={(e) => resetPageAnd(setUbicacion)(e.target.value)} className={inputClass}>
              <option value="">Todas las ubicaciones</option>
              {ubicaciones.map((u) => (
                <option key={u.codigo} value={u.codigo}>{u.codigo} · {u.nombre}</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-4">
            <select value={categoria} onChange={(e) => resetPageAnd(setCategoria)(e.target.value)} className={inputClass}>
              <option value="">Todas las categorías</option>
              {categorias.map((c) => (
                <option key={c.codigo} value={c.codigo}>{c.codigo} · {c.nombre}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-12 gap-3 items-center">
          <div className="sm:col-span-3">
            <select value={criticidad} onChange={(e) => resetPageAnd(setCriticidad)(e.target.value)} className={inputClass}>
              <option value="">Toda criticidad</option>
              {CRITICIDADES.map((c) => (
                <option key={c} value={c}>{CRITICIDAD_LABELS[c]}</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-3">
            <select value={estado} onChange={(e) => resetPageAnd(setEstado)(e.target.value)} className={inputClass}>
              <option value="">Todo estado</option>
              {ESTADOS_ACTIVO.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <label className="col-span-2 sm:col-span-3 flex items-center gap-2 cursor-pointer text-sm font-semibold text-zinc-700">
            <input
              type="checkbox"
              checked={soloGrupos}
              onChange={(e) => resetPageAnd(setSoloGrupos)(e.target.checked)}
              className="w-4.5 h-4.5 accent-[#D91E1E]"
            />
            Solo activos agrupados
          </label>
          <div className="col-span-2 sm:col-span-3 flex gap-2 sm:justify-end">
            <button
              type="button"
              onClick={load}
              title="Recargar"
              className="min-h-11 px-3.5 rounded-xl border border-zinc-300 hover:bg-zinc-50 text-zinc-600"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            {canEdit && (
              <button
                type="button"
                onClick={openCreate}
                className="min-h-11 px-4 rounded-xl bg-[#D91E1E] hover:bg-[#b91818] text-white text-sm font-bold inline-flex items-center gap-2"
              >
                <Plus className="w-4 h-4" /> Nuevo Activo
              </button>
            )}
          </div>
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
          <span className="text-sm font-medium">Cargando activos...</span>
        </div>
      ) : data.items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-zinc-200 p-10 text-center text-sm text-zinc-500">
          No se encontraron activos con los filtros seleccionados.
        </div>
      ) : (
        <>
          {/* Móvil: tarjetas */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {data.items.map((a) => (
              <div key={a.id} className="bg-white rounded-2xl border border-zinc-200 p-4 shadow-xs space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-mono font-bold text-zinc-500">{a.codigo_activo}</p>
                    <p className="font-bold text-zinc-900">{a.nombre}</p>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      {a.ubicacion ? `${a.ubicacion.nombre}` : 'Sin ubicación'}
                      {a.categoria ? ` · ${a.categoria.nombre}` : ''}
                    </p>
                  </div>
                  <CriticidadBadge value={a.criticidad} />
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <EstadoBadge estado={a.estado} />
                  <GrupoBadge activo={a} />
                </div>
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-zinc-100">
                  <button
                    type="button"
                    onClick={() => onViewPlan(a)}
                    className="min-h-10 rounded-xl border border-zinc-200 text-xs font-semibold text-zinc-700 inline-flex items-center justify-center gap-1"
                  >
                    <ListChecks className="w-3.5 h-3.5" /> Plan
                  </button>
                  {canEdit && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEdit(a)}
                        className="min-h-10 rounded-xl border border-zinc-200 text-xs font-semibold text-zinc-700 inline-flex items-center justify-center gap-1"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(a)}
                        className="min-h-10 rounded-xl border border-red-200 text-xs font-semibold text-red-700 inline-flex items-center justify-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Borrar
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Escritorio: tabla */}
          <div className="hidden md:block bg-white rounded-2xl border border-zinc-200 shadow-xs overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[860px]">
              <thead>
                <tr className="bg-zinc-50 border-b border-zinc-200 text-xs font-bold text-zinc-600 uppercase tracking-wider">
                  <th className="py-3.5 px-4">Código</th>
                  <th className="py-3.5 px-4">Equipo</th>
                  <th className="py-3.5 px-4">Ubicación / Categoría</th>
                  <th className="py-3.5 px-4 text-center">Crit.</th>
                  <th className="py-3.5 px-4">Estado</th>
                  <th className="py-3.5 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 text-sm">
                {data.items.map((a) => (
                  <tr key={a.id} className="hover:bg-red-50/30 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs font-bold text-zinc-700 whitespace-nowrap">
                      {a.codigo_activo}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-semibold text-zinc-900">{a.nombre}</p>
                        <GrupoBadge activo={a} />
                      </div>
                      <p className="text-xs text-zinc-500">
                        {[a.marca, a.modelo].filter((v) => v && v !== 'Por verificar').join(' · ') || '—'}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <p className="font-semibold text-zinc-800">{a.ubicacion?.nombre || '—'}</p>
                      <p className="text-zinc-500">{a.categoria?.nombre || '—'}</p>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <CriticidadBadge value={a.criticidad} />
                    </td>
                    <td className="py-3 px-4">
                      <EstadoBadge estado={a.estado} />
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onViewPlan(a)}
                          className="px-2.5 py-1.5 rounded-lg border border-zinc-200 hover:bg-zinc-100 text-xs font-semibold text-zinc-700 inline-flex items-center gap-1"
                        >
                          <ListChecks className="w-3.5 h-3.5" /> Plan Maestro
                        </button>
                        {canEdit && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEdit(a)}
                              className="px-2.5 py-1.5 rounded-lg border border-zinc-200 hover:bg-zinc-100 text-xs font-semibold text-zinc-700 inline-flex items-center gap-1"
                            >
                              <Edit3 className="w-3.5 h-3.5" /> Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(a)}
                              className="px-2.5 py-1.5 rounded-lg border border-red-200 hover:bg-red-50 text-xs font-semibold text-red-700 inline-flex items-center gap-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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

      <ActivoFormModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        activo={editing}
        ubicaciones={ubicaciones}
        categorias={categorias}
        onSaved={(msg) => {
          onFeedback(msg);
          load();
        }}
      />
    </div>
  );
}
