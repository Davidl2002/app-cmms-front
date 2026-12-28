import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowUpRight,
  Camera,
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  FileSpreadsheet,
  FileText,
  Layers,
  Loader2,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { getActivosRequest } from '../../api/activos.api';
import { getTecnicosActivosRequest } from '../../api/auth.api';
import {
  completarBitacoraRequest,
  deleteBitacoraRequest,
  downloadBitacoraReportRequest,
  getBitacoraRequest,
  getMisRegistrosBitacoraRequest,
  iniciarBitacoraRequest,
  pausarBitacoraRequest,
  reanudarBitacoraRequest,
  uploadBitacoraEvidenciaRequest,
} from '../../api/bitacora.api';
import { extractApiError } from '../../api/client';
import Combobox from '../../components/ui/Combobox';
import Modal from '../../components/ui/Modal';
import PhotoSourcePicker from '../../components/ui/PhotoSourcePicker';
import { useAuth } from '../../context/AuthContext';
import { confirmAppAction, showErrorAlert, showSuccessAlert } from '../../utils/alerts';
import { inputClass } from '../../utils/activos';
import { PRIORIDADES, PRIORIDAD_CLASSES, PRIORIDAD_LABELS } from '../../utils/bitacora';
import { compressEvidenceImage, formatResponsableLabel } from '../../utils/ordenesTrabajo';
import {
  ESTADOS_TAREA,
  ESTADO_TAREA_CLASSES,
  ESTADO_TAREA_LABELS,
  formatTimer,
  getElapsedSeconds,
} from '../../utils/planificacion';
import BitacoraDetalleModal from './BitacoraDetalleModal';
import BitacoraFormModal from './BitacoraFormModal';

export default function BitacoraPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const isTechnician = user?.rol === 'TECNICO';
  const [tab, setTab] = useState(isTechnician ? 'mis' : 'todos');
  const [prioridadFilter, setPrioridadFilter] = useState('');
  const [estadoFilter, setEstadoFilter] = useState('');
  const [tieneOtFilter, setTieneOtFilter] = useState('');
  const [responsableFilter, setResponsableFilter] = useState('');
  const [fechaDesdeFilter, setFechaDesdeFilter] = useState('');
  const [fechaHastaFilter, setFechaHastaFilter] = useState('');
  const [semanaFilter, setSemanaFilter] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);

  const [data, setData] = useState({ items: [], total: 0, page: 1, total_pages: 0 });
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [exportModalFmt, setExportModalFmt] = useState(null); // 'pdf' | 'excel' | null
  const [nowMs, setNowMs] = useState(Date.now());

  // Catálogos auxiliares
  const [activos, setActivos] = useState([]);
  const [tecnicos, setTecnicos] = useState([]);

  // Modales
  const [formOpen, setFormOpen] = useState(false);
  const [editingReg, setEditingReg] = useState(null);
  const [detailId, setDetailId] = useState(null);
  const [photoFinalizeReg, setPhotoFinalizeReg] = useState(null);
  const [uploadingFinalize, setUploadingFinalize] = useState(false);

  useEffect(() => {
    const paramId = searchParams.get('bitacora_id');
    if (paramId && Number(paramId) > 0) {
      setDetailId(Number(paramId));
    }
  }, [searchParams]);

  useEffect(() => {
    getActivosRequest({ page: 1, page_size: 200 })
      .then((r) => setActivos(r.items || []))
      .catch(() => {});
    if (['ADMIN', 'SUPERADMIN'].includes(user?.rol)) {
      getTecnicosActivosRequest()
        .then((r) => setTecnicos(r || []))
        .catch(() => {});
    }
  }, [user]);

  const loadBitacora = useCallback(async () => {
    setLoading(true);
    try {
      const commonParams = {
        page,
        page_size: 20,
        prioridad: prioridadFilter || undefined,
        estado: estadoFilter || undefined,
        tiene_ot: tieneOtFilter === '' ? undefined : tieneOtFilter === 'true',
        fecha_desde: fechaDesdeFilter || undefined,
        fecha_hasta: fechaHastaFilter || undefined,
        numero_semana: semanaFilter ? Number(semanaFilter) : undefined,
        anio: semanaFilter ? new Date().getFullYear() : undefined,
        q: q.trim() || undefined,
      };
      let res;
      if (isTechnician || tab === 'mis') {
        res = await getMisRegistrosBitacoraRequest(commonParams);
      } else {
        res = await getBitacoraRequest({
          ...commonParams,
          responsable_id: responsableFilter || undefined,
        });
      }
      setData(res);
    } catch (err) {
      showErrorAlert(extractApiError(err, 'No se pudo cargar la bitácora de mantenimiento.'));
    } finally {
      setLoading(false);
    }
  }, [
    isTechnician,
    tab,
    page,
    prioridadFilter,
    estadoFilter,
    tieneOtFilter,
    responsableFilter,
    fechaDesdeFilter,
    fechaHastaFilter,
    semanaFilter,
    q,
  ]);

  useEffect(() => {
    loadBitacora();
  }, [loadBitacora]);

  useEffect(() => {
    const hasRunning = (data.items || []).some(
      (r) => r.estado === 'EN_PROCESO' && !r.en_pausa
    );
    if (!hasRunning) return undefined;
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, [data.items]);

  useEffect(() => {
    const onWs = (e) => {
      if ((e.detail?.event || '').startsWith('bitacora.')) {
        loadBitacora();
      }
    };
    window.addEventListener('cmms:ws-event', onWs);
    return () => window.removeEventListener('cmms:ws-event', onWs);
  }, [loadBitacora]);

  const handleDelete = async (reg) => {
    const ok = await confirmAppAction({
      title: 'Eliminar registro de bitácora',
      message: `¿Seguro que deseas eliminar el registro #${reg.id} ("${reg.actividad_realizada}")?`,
      confirmLabel: 'Sí, eliminar',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await deleteBitacoraRequest(reg.id);
      setSelectedIds((prev) => prev.filter((id) => id !== reg.id));
      showSuccessAlert('Registro de bitácora eliminado.');
      loadBitacora();
    } catch (err) {
      showErrorAlert(extractApiError(err, 'No se pudo eliminar el registro.'));
    }
  };

  const runExport = async (formato, onlySelected = false) => {
    setExportModalFmt(null);
    setExporting(formato);
    try {
      await downloadBitacoraReportRequest(
        {
          prioridad: !onlySelected && prioridadFilter ? prioridadFilter : undefined,
          estado: !onlySelected && estadoFilter ? estadoFilter : undefined,
          ids: onlySelected && selectedIds.length > 0 ? selectedIds.join(',') : undefined,
        },
        formato
      );
    } catch (err) {
      showErrorAlert(
        extractApiError(err, `No se pudo generar el ${formato.toUpperCase()} de Bitácora.`)
      );
    } finally {
      setExporting('');
    }
  };

  const handleClickExport = (formato) => {
    if (selectedIds.length > 0) {
      setExportModalFmt(formato);
    } else {
      runExport(formato, false);
    }
  };

  const toggleSelectRow = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const allVisibleIds = (data.items || []).map((r) => r.id);
  const allVisibleSelected =
    allVisibleIds.length > 0 && allVisibleIds.every((id) => selectedIds.includes(id));

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) => prev.filter((id) => !allVisibleIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...allVisibleIds])));
    }
  };

  const canModifyReg = (reg) =>
    user &&
    user.rol !== 'VERIFICADOR' &&
    (['ADMIN', 'SUPERADMIN'].includes(user.rol) ||
      reg.registrado_por_id === user.id ||
      (reg.responsables || []).some((r) => r.id === user.id));

  const handleRowTimer = async (reg, actionFn, actionName, msg) => {
    if (actionName === 'completar' && (reg.total_evidencias || 0) === 0) {
      setPhotoFinalizeReg(reg);
      return;
    }
    try {
      await actionFn(reg.id);
      if (msg) showSuccessAlert(msg);
      loadBitacora();
    } catch (err) {
      showErrorAlert(extractApiError(err, 'No se pudo actualizar el estado del registro.'));
    }
  };

  const handleUploadAndFinalize = async (rawFile) => {
    if (!rawFile || !photoFinalizeReg) return;
    setUploadingFinalize(true);
    try {
      let fileToUpload = rawFile;
      try {
        fileToUpload = await compressEvidenceImage(rawFile);
      } catch {
        fileToUpload = rawFile;
      }
      const fd = new FormData();
      fd.append('archivo', fileToUpload);
      await uploadBitacoraEvidenciaRequest(photoFinalizeReg.id, fd);
      await completarBitacoraRequest(photoFinalizeReg.id);
      setPhotoFinalizeReg(null);
      showSuccessAlert('Fotografía subida y registro marcado como Completado.');
      loadBitacora();
    } catch (err) {
      showErrorAlert(extractApiError(err, 'No se pudo subir la fotografía y finalizar.'));
    } finally {
      setUploadingFinalize(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Cabecera */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-md bg-zinc-900 text-[#F8B028] text-xs font-mono font-extrabold">
              RM-BTM-01
            </span>
            <h2 className="text-xl font-extrabold text-zinc-900">Bitácora de Mantenimiento</h2>
          </div>
          <p className="text-xs sm:text-sm text-zinc-500 mt-0.5">
            Tablero de hallazgos diarios, trabajos no planificados, temporizador, fotografías y escalamiento a OT.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={exporting === 'pdf'}
            onClick={() => handleClickExport('pdf')}
            className="min-h-10.5 px-3.5 rounded-xl border border-zinc-300 bg-white hover:bg-zinc-50 text-xs font-bold text-zinc-800 inline-flex items-center gap-1.5"
          >
            {exporting === 'pdf' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FileText className="w-3.5 h-3.5 text-[#D91E1E]" />
            )}
            Exportar PDF {selectedIds.length > 0 ? `(${selectedIds.length})` : ''}
          </button>
          <button
            type="button"
            disabled={exporting === 'excel'}
            onClick={() => handleClickExport('excel')}
            className="min-h-10.5 px-3.5 rounded-xl border border-zinc-300 bg-white hover:bg-zinc-50 text-xs font-bold text-zinc-800 inline-flex items-center gap-1.5"
          >
            {exporting === 'excel' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
            )}
            Exportar Excel {selectedIds.length > 0 ? `(${selectedIds.length})` : ''}
          </button>

          <button
            type="button"
            onClick={loadBitacora}
            className="min-h-10.5 px-3 rounded-xl border border-zinc-300 bg-white hover:bg-zinc-50 text-zinc-700"
            title="Recargar"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          {user?.rol !== 'VERIFICADOR' && (
            <button
              type="button"
              onClick={() => {
                setEditingReg(null);
                setFormOpen(true);
              }}
              className="min-h-10.5 px-4 rounded-xl bg-[#D91E1E] hover:bg-[#b91818] text-white text-sm font-bold inline-flex items-center gap-2 shadow-sm"
            >
              <Plus className="w-4 h-4" /> Nuevo Hallazgo
            </button>
          )}
        </div>
      </div>

      {/* Pestañas + selección activa */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {!isTechnician ? (
          <div className="flex gap-2">
            {[
              { id: 'todos', label: 'Toda la Bitácora' },
              { id: 'mis', label: 'Mis Registros' },
            ].map((t) => (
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
        ) : (
          <span className="px-3 py-1.5 rounded-xl bg-zinc-900 text-[#F8B028] text-xs font-bold">
            Mis Registros y Tareas
          </span>
        )}

        {selectedIds.length > 0 && (
          <div className="flex items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-full bg-red-50 text-[#D91E1E] border border-red-200 font-bold">
              {selectedIds.length} seleccionado(s) para exportar
            </span>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="text-zinc-500 hover:text-zinc-900 underline font-semibold"
            >
              Limpiar selección
            </button>
          </div>
        )}
      </div>

      {/* Filtros */}
      <div className="bg-white rounded-2xl border border-zinc-200 p-3.5 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          <div className="md:col-span-2 relative">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-3.5" />
            <input
              type="text"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Buscar equipo, hallazgo, actividad..."
              className={`${inputClass} pl-9`}
            />
          </div>
          <Combobox
            options={PRIORIDADES.map((p) => ({
              value: p,
              label: PRIORIDAD_LABELS[p] || p,
            }))}
            value={prioridadFilter}
            onChange={(v) => {
              setPrioridadFilter(v);
              setPage(1);
            }}
            placeholder="Prioridad"
          />
          <Combobox
            options={ESTADOS_TAREA.map((st) => ({
              value: st,
              label: ESTADO_TAREA_LABELS[st] || st,
            }))}
            value={estadoFilter}
            onChange={(v) => {
              setEstadoFilter(v);
              setPage(1);
            }}
            placeholder="Estado"
          />
          {!isTechnician && (
            <Combobox
              options={[
                { value: 'true', label: 'Escalados a OT' },
                { value: 'false', label: 'Solo Bitácora' },
              ]}
              value={tieneOtFilter}
              onChange={(v) => {
                setTieneOtFilter(v);
                setPage(1);
              }}
              placeholder="Vínculo OT"
            />
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
          {!isTechnician && tab === 'todos' && (
            <Combobox
              options={tecnicos.map((t) => ({
                value: String(t.id),
                label: formatResponsableLabel(t),
              }))}
              value={responsableFilter}
              onChange={(v) => {
                setResponsableFilter(v);
                setPage(1);
              }}
              placeholder="Filtrar por técnico..."
            />
          )}
          <input
            type="date"
            value={fechaDesdeFilter}
            onChange={(e) => {
              setFechaDesdeFilter(e.target.value);
              setPage(1);
            }}
            title="Desde fecha"
            className={inputClass}
          />
          <input
            type="date"
            value={fechaHastaFilter}
            onChange={(e) => {
              setFechaHastaFilter(e.target.value);
              setPage(1);
            }}
            title="Hasta fecha"
            className={inputClass}
          />
          <input
            type="number"
            min={1}
            max={53}
            value={semanaFilter}
            onChange={(e) => {
              setSemanaFilter(e.target.value);
              setPage(1);
            }}
            placeholder="Semana (1-53)"
            className={inputClass}
          />
        </div>
      </div>

      {/* Vista tipo tablero (Tabla) */}
      {loading && data.items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-zinc-200 p-12 flex flex-col items-center gap-3 text-zinc-500">
          <Loader2 className="w-7 h-7 animate-spin text-[#D91E1E]" />
          <span className="text-sm font-medium">Cargando tablero de bitácora...</span>
        </div>
      ) : data.items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-zinc-200 p-12 text-center text-sm text-zinc-500">
          No hay registros en la bitácora con los filtros actuales.
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-zinc-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-zinc-900 text-white text-[11px] uppercase tracking-wider">
                  <th className="py-3 px-3 w-10 text-center">
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={toggleSelectAllVisible}
                      className="w-4 h-4 accent-[#D91E1E] rounded cursor-pointer"
                      title="Seleccionar todos los visibles"
                    />
                  </th>
                  <th className="py-3 px-3 font-bold">Fecha / Sem.</th>
                  <th className="py-3 px-3 font-bold">Equipo / Área</th>
                  <th className="py-3 px-3 font-bold min-w-[240px]">Hallazgo y Actividad</th>
                  <th className="py-3 px-3 font-bold">Prioridad</th>
                  <th className="py-3 px-3 font-bold">Estado / Tiempo</th>
                  <th className="py-3 px-3 font-bold">Responsables</th>
                  <th className="py-3 px-3 font-bold text-center">Fotos</th>
                  {!isTechnician && <th className="py-3 px-3 font-bold">OT</th>}
                  <th className="py-3 px-3 font-bold text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 text-xs">
                {data.items.map((reg) => {
                  const isSelected = selectedIds.includes(reg.id);
                  const elapsedSec = getElapsedSeconds(reg, nowMs);
                  return (
                    <tr
                      key={reg.id}
                      className={`transition-colors ${
                        isSelected ? 'bg-red-50/50' : 'hover:bg-zinc-50/80'
                      }`}
                    >
                      <td className="py-3 px-3 text-center align-top">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectRow(reg.id)}
                          className="w-4 h-4 accent-[#D91E1E] rounded cursor-pointer mt-0.5"
                        />
                      </td>
                      <td className="py-3 px-3 align-top whitespace-nowrap">
                        <p className="font-mono font-bold text-zinc-900">{reg.fecha_inicio}</p>
                        <p className="text-[11px] text-zinc-500">
                          {reg.anio}-S{String(reg.numero_semana).padStart(2, '0')}
                        </p>
                      </td>
                      <td className="py-3 px-3 align-top max-w-[200px]">
                        <p className="font-extrabold text-[#D91E1E]">
                          {reg.activo
                            ? `${reg.activo.codigo_activo} · ${reg.activo.nombre}`
                            : reg.equipo_texto || 'General'}
                        </p>
                        {reg.unidad_ref && (
                          <span className="mt-1 px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold inline-flex items-center gap-1">
                            <Layers className="w-3 h-3" /> {reg.unidad_ref}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 align-top max-w-[300px]">
                        <p className="font-semibold text-zinc-900 leading-snug">
                          {reg.actividad_realizada}
                        </p>
                        {reg.descripcion_hallazgo && (
                          <p className="text-[11px] text-zinc-500 mt-0.5 line-clamp-2">
                            Hallazgo: {reg.descripcion_hallazgo}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-3 align-top whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold border ${
                            PRIORIDAD_CLASSES[reg.prioridad] || 'bg-zinc-100'
                          }`}
                        >
                          {PRIORIDAD_LABELS[reg.prioridad] || reg.prioridad}
                        </span>
                      </td>
                      <td className="py-3 px-3 align-top whitespace-nowrap space-y-1">
                        <div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                              reg.estado === 'EN_PROCESO' && reg.en_pausa
                                ? 'bg-amber-50 text-amber-800 border-amber-300'
                                : ESTADO_TAREA_CLASSES[reg.estado] || 'bg-zinc-100'
                            }`}
                          >
                            {reg.estado === 'EN_PROCESO' && reg.en_pausa
                              ? 'En Pausa'
                              : ESTADO_TAREA_LABELS[reg.estado] || reg.estado}
                          </span>
                        </div>
                        <p className="text-[11px] font-mono text-zinc-600 inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {elapsedSec > 0
                            ? formatTimer(elapsedSec)
                            : reg.tiempo_empleado_min != null
                              ? `${reg.tiempo_empleado_min}m`
                              : '00:00'}
                        </p>
                      </td>
                      <td className="py-3 px-3 align-top max-w-[180px]">
                        <div className="flex flex-wrap gap-1">
                          {(reg.responsables || []).length > 0 ? (
                            reg.responsables.map((r) => (
                              <span
                                key={r.id}
                                className="px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-800 text-[10px] font-bold"
                              >
                                {formatResponsableLabel(r)}
                              </span>
                            ))
                          ) : (
                            <span className="text-[11px] text-zinc-400 italic">—</span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 align-top text-center">
                        <span className="px-2 py-0.5 rounded bg-zinc-100 text-zinc-800 text-[11px] font-bold inline-flex items-center gap-1">
                          <Camera className="w-3 h-3" /> {reg.total_evidencias}
                        </span>
                      </td>
                      {!isTechnician && (
                        <td className="py-3 px-3 align-top whitespace-nowrap">
                          {reg.orden_trabajo ? (
                            <button
                              type="button"
                              onClick={() => navigate(`/ordenes-trabajo?ot_id=${reg.orden_trabajo.id}`)}
                              className="px-2 py-0.5 rounded bg-zinc-900 text-[#F8B028] text-[11px] font-mono font-bold inline-flex items-center gap-1"
                            >
                              {reg.orden_trabajo.codigo_ot}
                              <ArrowUpRight className="w-3 h-3" />
                            </button>
                          ) : (
                            <span className="text-[11px] text-zinc-400">—</span>
                          )}
                        </td>
                      )}
                      <td className="py-3 px-3 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {canModifyReg(reg) && reg.estado === 'PENDIENTE' && (
                            <button
                              type="button"
                              onClick={() =>
                                handleRowTimer(reg, iniciarBitacoraRequest, 'iniciar', 'Temporizador iniciado.')
                              }
                              className="px-2 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold inline-flex items-center gap-1"
                              title="Iniciar"
                            >
                              <Play className="w-3 h-3" /> Iniciar
                            </button>
                          )}
                          {canModifyReg(reg) && reg.estado === 'EN_PROCESO' && !reg.en_pausa && (
                            <button
                              type="button"
                              onClick={() =>
                                handleRowTimer(reg, pausarBitacoraRequest, 'pausar', 'Temporizador en pausa.')
                              }
                              className="px-2 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-bold inline-flex items-center gap-1"
                              title="Pausar"
                            >
                              <Pause className="w-3 h-3" /> Pausar
                            </button>
                          )}
                          {canModifyReg(reg) && reg.estado === 'EN_PROCESO' && reg.en_pausa && (
                            <button
                              type="button"
                              onClick={() =>
                                handleRowTimer(reg, reanudarBitacoraRequest, 'reanudar', 'Temporizador reanudado.')
                              }
                              className="px-2 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold inline-flex items-center gap-1"
                              title="Reanudar"
                            >
                              <Play className="w-3 h-3" /> Reanudar
                            </button>
                          )}
                          {canModifyReg(reg) && reg.estado !== 'COMPLETADA' && (
                            <button
                              type="button"
                              onClick={() =>
                                handleRowTimer(reg, completarBitacoraRequest, 'completar', 'Registro completado.')
                              }
                              className="px-2 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1"
                              title="Finalizar / Completar"
                            >
                              <CheckCircle2 className="w-3 h-3" /> Finalizar
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setDetailId(reg.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-[#F8B028] text-[11px] font-bold inline-flex items-center gap-1"
                            title="Abrir detalle, fotos y OT"
                          >
                            <Eye className="w-3.5 h-3.5" /> Abrir
                          </button>
                          {!isTechnician && canModifyReg(reg) && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingReg(reg);
                                setFormOpen(true);
                              }}
                              className="p-1.5 rounded-lg border border-zinc-200 text-zinc-600 hover:bg-zinc-100"
                              title="Editar"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {['ADMIN', 'SUPERADMIN'].includes(user?.rol) && !reg.ot_id && (
                            <button
                              type="button"
                              onClick={() => handleDelete(reg)}
                              className="p-1.5 rounded-lg border border-zinc-200 text-zinc-400 hover:text-red-700 hover:border-red-200"
                              title="Eliminar"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {data.total_pages > 1 && (
        <div className="flex items-center justify-between text-xs text-zinc-600 pt-2">
          <span>
            Página {data.page} de {data.total_pages} ({data.total} registros)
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

      {/* Modal de selección de alcance de exportación */}
      <Modal
        isOpen={Boolean(exportModalFmt)}
        onClose={() => setExportModalFmt(null)}
        title={`Exportar Bitácora en ${exportModalFmt?.toUpperCase() || ''}`}
        subtitle={`Tienes ${selectedIds.length} registro(s) seleccionado(s) en el tablero.`}
        maxWidth="max-w-md"
      >
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => runExport(exportModalFmt, true)}
            className="w-full py-3 px-4 rounded-xl bg-[#D91E1E] hover:bg-[#b91818] text-white text-sm font-bold text-left flex items-center justify-between"
          >
            <span>Exportar solo seleccionados ({selectedIds.length})</span>
            <ArrowUpRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => runExport(exportModalFmt, false)}
            className="w-full py-3 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-[#F8B028] text-sm font-bold text-left flex items-center justify-between"
          >
            <span>Exportar todos los registros filtrados</span>
            <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>
      </Modal>

      {/* Modal rápido de foto obligatoria al presionar Finalizar sin foto */}
      <Modal
        isOpen={Boolean(photoFinalizeReg)}
        onClose={() => !uploadingFinalize && setPhotoFinalizeReg(null)}
        title="Fotografía obligatoria para finalizar"
        subtitle={
          photoFinalizeReg
            ? `Bitácora #${photoFinalizeReg.id} · ${photoFinalizeReg.actividad_realizada}`
            : ''
        }
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold">
            Este registro aún no tiene fotografías de evidencia. Toma o sube una foto aquí mismo para finalizarlo automáticamente.
          </div>
          <PhotoSourcePicker
            label={uploadingFinalize ? 'Subiendo y finalizando...' : 'Tomar foto / Subir imagen'}
            onFileSelected={handleUploadAndFinalize}
          />
        </div>
      </Modal>

      <BitacoraFormModal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        registro={editingReg}
        activos={activos}
        tecnicos={tecnicos}
        currentUser={user}
        onSaved={(saved, msg) => {
          showSuccessAlert(msg);
          loadBitacora();
          if (!editingReg && saved?.id) {
            setDetailId(saved.id);
          }
        }}
      />

      <BitacoraDetalleModal
        bitacoraId={detailId}
        isOpen={Boolean(detailId)}
        onClose={() => {
          setDetailId(null);
          if (searchParams.has('bitacora_id')) {
            searchParams.delete('bitacora_id');
            setSearchParams(searchParams, { replace: true });
          }
        }}
        currentUser={user}
        onUpdated={loadBitacora}
      />
    </div>
  );
}
