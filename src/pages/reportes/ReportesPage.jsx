import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  Eye,
  FileSpreadsheet,
  FileText,
  Loader2,
  Users,
  X,
} from 'lucide-react';
import logoAndes from '../../images/images.png';
import { getTecnicosActivosRequest } from '../../api/auth.api';
import { getBitacoraRequest } from '../../api/bitacora.api';
import { extractApiError } from '../../api/client';
import {
  getOrdenTrabajoDetalleRequest,
  getOrdenesTrabajoRequest,
} from '../../api/ordenesTrabajo.api';
import { getSemanaPorPeriodoRequest } from '../../api/planificacion.api';
import {
  downloadBitacoraReportRequest,
  downloadOtLoteReportRequest,
  downloadOtReportRequest,
  downloadPlanificacionReportRequest,
  downloadTecnicosReportRequest,
  getReporteTecnicosRequest,
} from '../../api/reportes.api';
import Combobox, { MultiCombobox } from '../../components/ui/Combobox';
import { showErrorAlert } from '../../utils/alerts';
import { inputClass, labelClass } from '../../utils/activos';
import { PRIORIDADES, PRIORIDAD_LABELS } from '../../utils/bitacora';
import { formatResponsableLabel } from '../../utils/ordenesTrabajo';
import { ESTADOS_TAREA, ESTADO_TAREA_LABELS, getIsoWeekInfo } from '../../utils/planificacion';

export default function ReportesPage() {
  const initialIso = useMemo(() => getIsoWeekInfo(), []);

  // 1. Planificación Semanal (RM-PSM-01)
  const [planAnio, setPlanAnio] = useState(initialIso.anio);
  const [planSemana, setPlanSemana] = useState(initialIso.numero_semana);

  // 2. Orden de Trabajo (RM-OTC-01) — una o más OTs
  const [ots, setOts] = useState([]);
  const [selectedOtIds, setSelectedOtIds] = useState([]);

  // 3. Bitácora (RM-BTM-01)
  const [bitDesde, setBitDesde] = useState('');
  const [bitHasta, setBitHasta] = useState('');
  const [bitPrioridad, setBitPrioridad] = useState('');
  const [bitEstado, setBitEstado] = useState('');
  const [bitConFotos, setBitConFotos] = useState(true);

  // 4. Reporte por Técnicos (Horas y Tareas) — uno o más técnicos
  const [tecnicos, setTecnicos] = useState([]);
  const [tecDesde, setTecDesde] = useState('');
  const [tecHasta, setTecHasta] = useState('');
  const [selectedTecIds, setSelectedTecIds] = useState([]);

  const [busyKey, setBusyKey] = useState('');
  const [preview, setPreview] = useState(null); // { type: 'plan'|'ot'|'bitacora'|'tecnicos', data }

  useEffect(() => {
    getOrdenesTrabajoRequest({ page: 1, page_size: 100 })
      .then((res) => setOts(res.items || []))
      .catch(() => {});
    getTecnicosActivosRequest()
      .then((res) => setTecnicos(res || []))
      .catch(() => {});
  }, []);

  const yearOptions = useMemo(
    () => [2025, 2026, 2027, 2028].map((y) => ({ value: y, label: `Año ${y}` })),
    []
  );
  const weekOptions = useMemo(
    () =>
      Array.from({ length: 53 }, (_, i) => ({
        value: i + 1,
        label: `Semana ${String(i + 1).padStart(2, '0')}`,
      })),
    []
  );
  const otOptions = useMemo(
    () =>
      ots.map((o) => ({
        value: o.id,
        chip: o.codigo_ot,
        label: `${o.codigo_ot} · ${
          o.activo ? `${o.activo.codigo_activo} ${o.activo.nombre}` : o.area_zona || 'General'
        } (${o.estado})`,
        search: `${o.fecha_emision} ${o.tipo_mantenimiento}`,
      })),
    [ots]
  );
  const tecnicoOptions = useMemo(
    () =>
      tecnicos.map((t) => ({
        value: t.id,
        chip: formatResponsableLabel(t),
        label: formatResponsableLabel(t),
        search: `${t.codigo_tecnico || ''} ${t.nombre_completo}`,
      })),
    [tecnicos]
  );

  // Handlers de Vista Previa en la Web
  const handlePreviewPlan = async () => {
    setBusyKey('plan-prev');
    try {
      const data = await getSemanaPorPeriodoRequest(planAnio, planSemana);
      setPreview({ type: 'plan', data });
    } catch (err) {
      showErrorAlert(
        extractApiError(
          err,
          `No se encontró planificación para ${planAnio}-S${String(planSemana).padStart(2, '0')}.`
        )
      );
    } finally {
      setBusyKey('');
    }
  };

  const handlePreviewOt = async () => {
    if (selectedOtIds.length === 0) {
      showErrorAlert('Selecciona una o más Órdenes de Trabajo para visualizar.');
      return;
    }
    setBusyKey('ot-prev');
    try {
      const list = await Promise.all(selectedOtIds.map((id) => getOrdenTrabajoDetalleRequest(id)));
      setPreview({ type: 'ot_list', data: list });
    } catch (err) {
      showErrorAlert(extractApiError(err, 'No se pudieron cargar las Órdenes de Trabajo.'));
    } finally {
      setBusyKey('');
    }
  };

  const handlePreviewBitacora = async () => {
    setBusyKey('bit-prev');
    try {
      const data = await getBitacoraRequest({
        page: 1,
        page_size: 100,
        fecha_desde: bitDesde || undefined,
        fecha_hasta: bitHasta || undefined,
        prioridad: bitPrioridad || undefined,
        estado: bitEstado || undefined,
      });
      setPreview({ type: 'bitacora', data });
    } catch (err) {
      showErrorAlert(extractApiError(err, 'No se pudo cargar la Bitácora.'));
    } finally {
      setBusyKey('');
    }
  };

  const handlePreviewTecnicos = async () => {
    setBusyKey('tec-prev');
    try {
      const data = await getReporteTecnicosRequest({
        fecha_desde: tecDesde || undefined,
        fecha_hasta: tecHasta || undefined,
        tecnico_ids: selectedTecIds.length > 0 ? selectedTecIds.join(',') : undefined,
      });
      setPreview({ type: 'tecnicos', data });
    } catch (err) {
      showErrorAlert(extractApiError(err, 'No se pudo cargar el reporte por técnicos.'));
    } finally {
      setBusyKey('');
    }
  };

  // Handlers de Exportación
  const handlePlanExport = async (formato) => {
    setBusyKey(`plan-${formato}`);
    try {
      await downloadPlanificacionReportRequest(planAnio, planSemana, formato);
    } catch (err) {
      showErrorAlert(
        extractApiError(
          err,
          `No se encontró planificación para ${planAnio}-S${String(planSemana).padStart(2, '0')} o no se pudo exportar.`
        )
      );
    } finally {
      setBusyKey('');
    }
  };

  const handleOtExport = async (formato) => {
    if (selectedOtIds.length === 0) {
      showErrorAlert('Selecciona una o más Órdenes de Trabajo para exportar.');
      return;
    }
    setBusyKey(`ot-${formato}`);
    try {
      if (selectedOtIds.length === 1) {
        const otObj = ots.find((o) => String(o.id) === String(selectedOtIds[0]));
        await downloadOtReportRequest(selectedOtIds[0], formato, otObj?.codigo_ot || 'OT');
      } else {
        await downloadOtLoteReportRequest(selectedOtIds, formato);
      }
    } catch (err) {
      showErrorAlert(extractApiError(err, 'No se pudo exportar la Orden de Trabajo.'));
    } finally {
      setBusyKey('');
    }
  };

  const handleBitacoraExport = async (formato) => {
    setBusyKey(`bit-${formato}`);
    try {
      await downloadBitacoraReportRequest(
        {
          fecha_desde: bitDesde || undefined,
          fecha_hasta: bitHasta || undefined,
          prioridad: bitPrioridad || undefined,
          estado: bitEstado || undefined,
          incluir_evidencias: bitConFotos,
        },
        formato
      );
    } catch (err) {
      showErrorAlert(extractApiError(err, 'No se pudo exportar la Bitácora de Mantenimiento.'));
    } finally {
      setBusyKey('');
    }
  };

  const handleTecnicosExport = async (formato) => {
    setBusyKey(`tec-${formato}`);
    try {
      await downloadTecnicosReportRequest(
        {
          fecha_desde: tecDesde || undefined,
          fecha_hasta: tecHasta || undefined,
          tecnico_ids: selectedTecIds.length > 0 ? selectedTecIds.join(',') : undefined,
        },
        formato
      );
    } catch (err) {
      showErrorAlert(extractApiError(err, 'No se pudo exportar el reporte por técnicos.'));
    } finally {
      setBusyKey('');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded-md bg-zinc-900 text-[#F8B028] text-xs font-mono font-extrabold">
            PDF / EXCEL / WEB
          </span>
          <h2 className="text-xl font-extrabold text-zinc-900">Centro de Reportes Oficiales</h2>
        </div>
        <p className="text-xs sm:text-sm text-zinc-500 mt-0.5">
          Visualiza en pantalla antes de exportar o descarga en PDF y Excel con logo y colores ANDESFOODS.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* 1. RM-PSM-01 */}
        <div className="bg-white rounded-2xl border border-zinc-200 p-5 shadow-xs flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-red-50 text-[#D91E1E] border border-red-200 flex items-center justify-center shrink-0">
                <CalendarDays className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[11px] font-mono font-extrabold text-[#D91E1E]">
                  RM-PSM-01
                </span>
                <h3 className="text-sm font-extrabold text-zinc-900">Planificación Semanal</h3>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className={labelClass}>Año</label>
                <Combobox
                  clearable={false}
                  options={yearOptions}
                  value={planAnio}
                  onChange={(v) => v && setPlanAnio(Number(v))}
                />
              </div>
              <div>
                <label className={labelClass}>Semana ISO</label>
                <Combobox
                  clearable={false}
                  options={weekOptions}
                  value={planSemana}
                  onChange={(v) => v && setPlanSemana(Number(v))}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-3 border-t border-zinc-100">
            <button
              type="button"
              disabled={busyKey === 'plan-prev'}
              onClick={handlePreviewPlan}
              className="min-h-10 rounded-xl border border-zinc-300 bg-white hover:bg-zinc-50 text-zinc-800 text-xs font-bold inline-flex items-center justify-center gap-1.5"
            >
              {busyKey === 'plan-prev' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Eye className="w-4 h-4" />}
              Visualizar
            </button>
            <button
              type="button"
              disabled={busyKey === 'plan-pdf'}
              onClick={() => handlePlanExport('pdf')}
              className="min-h-10 rounded-xl bg-[#D91E1E] hover:bg-[#b91818] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
            >
              {busyKey === 'plan-pdf' ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
              PDF
            </button>
            <button
              type="button"
              disabled={busyKey === 'plan-excel'}
              onClick={() => handlePlanExport('excel')}
              className="min-h-10 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-[#F8B028] text-xs font-bold inline-flex items-center justify-center gap-1.5"
            >
              {busyKey === 'plan-excel' ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileSpreadsheet className="w-4 h-4" />}
              Excel
            </button>
          </div>
        </div>

        {/* 2. RM-OTC-01 */}
        <div className="bg-white rounded-2xl border border-zinc-200 p-5 shadow-xs flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-red-50 text-[#D91E1E] border border-red-200 flex items-center justify-center shrink-0">
                <ClipboardCheck className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[11px] font-mono font-extrabold text-[#D91E1E]">
                  RM-OTC-01
                </span>
                <h3 className="text-sm font-extrabold text-zinc-900">Orden de Trabajo</h3>
              </div>
            </div>

            <div>
              <label className={labelClass}>Seleccionar una o más Órdenes de Trabajo</label>
              <MultiCombobox
                options={otOptions}
                value={selectedOtIds}
                onChange={setSelectedOtIds}
                placeholder="Buscar por código OT o equipo..."
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-3 border-t border-zinc-100">
            <button
              type="button"
              disabled={busyKey === 'ot-prev'}
              onClick={handlePreviewOt}
              className="min-h-10 rounded-xl border border-zinc-300 bg-white hover:bg-zinc-50 text-zinc-800 text-xs font-bold inline-flex items-center justify-center gap-1.5"
            >
              {busyKey === 'ot-prev' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Eye className="w-4 h-4" />}
              Visualizar
            </button>
            <button
              type="button"
              disabled={busyKey === 'ot-pdf'}
              onClick={() => handleOtExport('pdf')}
              className="min-h-10 rounded-xl bg-[#D91E1E] hover:bg-[#b91818] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
            >
              {busyKey === 'ot-pdf' ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
              PDF
            </button>
            <button
              type="button"
              disabled={busyKey === 'ot-excel'}
              onClick={() => handleOtExport('excel')}
              className="min-h-10 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-[#F8B028] text-xs font-bold inline-flex items-center justify-center gap-1.5"
            >
              {busyKey === 'ot-excel' ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileSpreadsheet className="w-4 h-4" />}
              Excel
            </button>
          </div>
        </div>

        {/* 3. RM-BTM-01 */}
        <div className="bg-white rounded-2xl border border-zinc-200 p-5 shadow-xs flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-red-50 text-[#D91E1E] border border-red-200 flex items-center justify-center shrink-0">
                <BookOpen className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[11px] font-mono font-extrabold text-[#D91E1E]">
                  RM-BTM-01
                </span>
                <h3 className="text-sm font-extrabold text-zinc-900">Bitácora de Mantenimiento</h3>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={labelClass}>Desde</label>
                <input
                  type="date"
                  value={bitDesde}
                  onChange={(e) => setBitDesde(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Hasta</label>
                <input
                  type="date"
                  value={bitHasta}
                  onChange={(e) => setBitHasta(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={labelClass}>Prioridad</label>
                <Combobox
                  options={PRIORIDADES.map((p) => ({
                    value: p,
                    label: PRIORIDAD_LABELS[p] || p,
                  }))}
                  value={bitPrioridad}
                  onChange={setBitPrioridad}
                  placeholder="Todas"
                />
              </div>
              <div>
                <label className={labelClass}>Estado</label>
                <Combobox
                  options={ESTADOS_TAREA.map((st) => ({
                    value: st,
                    label: ESTADO_TAREA_LABELS[st] || st,
                  }))}
                  value={bitEstado}
                  onChange={setBitEstado}
                  placeholder="Todos"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold text-zinc-700 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={bitConFotos}
                onChange={(e) => setBitConFotos(e.target.checked)}
                className="w-4 h-4 accent-[#D91E1E] rounded"
              />
              Incluir fotografías de evidencia en PDF/Excel
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-3 border-t border-zinc-100">
            <button
              type="button"
              disabled={busyKey === 'bit-prev'}
              onClick={handlePreviewBitacora}
              className="min-h-10 rounded-xl border border-zinc-300 bg-white hover:bg-zinc-50 text-zinc-800 text-xs font-bold inline-flex items-center justify-center gap-1.5"
            >
              {busyKey === 'bit-prev' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Eye className="w-4 h-4" />}
              Visualizar
            </button>
            <button
              type="button"
              disabled={busyKey === 'bit-pdf'}
              onClick={() => handleBitacoraExport('pdf')}
              className="min-h-10 rounded-xl bg-[#D91E1E] hover:bg-[#b91818] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
            >
              {busyKey === 'bit-pdf' ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
              PDF
            </button>
            <button
              type="button"
              disabled={busyKey === 'bit-excel'}
              onClick={() => handleBitacoraExport('excel')}
              className="min-h-10 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-[#F8B028] text-xs font-bold inline-flex items-center justify-center gap-1.5"
            >
              {busyKey === 'bit-excel' ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileSpreadsheet className="w-4 h-4" />}
              Excel
            </button>
          </div>
        </div>

        {/* 4. Reporte por Técnicos (Horas y Tareas) */}
        <div className="bg-white rounded-2xl border border-zinc-200 p-5 shadow-xs flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-red-50 text-[#D91E1E] border border-red-200 flex items-center justify-center shrink-0">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[11px] font-mono font-extrabold text-[#D91E1E]">
                  KPI-TEC-01
                </span>
                <h3 className="text-sm font-extrabold text-zinc-900">
                  Productividad por Técnico (Horas y Tareas)
                </h3>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={labelClass}>Desde</label>
                <input
                  type="date"
                  value={tecDesde}
                  onChange={(e) => setTecDesde(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Hasta</label>
                <input
                  type="date"
                  value={tecHasta}
                  onChange={(e) => setTecHasta(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label className={labelClass}>Técnico(s) / Responsable(s) (opcional)</label>
              <MultiCombobox
                options={tecnicoOptions}
                value={selectedTecIds}
                onChange={setSelectedTecIds}
                placeholder="Todos o selecciona uno o varios..."
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-3 border-t border-zinc-100">
            <button
              type="button"
              disabled={busyKey === 'tec-prev'}
              onClick={handlePreviewTecnicos}
              className="min-h-10 rounded-xl border border-zinc-300 bg-white hover:bg-zinc-50 text-zinc-800 text-xs font-bold inline-flex items-center justify-center gap-1.5"
            >
              {busyKey === 'tec-prev' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Eye className="w-4 h-4" />}
              Visualizar
            </button>
            <button
              type="button"
              disabled={busyKey === 'tec-pdf'}
              onClick={() => handleTecnicosExport('pdf')}
              className="min-h-10 rounded-xl bg-[#D91E1E] hover:bg-[#b91818] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
            >
              {busyKey === 'tec-pdf' ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
              PDF
            </button>
            <button
              type="button"
              disabled={busyKey === 'tec-excel'}
              onClick={() => handleTecnicosExport('excel')}
              className="min-h-10 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-[#F8B028] text-xs font-bold inline-flex items-center justify-center gap-1.5"
            >
              {busyKey === 'tec-excel' ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileSpreadsheet className="w-4 h-4" />}
              Excel
            </button>
          </div>
        </div>
      </div>

      {/* Panel de Vista Previa en la Web */}
      {preview && (
        <div className="bg-white rounded-2xl border-2 border-[#D91E1E]/30 shadow-md overflow-hidden">
          <div className="px-5 py-3.5 bg-zinc-50 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <img src={logoAndes} alt="ANDESFOODS" className="h-7 w-auto object-contain" />
              <span className="text-xs font-extrabold uppercase text-zinc-700">
                Vista previa en pantalla
              </span>
            </div>
            <button
              type="button"
              onClick={() => setPreview(null)}
              className="p-1.5 rounded-lg hover:bg-zinc-200 text-zinc-600"
              title="Cerrar vista previa"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 overflow-x-auto">
            {preview.type === 'plan' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-extrabold text-zinc-900">
                    RM-PSM-01 · {preview.data.anio}-S{String(preview.data.numero_semana).padStart(2, '0')} ({preview.data.fecha_inicio} al {preview.data.fecha_fin})
                  </h4>
                  <span className="text-xs text-zinc-500">
                    {(preview.data.tareas || []).length} actividad(es)
                  </span>
                </div>
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#D91E1E] text-white">
                      <th className="p-2.5">Fecha</th>
                      <th className="p-2.5">Equipo / Área</th>
                      <th className="p-2.5">Actividad</th>
                      <th className="p-2.5">Unidades</th>
                      <th className="p-2.5">Responsables</th>
                      <th className="p-2.5">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200">
                    {(preview.data.tareas || []).map((t) => (
                      <tr key={t.id} className="hover:bg-zinc-50">
                        <td className="p-2.5 font-mono">{t.fecha_programada}</td>
                        <td className="p-2.5 font-bold text-[#D91E1E]">
                          {t.activo ? `${t.activo.codigo_activo} · ${t.activo.nombre}` : t.area_equipo_texto}
                        </td>
                        <td className="p-2.5">{t.actividad}</td>
                        <td className="p-2.5">{t.unidad_ref || '—'}</td>
                        <td className="p-2.5">
                          {(t.responsables || []).map((r) => formatResponsableLabel(r)).join(', ') || '—'}
                        </td>
                        <td className="p-2.5 font-bold">{ESTADO_TAREA_LABELS[t.estado] || t.estado}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {preview.type === 'ot_list' && (
              <div className="space-y-6 text-xs">
                {(preview.data || []).map((otItem) => (
                  <div key={otItem.id} className="space-y-3 pb-5 border-b border-zinc-200 last:border-b-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-sm font-extrabold text-zinc-900">
                        RM-OTC-01 · {otItem.codigo_ot} ({otItem.estado})
                      </h4>
                      <span className="text-zinc-600">
                        Equipo: <b>{otItem.activo ? `${otItem.activo.codigo_activo} · ${otItem.activo.nombre}` : otItem.area_zona}</b>
                      </span>
                    </div>
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#D91E1E] text-white">
                          <th className="p-2.5">#</th>
                          <th className="p-2.5">Actividad</th>
                          <th className="p-2.5">Cumple</th>
                          <th className="p-2.5">Observación</th>
                          <th className="p-2.5">Auditoría</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-200">
                        {(otItem.checklist_items || []).map((c, i) => (
                          <tr key={c.id}>
                            <td className="p-2.5">{i + 1}</td>
                            <td className="p-2.5 font-semibold">{c.descripcion_tarea}</td>
                            <td className="p-2.5 font-bold">{c.completada ? 'SÍ' : 'PEND.'}</td>
                            <td className="p-2.5">{c.observacion || '—'}</td>
                            <td className="p-2.5">{c.completada_por?.nombre_completo || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200">
                        <b>Reporte Técnico:</b>
                        <p className="mt-1">{otItem.reporte_trabajo || '—'}</p>
                      </div>
                      <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200">
                        <b>Obs. Mantenimiento:</b>
                        <p className="mt-1">{otItem.observaciones_mtto || '—'}</p>
                      </div>
                      <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200">
                        <b>Obs. Inocuidad:</b>
                        <p className="mt-1">{otItem.observaciones_produccion || '—'}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {preview.type === 'bitacora' && (
              <div className="space-y-4">
                <h4 className="text-sm font-extrabold text-zinc-900">
                  RM-BTM-01 · Bitácora ({(preview.data.items || []).length} registros)
                </h4>
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#D91E1E] text-white">
                      <th className="p-2.5">Fecha</th>
                      <th className="p-2.5">Equipo / Área</th>
                      <th className="p-2.5">Actividad / Hallazgo</th>
                      <th className="p-2.5">Prioridad</th>
                      <th className="p-2.5">Estado</th>
                      <th className="p-2.5">Responsables</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200">
                    {(preview.data.items || []).map((b) => (
                      <tr key={b.id} className="hover:bg-zinc-50">
                        <td className="p-2.5 font-mono">{b.fecha_inicio}</td>
                        <td className="p-2.5 font-bold text-[#D91E1E]">
                          {b.activo ? `${b.activo.codigo_activo} · ${b.activo.nombre}` : b.equipo_texto}
                        </td>
                        <td className="p-2.5">{b.actividad_realizada}</td>
                        <td className="p-2.5 font-bold">{PRIORIDAD_LABELS[b.prioridad] || b.prioridad}</td>
                        <td className="p-2.5">{ESTADO_TAREA_LABELS[b.estado] || b.estado}</td>
                        <td className="p-2.5">
                          {(b.responsables || []).map((r) => formatResponsableLabel(r)).join(', ') || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {preview.type === 'tecnicos' && (
              <div className="space-y-4">
                <h4 className="text-sm font-extrabold text-zinc-900">
                  KPI-TEC-01 · Productividad por Técnico (Horas y Tareas)
                </h4>
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#D91E1E] text-white">
                      <th className="p-2.5">Técnico / Responsable</th>
                      <th className="p-2.5 text-center">Rol</th>
                      <th className="p-2.5 text-center">Planificación (Comp/Tot)</th>
                      <th className="p-2.5 text-center">Bitácora (Comp/Tot)</th>
                      <th className="p-2.5 text-center">OTs (Cerr/Tot)</th>
                      <th className="p-2.5 text-center">Total Tareas</th>
                      <th className="p-2.5 text-center">Horas Trabajadas</th>
                      <th className="p-2.5 text-center">Cumplimiento</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200">
                    {(preview.data.items || []).map((r) => (
                      <tr key={r.usuario_id} className="hover:bg-zinc-50">
                        <td className="p-2.5 font-bold text-zinc-900">
                          {r.codigo_tecnico ? `${r.codigo_tecnico} · ` : ''}
                          {r.nombre_completo}
                        </td>
                        <td className="p-2.5 text-center">{r.rol}</td>
                        <td className="p-2.5 text-center">
                          {r.plan_completadas} / {r.plan_total}
                        </td>
                        <td className="p-2.5 text-center">
                          {r.bitacora_completadas} / {r.bitacora_total}
                        </td>
                        <td className="p-2.5 text-center">
                          {r.ots_cerradas} / {r.ots_total}
                        </td>
                        <td className="p-2.5 text-center font-extrabold">
                          {r.total_completadas} / {r.total_tareas}
                        </td>
                        <td className="p-2.5 text-center font-extrabold text-[#D91E1E]">
                          {r.total_horas} h ({r.total_minutos} min)
                        </td>
                        <td className="p-2.5 text-center font-extrabold">{r.cumplimiento_pct}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
