import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  getActivosRequest,
  getGruposOtRequest,
  getPlanMaestroRequest,
} from '../../api/activos.api';
import { getTecnicosActivosRequest } from '../../api/auth.api';
import { extractApiError } from '../../api/client';
import {
  deleteOrdenTrabajoRequest,
  getMisOtsRequest,
  getOrdenesTrabajoRequest,
} from '../../api/ordenesTrabajo.api';
import Combobox from '../../components/ui/Combobox';
import { useAuth } from '../../context/AuthContext';
import { confirmAppAction, showErrorAlert, showSuccessAlert } from '../../utils/alerts';
import { inputClass } from '../../utils/activos';
import {
  ESTADOS_OT,
  ESTADO_OT_CLASSES,
  ESTADO_OT_LABELS,
  formatResponsableLabel,
  TIPOS_MANTENIMIENTO,
} from '../../utils/ordenesTrabajo';
import CrearOTModal from './CrearOTModal';
import OTDetalleModal from './OTDetalleModal';

export default function OrdenesTrabajoPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const defaultTab =
    user?.rol === 'VERIFICADOR'
      ? 'firma_verificador'
      : user?.rol === 'TECNICO'
        ? 'mis'
        : 'todas';

  const [tab, setTab] = useState(defaultTab);
  const [estadoFilter, setEstadoFilter] = useState('');
  const [tipoFilter, setTipoFilter] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);

  const [data, setData] = useState({ items: [], total: 0, page: 1, total_pages: 0 });
  const [loading, setLoading] = useState(true);

  const setError = (msg) => {
    if (msg) showErrorAlert(msg);
  };

  const flash = (msg) => {
    if (msg) showSuccessAlert(msg);
  };

  // Catálogos para Crear OT
  const [activos, setActivos] = useState([]);
  const [planMaestro, setPlanMaestro] = useState([]);
  const [gruposOt, setGruposOt] = useState([]);
  const [tecnicos, setTecnicos] = useState([]);

  // Modales
  const [createOpen, setCreateOpen] = useState(false);
  const [detailOtId, setDetailOtId] = useState(null);

  // Deep-link desde notificaciones (?ot_id=123)
  useEffect(() => {
    const paramId = searchParams.get('ot_id');
    if (paramId && Number(paramId) > 0) {
      setDetailOtId(Number(paramId));
    }
  }, [searchParams]);

  // Cargar catálogos auxiliares cuando el usuario puede crear OTs
  useEffect(() => {
    if (!user || user.rol === 'VERIFICADOR') return;
    getActivosRequest({ page: 1, page_size: 200 })
      .then((r) => setActivos(r.items || []))
      .catch(() => {});
    getPlanMaestroRequest({ page: 1, page_size: 200 })
      .then((r) => setPlanMaestro(r.items || []))
      .catch(() => {});
    getGruposOtRequest()
      .then((r) => setGruposOt(r || []))
      .catch(() => {});
    if (['ADMIN', 'SUPERADMIN'].includes(user.rol)) {
      getTecnicosActivosRequest()
        .then((r) => setTecnicos(r || []))
        .catch(() => {});
    }
  }, [user]);

  const loadOts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      let res;
      if (tab === 'mis') {
        res = await getMisOtsRequest({
          page,
          page_size: 20,
          estado: estadoFilter || undefined,
        });
      } else {
        const params = {
          page,
          page_size: 20,
          estado: estadoFilter || undefined,
          tipo_mantenimiento: tipoFilter || undefined,
          q: q.trim() || undefined,
        };
        if (tab === 'firma_admin') params.pendiente_firma = 'ADMIN';
        if (tab === 'firma_verificador') params.pendiente_firma = 'VERIFICADOR';
        res = await getOrdenesTrabajoRequest(params);
      }
      setData(res);
    } catch (err) {
      setError(extractApiError(err, 'No se pudieron cargar las Órdenes de Trabajo.'));
    } finally {
      setLoading(false);
    }
  }, [tab, page, estadoFilter, tipoFilter, q]);

  useEffect(() => {
    loadOts();
  }, [loadOts]);

  useEffect(() => {
    const onWs = (e) => {
      if ((e.detail?.event || '').startsWith('ot.')) {
        loadOts();
      }
    };
    window.addEventListener('cmms:ws-event', onWs);
    return () => window.removeEventListener('cmms:ws-event', onWs);
  }, [loadOts]);

  const handleDeleteOt = async (ot) => {
    const ok = await confirmAppAction({
      title: 'Eliminar Orden de Trabajo',
      message: `¿Seguro que deseas eliminar la Orden de Trabajo ${ot.codigo_ot}? Esta acción no se puede deshacer.`,
      confirmLabel: 'Sí, eliminar',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await deleteOrdenTrabajoRequest(ot.id);
      flash(`Orden ${ot.codigo_ot} eliminada.`);
      loadOts();
    } catch (err) {
      setError(extractApiError(err, 'No se pudo eliminar la Orden de Trabajo.'));
    }
  };

  const tabs = useMemo(() => {
    const list = [{ id: 'todas', label: 'Todas las OTs' }];
    if (user?.rol !== 'VERIFICADOR') {
      list.push({ id: 'mis', label: 'Mis OTs' });
    }
    if (['ADMIN', 'SUPERADMIN'].includes(user?.rol)) {
      list.push({ id: 'firma_admin', label: 'Pendientes Firma Jefe' });
    }
    if (['VERIFICADOR', 'SUPERADMIN'].includes(user?.rol)) {
      list.push({ id: 'firma_verificador', label: 'Pendientes Inocuidad' });
    }
    return list;
  }, [user]);

  return (
    <div className="space-y-5">
      {/* Cabecera */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-md bg-zinc-900 text-[#F8B028] text-xs font-mono font-extrabold">
              RM-OTC-01
            </span>
            <h2 className="text-xl font-extrabold text-zinc-900">Órdenes de Trabajo</h2>
          </div>
          <p className="text-xs sm:text-sm text-zinc-500 mt-0.5">
            Ejecución de checklist en campo, evidencias fotográficas (MinIO S3) y flujo de 3 firmas digitales.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadOts}
            className="min-h-11 px-3.5 rounded-xl border border-zinc-300 bg-white hover:bg-zinc-50 text-zinc-700"
            title="Recargar"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          {['ADMIN', 'SUPERADMIN'].includes(user?.rol) && (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="min-h-11 px-4 rounded-xl bg-[#D91E1E] hover:bg-[#b91818] text-white text-sm font-bold inline-flex items-center gap-2 shadow-sm"
            >
              <Plus className="w-4 h-4" /> Nueva OT
            </button>
          )}
        </div>
      </div>

      {/* Pestañas de bandeja */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTab(t.id);
              setPage(1);
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors ${
              tab === t.id
                ? 'bg-zinc-900 text-[#F8B028] border-zinc-900'
                : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Filtros */}
      <div className="bg-white rounded-2xl border border-zinc-200 p-3.5 grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="md:col-span-2 relative">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-3.5" />
          <input
            type="text"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="Buscar por código OT, equipo, área o reporte..."
            className={`${inputClass} pl-9`}
          />
        </div>
        <Combobox
          options={ESTADOS_OT.map((st) => ({
            value: st,
            label: ESTADO_OT_LABELS[st] || st,
          }))}
          value={estadoFilter}
          onChange={(v) => {
            setEstadoFilter(v);
            setPage(1);
          }}
          placeholder="Todos los estados"
        />
        <Combobox
          options={TIPOS_MANTENIMIENTO.map((tp) => ({ value: tp, label: tp }))}
          value={tipoFilter}
          onChange={(v) => {
            setTipoFilter(v);
            setPage(1);
          }}
          placeholder="Todos los tipos"
        />
      </div>

      {/* Listado */}
      {loading && data.items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-zinc-200 p-12 flex flex-col items-center gap-3 text-zinc-500">
          <Loader2 className="w-7 h-7 animate-spin text-[#D91E1E]" />
          <span className="text-sm font-medium">Cargando Órdenes de Trabajo...</span>
        </div>
      ) : data.items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-zinc-200 p-12 text-center text-sm text-zinc-500">
          No hay Órdenes de Trabajo que coincidan con los filtros seleccionados.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {data.items.map((ot) => (
            <div
              key={ot.id}
              className="bg-white rounded-2xl border border-zinc-200 p-4 shadow-xs hover:border-[#D91E1E]/50 transition-all flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-lg bg-zinc-900 text-[#F8B028] text-xs font-mono font-extrabold">
                      {ot.codigo_ot}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                        ESTADO_OT_CLASSES[ot.estado] || 'bg-zinc-100'
                      }`}
                    >
                      {ESTADO_OT_LABELS[ot.estado] || ot.estado}
                    </span>
                    <span className="text-[11px] font-bold text-zinc-500">
                      {ot.tipo_mantenimiento}
                    </span>
                  </div>
                  <span className="text-xs font-mono text-zinc-500">{ot.fecha_emision}</span>
                </div>

                <div>
                  <p className="text-sm font-extrabold text-zinc-900">
                    {ot.activo
                      ? `${ot.activo.codigo_activo} · ${ot.activo.nombre}`
                      : ot.area_zona || 'Orden de Trabajo General'}
                  </p>
                  {ot.area_zona && ot.activo && (
                    <p className="text-xs text-zinc-500">{ot.area_zona}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {ot.unidad_ref && (
                    <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 font-bold inline-flex items-center gap-1">
                      <Layers className="w-3.5 h-3.5" /> {ot.unidad_ref}
                    </span>
                  )}
                  <span className="px-2 py-0.5 rounded bg-zinc-100 text-zinc-700 font-semibold inline-flex items-center gap-1">
                    <ClipboardCheck className="w-3.5 h-3.5" />
                    {ot.checklist_completadas} / {ot.total_checklist} ítems
                  </span>
                  <span className="px-2 py-0.5 rounded bg-zinc-100 text-zinc-700 font-semibold inline-flex items-center gap-1">
                    <Camera className="w-3.5 h-3.5" /> {ot.total_evidencias} foto(s)
                  </span>
                </div>

                <p className="text-xs text-zinc-600">
                  Responsable: <b>{formatResponsableLabel(ot.realizado_por)}</b>
                </p>
              </div>

              {/* Barra inferior: 3 firmas + acciones */}
              <div className="pt-3 border-t border-zinc-100 flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 text-[11px] font-bold">
                  <span
                    className={`px-2 py-0.5 rounded ${
                      ot.estado !== 'ABIERTA' && ot.estado !== 'EN_PROCESO'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-zinc-100 text-zinc-500'
                    }`}
                  >
                    1. Téc
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded ${
                      ot.aprobado_por_id
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-zinc-100 text-zinc-500'
                    }`}
                  >
                    2. Jefe
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded ${
                      ot.verificado_por_id
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-zinc-100 text-zinc-500'
                    }`}
                  >
                    3. Inoc
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  {['ADMIN', 'SUPERADMIN'].includes(user?.rol) && ot.estado !== 'CERRADA' && (
                    <button
                      type="button"
                      onClick={() => handleDeleteOt(ot)}
                      className="p-2 rounded-xl border border-zinc-200 text-zinc-400 hover:text-red-700 hover:border-red-200"
                      title="Eliminar OT"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDetailOtId(ot.id)}
                    className="px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-[#F8B028] text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Eye className="w-3.5 h-3.5" /> Abrir RM-OTC-01
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Paginación */}
      {data.total_pages > 1 && (
        <div className="flex items-center justify-between text-xs text-zinc-600 pt-2">
          <span>
            Página {data.page} de {data.total_pages} ({data.total} OTs)
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="px-3 py-1.5 rounded-lg border border-zinc-300 bg-white disabled:opacity-40"
            >
              Anterior
            </button>
            <button
              type="button"
              disabled={page >= data.total_pages}
              onClick={() => setPage((p) => p + 1)}
              className="px-3 py-1.5 rounded-lg border border-zinc-300 bg-white disabled:opacity-40"
            >
              Siguiente
            </button>
          </div>
        </div>
      )}

      <CrearOTModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        activos={activos}
        planMaestro={planMaestro}
        gruposOt={gruposOt}
        tecnicos={tecnicos}
        currentUser={user}
        onCreated={(created) => {
          flash(`Orden de Trabajo ${created.codigo_ot} generada.`);
          loadOts();
          setDetailOtId(created.id);
        }}
      />

      <OTDetalleModal
        otId={detailOtId}
        isOpen={Boolean(detailOtId)}
        onClose={() => {
          setDetailOtId(null);
          if (searchParams.has('ot_id')) {
            searchParams.delete('ot_id');
            setSearchParams(searchParams, { replace: true });
          }
        }}
        currentUser={user}
        onUpdated={loadOts}
      />
    </div>
  );
}
