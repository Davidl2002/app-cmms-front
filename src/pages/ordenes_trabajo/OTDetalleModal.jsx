import { useEffect, useMemo, useRef, useState } from 'react';
import { handleEvidenceImgError } from '../../api/client';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Clock,
  FileSpreadsheet,
  FileText,
  History,
  Layers,
  Loader2,
  PenTool,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  Square,
  Trash2,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import { extractApiError } from '../../api/client';
import {
  addChecklistItemRequest,
  aprobarOtRequest,
  deleteChecklistItemRequest,
  deleteEvidenciaRequest,
  downloadOtReportRequest,
  enviarAprobacionOtRequest,
  getOrdenTrabajoDetalleRequest,
  getPlanificacionTareasRangeRequest,
  getTareasAsignadasEnOtRequest,
  iniciarOtRequest,
  observarOtRequest,
  reabrirOtRequest,
  updateChecklistItemRequest,
  updateOrdenTrabajoRequest,
  uploadEvidenciaRequest,
  verificarOtRequest,
} from '../../api/ordenesTrabajo.api';
import Combobox from '../../components/ui/Combobox';
import Modal from '../../components/ui/Modal';
import PhotoSourcePicker from '../../components/ui/PhotoSourcePicker';
import SignaturePad from '../../components/ui/SignaturePad';
import {
  confirmAppAction,
  showAppAlert,
  showErrorAlert,
  showSuccessAlert,
} from '../../utils/alerts';
import { inputClass, labelClass } from '../../utils/activos';
import {
  compressEvidenceImage,
  ESTADO_OT_CLASSES,
  ESTADO_OT_LABELS,
  formatBytes,
  formatResponsableLabel,
} from '../../utils/ordenesTrabajo';

export default function OTDetalleModal({
  otId,
  isOpen,
  onClose,
  currentUser,
  onUpdated,
}) {
  const [ot, setOt] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busyAction, setBusyAction] = useState('');

  const setError = (msg) => {
    if (msg) showErrorAlert(msg);
  };

  const flash = (msg) => {
    if (msg) showSuccessAlert(msg);
  };

  // Campos editables de reporte (con RBAC por rol)
  const [reporteTrabajo, setReporteTrabajo] = useState('');
  const [obsMtto, setObsMtto] = useState('');
  const [obsProd, setObsProd] = useState('');
  const [tiempoRealMin, setTiempoRealMin] = useState('');

  // Observaciones por actividad del checklist (se guardan al firmar/enviar)
  const [itemObsDrafts, setItemObsDrafts] = useState({});
  const [newCheckDesc, setNewCheckDesc] = useState('');
  const [availablePlanTasks, setAvailablePlanTasks] = useState([]);
  const [selectedAddPlanId, setSelectedAddPlanId] = useState('');

  // Carga de evidencia fotográfica inline por actividad (o general)
  const [activePhotoTarget, setActivePhotoTarget] = useState(null); // { key, label }
  const [compressionInfo, setCompressionInfo] = useState('');
  const [lightboxEv, setLightboxEv] = useState(null);

  // Firma digital (trazo o imagen), devolución y reapertura
  const [firmaImagen, setFirmaImagen] = useState(null);
  const [showRejectBox, setShowRejectBox] = useState(false);
  const [rejectMotivo, setRejectMotivo] = useState('');
  const [showReopenBox, setShowReopenBox] = useState(false);
  const [reopenMotivo, setReopenMotivo] = useState('');
  const [showHistorial, setShowHistorial] = useState(false);

  const hydrateFields = (data) => {
    setReporteTrabajo(data.reporte_trabajo || '');
    setObsMtto(data.observaciones_mtto || '');
    setObsProd(data.observaciones_produccion || '');
    setTiempoRealMin(data.tiempo_real_min ?? '');
    const obsMap = {};
    for (const item of data.checklist_items || []) {
      obsMap[item.id] = item.observacion || '';
    }
    setItemObsDrafts(obsMap);
  };

  const loadDetalle = async () => {
    if (!otId) return;
    setLoading(true);
    setError('');
    try {
      const data = await getOrdenTrabajoDetalleRequest(otId);
      setOt(data);
      hydrateFields(data);
    } catch (err) {
      setError(extractApiError(err, 'No se pudo cargar el detalle de la OT.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen || !otId) return;
    setFirmaImagen(null);
    setShowRejectBox(false);
    setRejectMotivo('');
    setShowReopenBox(false);
    setReopenMotivo('');
    setActivePhotoTarget(null);
    setCompressionInfo('');
    setShowHistorial(false);
    loadDetalle();
  }, [isOpen, otId]);

  const isClosed = ot?.estado === 'CERRADA';

  const isAssignedToOt = Boolean(
    ot &&
      currentUser &&
      ((ot.asignados_ids || []).includes(currentUser.id) ||
        ot.realizado_por_id === currentUser.id)
  );

  // Todos los asignados a la OT (técnicos y/o jefe si está asignado) pueden llenar actividades, observaciones y fotos
  const canEditReporteTecnico =
    Boolean(ot && currentUser && !isClosed) &&
    ['ABIERTA', 'EN_PROCESO'].includes(ot?.estado) &&
    (currentUser?.rol === 'TECNICO' || isAssignedToOt);

  const canEditFieldWork = canEditReporteTecnico;

  const canEditObsMtto =
    Boolean(ot && currentUser && !isClosed && currentUser?.rol === 'ADMIN');

  const canEditObsProd =
    Boolean(ot && currentUser && !isClosed && currentUser?.rol === 'VERIFICADOR');

  const canReopen =
    Boolean(
      ot &&
        currentUser &&
        ['ADMIN', 'SUPERADMIN'].includes(currentUser.rol) &&
        ['PENDIENTE_APROBACION', 'CERRADA'].includes(ot.estado)
    );

  // Cada rol firma exclusivamente su propio paso (o el responsable asignado en paso 1)
  const canSignTech =
    ot &&
    currentUser &&
    ['ABIERTA', 'EN_PROCESO'].includes(ot.estado) &&
    !ot.firma_realizado_img &&
    (currentUser.rol === 'TECNICO' || isAssignedToOt);

  const canApproveAdmin =
    ot &&
    currentUser &&
    ['ADMIN', 'SUPERADMIN'].includes(currentUser.rol) &&
    (ot.estado === 'PENDIENTE_APROBACION' ||
      (ot.estado === 'EN_PROCESO' && Boolean(ot.firma_realizado_img))) &&
    !ot.aprobado_por_id;

  const canVerifyQuality =
    ot &&
    currentUser &&
    currentUser.rol === 'VERIFICADOR' &&
    ot.estado === 'PENDIENTE_APROBACION' &&
    Boolean(ot.aprobado_por_id) &&
    !ot.verificado_por_id;

  const canManageChecklist =
    Boolean(
      ot &&
        currentUser &&
        ['ADMIN', 'SUPERADMIN'].includes(currentUser.rol) &&
        ['ABIERTA', 'EN_PROCESO'].includes(ot.estado)
    );

  const loadUnassignedPlanTasks = async () => {
    try {
      const [tasks, assignedMap] = await Promise.all([
        getPlanificacionTareasRangeRequest({}),
        getTareasAsignadasEnOtRequest().catch(() => ({})),
      ]);
      const free = (tasks || []).filter(
        (t) => !assignedMap[t.id] && t.estado === 'COMPLETADA'
      );
      setAvailablePlanTasks(free);
    } catch {
      setAvailablePlanTasks([]);
    }
  };

  useEffect(() => {
    if (isOpen && canManageChecklist) {
      loadUnassignedPlanTasks();
    }
  }, [isOpen, canManageChecklist]);

  const checklistStats = useMemo(() => {
    const items = ot?.checklist_items || [];
    const total = items.length;
    const done = items.filter((i) => i.completada).length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return { total, done, pct };
  }, [ot]);

  const handleToggleChecklist = async (item) => {
    if (!canEditReporteTecnico) return;
    const obsText = (itemObsDrafts[item.id] ?? item.observacion ?? '').trim();
    if (!item.completada && !obsText) {
      setError('Escribe la observación obligatoria de esta actividad antes de marcarla como completada.');
      return;
    }
    setBusyAction(`chk-${item.id}`);
    setError('');
    try {
      const updated = await updateChecklistItemRequest(ot.id, item.id, {
        completada: !item.completada,
        observacion: obsText || null,
      });
      setOt((prev) => ({
        ...prev,
        checklist_items: prev.checklist_items.map((c) => (c.id === updated.id ? updated : c)),
      }));
      loadDetalle();
      onUpdated?.();
    } catch (err) {
      setError(extractApiError(err, 'No se pudo actualizar el ítem del checklist.'));
    } finally {
      setBusyAction('');
    }
  };

  const handleAddChecklistItem = async () => {
    const clean = newCheckDesc.trim();
    if (!ot) return;
    if (!selectedAddPlanId && clean.length < 2) return;
    setBusyAction('add-chk');
    setError('');
    try {
      const payload = selectedAddPlanId
        ? { planificacion_tarea_id: Number(selectedAddPlanId) }
        : { descripcion_tarea: clean };
      const created = await addChecklistItemRequest(ot.id, payload);
      setOt((prev) => ({
        ...prev,
        checklist_items: [...prev.checklist_items, created],
      }));
      setItemObsDrafts((prev) => ({ ...prev, [created.id]: '' }));
      setNewCheckDesc('');
      setSelectedAddPlanId('');
      if (canManageChecklist) loadUnassignedPlanTasks();
      await loadDetalle();
      onUpdated?.();
    } catch (err) {
      setError(extractApiError(err, 'No se pudo agregar la actividad.'));
    } finally {
      setBusyAction('');
    }
  };

  const handleDeleteChecklistItem = async (item) => {
    if (!ot) return;
    const ok = await confirmAppAction({
      title: 'Eliminar actividad de OT',
      message: `¿Seguro que deseas quitar "${item.descripcion_tarea}" de esta Orden de Trabajo?`,
      confirmLabel: 'Sí, eliminar',
      tone: 'danger',
    });
    if (!ok) return;
    setBusyAction(`del-chk-${item.id}`);
    setError('');
    try {
      await deleteChecklistItemRequest(ot.id, item.id);
      flash('Actividad removida de la OT.');
      if (canManageChecklist) loadUnassignedPlanTasks();
      await loadDetalle();
      onUpdated?.();
    } catch (err) {
      setError(extractApiError(err, 'No se pudo quitar la actividad.'));
    } finally {
      setBusyAction('');
    }
  };

  const syncPendingChecklistObs = async () => {
    if (!ot || !canEditReporteTecnico) return;
    for (const item of ot.checklist_items || []) {
      const draftVal = (itemObsDrafts[item.id] ?? '').trim() || null;
      const currentVal = (item.observacion || '').trim() || null;
      if (draftVal !== currentVal) {
        await updateChecklistItemRequest(ot.id, item.id, {
          completada: item.completada,
          observacion: draftVal,
        });
      }
    }
  };

  const handleExport = async (formato) => {
    if (!ot) return;
    setBusyAction(`exp-${formato}`);
    setError('');
    try {
      // Garantiza que observaciones recién escritas aparezcan en el PDF/Excel incluso antes de firmar
      await syncPendingChecklistObs();
      const patch = {};
      if (canEditReporteTecnico) {
        patch.reporte_trabajo = reporteTrabajo.trim() || null;
        patch.tiempo_real_min = tiempoRealMin !== '' ? Number(tiempoRealMin) : null;
      }
      if (canEditObsMtto) patch.observaciones_mtto = obsMtto.trim() || null;
      if (canEditObsProd) patch.observaciones_produccion = obsProd.trim() || null;
      if (Object.keys(patch).length > 0) {
        await updateOrdenTrabajoRequest(ot.id, patch);
      }

      await downloadOtReportRequest(ot.id, formato, ot.codigo_ot);
    } catch (err) {
      setError(extractApiError(err, `No se pudo generar el ${formato.toUpperCase()} de la OT.`));
    } finally {
      setBusyAction('');
    }
  };

  const openPhotoUploaderFor = (key, label) => {
    setActivePhotoTarget({ key, label });
    setCompressionInfo('');
  };

  const handleDirectPhotoUpload = async (rawFile, targetOverride = null) => {
    const target = targetOverride || activePhotoTarget;
    if (!rawFile || !ot || !target) return;
    setError('');
    setBusyAction('upload-ev');
    setCompressionInfo('Comprimiendo y subiendo imagen...');
    try {
      let fileToUpload = rawFile;
      try {
        fileToUpload = await compressEvidenceImage(rawFile);
      } catch {
        fileToUpload = rawFile;
      }
      const fd = new FormData();
      fd.append('archivo', fileToUpload);
      if (target.label) {
        fd.append('area_equipo_detalle', target.label.slice(0, 120));
      }
      await uploadEvidenciaRequest(ot.id, fd);
      setActivePhotoTarget(null);
      setCompressionInfo('');
      flash('Fotografía subida a MinIO (S3).');
      await loadDetalle();
      onUpdated?.();
    } catch (err) {
      setError(extractApiError(err, 'No se pudo subir la fotografía.'));
    } finally {
      setBusyAction('');
      setCompressionInfo('');
    }
  };

  const handleDeleteEvidence = async (evId) => {
    if (!ot) return;
    const targetEv = (ot.evidencias || []).find((e) => e.id === evId);
    const targetLabel = (targetEv?.area_equipo_detalle || '').trim();
    const isActivityPhoto = (ot.checklist_items || []).some(
      (item) => item.descripcion_tarea.slice(0, 120).trim() === targetLabel
    );
    const sameTargetCount = (ot.evidencias || []).filter(
      (e) => (e.area_equipo_detalle || '').trim() === targetLabel
    ).length;
    const leavesActivityEmpty = isActivityPhoto && sameTargetCount <= 1;
    const leavesOtEmpty = (ot.evidencias || []).length <= 1;

    const ok = await confirmAppAction({
      title: leavesActivityEmpty
        ? 'Eliminar única foto de la actividad'
        : leavesOtEmpty
          ? 'Eliminar última fotografía'
          : 'Eliminar fotografía',
      message: leavesActivityEmpty
        ? 'Esta es la única fotografía de esta actividad. Si la eliminas, deberás subir otra foto para esta actividad antes de firmar y enviar. ¿Continuar?'
        : leavesOtEmpty
          ? 'Esta es la única fotografía de la OT. Si la eliminas, deberás subir otra antes de firmar y enviar. ¿Continuar?'
          : '¿Seguro que deseas eliminar esta fotografía de evidencia?',
      confirmLabel: 'Sí, eliminar',
      tone: 'danger',
    });
    if (!ok) return;
    setBusyAction(`del-ev-${evId}`);
    try {
      await deleteEvidenciaRequest(ot.id, evId);
      await loadDetalle();
      onUpdated?.();
      if (leavesActivityEmpty) {
        showAppAlert({
          type: 'warning',
          title: 'Actividad sin fotografía',
          message:
            'La fotografía fue eliminada. Cada actividad debe tener por lo menos una foto antes de firmar y enviar la OT.',
        });
      } else if (leavesOtEmpty) {
        showAppAlert({
          type: 'warning',
          title: 'OT sin fotografías',
          message:
            'La fotografía fue eliminada. Debes subir o tomar por lo menos una fotografía antes de firmar y enviar la OT.',
        });
      } else {
        flash('Evidencia eliminada.');
      }
    } catch (err) {
      setError(extractApiError(err, 'No se pudo eliminar la evidencia.'));
    } finally {
      setBusyAction('');
    }
  };

  const handleIniciar = async () => {
    if (!ot) return;
    setBusyAction('iniciar');
    setError('');
    try {
      const updated = await iniciarOtRequest(ot.id);
      setOt(updated);
      flash('Orden de Trabajo iniciada.');
      onUpdated?.();
    } catch (err) {
      setError(extractApiError(err, 'No se pudo iniciar la OT.'));
    } finally {
      setBusyAction('');
    }
  };

  const preservedSignatureForSigner = useMemo(() => {
    if (!ot) return null;
    if (canSignTech) return ot.firma_realizado_img || null;
    if (canApproveAdmin) return ot.firma_aprobado_img || null;
    if (canVerifyQuality) return ot.firma_verificado_img || null;
    return null;
  }, [ot, canSignTech, canApproveAdmin, canVerifyQuality]);

  const handleEnviarAprobacion = async () => {
    if (!ot) return;
    const missingObs = (ot.checklist_items || []).filter(
      (item) => !(itemObsDrafts[item.id] ?? item.observacion ?? '').trim()
    );
    if (missingObs.length > 0) {
      setError(
        `Falta completar la observación obligatoria en ${missingObs.length} actividad(es) del checklist antes de firmar.`
      );
      return;
    }
    if (!reporteTrabajo.trim()) {
      setError('El Reporte del trabajo (Técnico) es obligatorio antes de firmar y enviar.');
      return;
    }
    const items = ot.checklist_items || [];
    if (items.length > 0) {
      const missingPhotoItems = items.filter((item) => {
        const actLabel = item.descripcion_tarea.slice(0, 120).trim();
        return !(ot.evidencias || []).some(
          (ev) => (ev.area_equipo_detalle || '').trim() === actLabel
        );
      });
      if (missingPhotoItems.length > 0) {
        setError(
          `Cada actividad debe tener por lo menos una fotografía. Falta foto en ${missingPhotoItems.length} actividad(es).`
        );
        return;
      }
    } else if (!ot.evidencias || ot.evidencias.length === 0) {
      setError('Debes subir o tomar por lo menos una fotografía de evidencia antes de firmar y enviar la OT.');
      return;
    }
    if (!firmaImagen) {
      setError('Debes trazar tu firma o subir/tomar una imagen de firma antes de enviar.');
      return;
    }
    setBusyAction('enviar');
    setError('');
    try {
      await syncPendingChecklistObs();
      const updated = await enviarAprobacionOtRequest(ot.id, {
        reporte_trabajo: reporteTrabajo.trim(),
        tiempo_real_min: tiempoRealMin !== '' ? Number(tiempoRealMin) : null,
        firma_imagen: firmaImagen,
      });
      setOt(updated);
      hydrateFields(updated);
      setFirmaImagen(null);
      flash('Firma técnica registrada. OT enviada al Jefe de Mantenimiento.');
      onUpdated?.();
    } catch (err) {
      setError(extractApiError(err, 'No se pudo enviar la OT a aprobación.'));
    } finally {
      setBusyAction('');
    }
  };

  const handleAprobar = async () => {
    if (!ot) return;
    if (!obsMtto.trim()) {
      setError('Las Observaciones de Mantenimiento son obligatorias antes de aprobar.');
      return;
    }
    if (!firmaImagen) {
      setError('El Jefe de Mantenimiento debe trazar su firma o subir/tomar una imagen de firma.');
      return;
    }
    setBusyAction('aprobar');
    setError('');
    try {
      const updated = await aprobarOtRequest(ot.id, {
        observaciones_mtto: obsMtto.trim(),
        firma_imagen: firmaImagen,
      });
      setOt(updated);
      hydrateFields(updated);
      setFirmaImagen(null);
      flash('Firma de Jefatura registrada. Notificada a Calidad / Inocuidad.');
      onUpdated?.();
    } catch (err) {
      setError(extractApiError(err, 'No se pudo aprobar la OT.'));
    } finally {
      setBusyAction('');
    }
  };

  const handleVerificar = async () => {
    if (!ot) return;
    if (!firmaImagen) {
      setError('Debes trazar tu firma o subir/tomar una imagen de firma para cerrar la OT.');
      return;
    }
    setBusyAction('verificar');
    setError('');
    try {
      const updated = await verificarOtRequest(ot.id, {
        observaciones_produccion: obsProd.trim() || null,
        firma_imagen: firmaImagen,
      });
      setOt(updated);
      hydrateFields(updated);
      setFirmaImagen(null);
      flash('Verificación de inocuidad registrada. OT CERRADA.');
      onUpdated?.();
    } catch (err) {
      setError(extractApiError(err, 'No se pudo cerrar la OT.'));
    } finally {
      setBusyAction('');
    }
  };

  const handleObservar = async () => {
    if (!ot || rejectMotivo.trim().length < 3) {
      setError('Escribe un motivo de observación (mínimo 3 caracteres).');
      return;
    }
    setBusyAction('observar');
    setError('');
    try {
      const updated = await observarOtRequest(ot.id, rejectMotivo.trim());
      setOt(updated);
      hydrateFields(updated);
      setShowRejectBox(false);
      setRejectMotivo('');
      flash('OT devuelta a En Proceso con observaciones.');
      onUpdated?.();
    } catch (err) {
      setError(extractApiError(err, 'No se pudo devolver la OT.'));
    } finally {
      setBusyAction('');
    }
  };

  const handleReabrir = async () => {
    if (!ot) return;
    setBusyAction('reabrir');
    setError('');
    try {
      const motivo =
        reopenMotivo.trim() || 'Reabierta por Jefatura de Mantenimiento para edición.';
      const updated = await reabrirOtRequest(ot.id, motivo);
      setOt(updated);
      hydrateFields(updated);
      setShowReopenBox(false);
      setReopenMotivo('');
      flash('OT reabierta. Los técnicos ya pueden editar actividades y fotos nuevamente.');
      onUpdated?.();
    } catch (err) {
      setError(extractApiError(err, 'No se pudo reabrir la OT.'));
    } finally {
      setBusyAction('');
    }
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={ot ? `Orden de Trabajo ${ot.codigo_ot}` : 'Detalle Orden de Trabajo'}
        subtitle={
          ot
            ? `${ot.activo ? `${ot.activo.codigo_activo} · ${ot.activo.nombre}` : ot.area_zona || 'General'} · Emisión ${ot.fecha_emision}`
            : 'Cargando información...'
        }
        maxWidth="max-w-4xl"
      >
        {loading && !ot ? (
          <div className="py-12 flex flex-col items-center gap-3 text-zinc-500">
            <Loader2 className="w-7 h-7 animate-spin text-[#D91E1E]" />
            <span className="text-sm font-medium">Cargando RM-OTC-01...</span>
          </div>
        ) : (
          ot && (
            <div className="space-y-5">
              {/* Cabecera automática de equipo, área, estado y botón Reabrir (ADMIN) */}
              <div className="p-4 rounded-2xl bg-zinc-50 border border-zinc-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold border ${
                        ESTADO_OT_CLASSES[ot.estado] || 'bg-zinc-100'
                      }`}
                    >
                      {ESTADO_OT_LABELS[ot.estado] || ot.estado}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-zinc-900 text-[#F8B028] text-xs font-bold">
                      {ot.tipo_mantenimiento}
                    </span>
                    {ot.unidad_ref && (
                      <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold inline-flex items-center gap-1">
                        <Layers className="w-3.5 h-3.5" />
                        {ot.unidad_ref}
                        {ot.cantidad_unidades ? ` (×${ot.cantidad_unidades})` : ''}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-600">
                    Área / Zona: <b>{ot.area_zona || '—'}</b> · Código Equipo:{' '}
                    <b>{ot.codigo_interno_equipo || '—'}</b> · Responsable:{' '}
                    <b>{formatResponsableLabel(ot.realizado_por)}</b>
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <button
                    type="button"
                    disabled={busyAction === 'exp-pdf'}
                    onClick={() => handleExport('pdf')}
                    className="min-h-9.5 px-3 rounded-xl border border-zinc-300 bg-white hover:bg-zinc-100 text-xs font-bold text-zinc-800 inline-flex items-center gap-1.5"
                    title="Descargar RM-OTC-01 en PDF"
                  >
                    {busyAction === 'exp-pdf' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <FileText className="w-3.5 h-3.5 text-[#D91E1E]" />
                    )}
                    PDF
                  </button>
                  <button
                    type="button"
                    disabled={busyAction === 'exp-excel'}
                    onClick={() => handleExport('excel')}
                    className="min-h-9.5 px-3 rounded-xl border border-zinc-300 bg-white hover:bg-zinc-100 text-xs font-bold text-zinc-800 inline-flex items-center gap-1.5"
                    title="Descargar RM-OTC-01 en Excel"
                  >
                    {busyAction === 'exp-excel' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                    )}
                    Excel
                  </button>

                  {ot.estado === 'ABIERTA' && canEditReporteTecnico && (
                    <button
                      type="button"
                      disabled={busyAction === 'iniciar'}
                      onClick={handleIniciar}
                      className="min-h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
                    >
                      {busyAction === 'iniciar' ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Play className="w-4 h-4" />
                      )}
                      Iniciar Ejecución
                    </button>
                  )}

                  {canReopen && (
                    <button
                      type="button"
                      onClick={() => setShowReopenBox((v) => !v)}
                      className="min-h-10 px-3.5 rounded-xl border border-amber-400 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Unlock className="w-4 h-4" /> Reabrir OT para edición
                    </button>
                  )}
                </div>
              </div>

              {showReopenBox && canReopen && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 space-y-2">
                  <label className={labelClass}>
                    Motivo de reapertura (opcional — los técnicos podrán editar de nuevo)
                  </label>
                  <input
                    type="text"
                    value={reopenMotivo}
                    onChange={(e) => setReopenMotivo(e.target.value)}
                    placeholder="Ej. Faltó adjuntar fotografía del rodamiento o completar observación..."
                    className={inputClass}
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowReopenBox(false)}
                      className="px-3 py-1.5 rounded-lg border border-zinc-300 bg-white text-xs font-bold"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      disabled={busyAction === 'reabrir'}
                      onClick={handleReabrir}
                      className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      {busyAction === 'reabrir' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      Confirmar Reapertura
                    </button>
                  </div>
                </div>
              )}

              {/* Checklist Operativo con foto directa al lado de cada actividad */}
              <div className="rounded-2xl border border-zinc-200 overflow-hidden">
                <div className="px-4 py-3 bg-zinc-50 border-b border-zinc-200 flex items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-extrabold text-zinc-900">
                      Actividades / Checklist Operativo ({checklistStats.done} / {checklistStats.total})
                    </h4>
                    <div className="w-48 h-1.5 bg-zinc-200 rounded-full mt-1 overflow-hidden">
                      <div
                        className="h-full bg-[#D91E1E] transition-all"
                        style={{ width: `${checklistStats.pct}%` }}
                      />
                    </div>
                  </div>
                  <span className="text-xs font-extrabold text-zinc-600">
                    {checklistStats.pct}%
                  </span>
                </div>

                <div className="divide-y divide-zinc-100">
                  {(ot.checklist_items || []).length === 0 ? (
                    <p className="p-4 text-xs text-zinc-400 text-center">
                      Sin ítems en el checklist.
                    </p>
                  ) : (
                    ot.checklist_items.map((item) => {
                      const actLabel = item.descripcion_tarea.slice(0, 120);
                      const targetKey = `item-${item.id}`;
                      const isUploadingThis = activePhotoTarget?.key === targetKey;
                      const itemPhotos = (ot.evidencias || []).filter(
                        (ev) => ev.area_equipo_detalle === actLabel
                      );

                      return (
                        <div
                          key={item.id}
                          className={`px-4 py-3 space-y-2.5 ${
                            item.completada ? 'bg-emerald-50/40' : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3 flex-1 min-w-0">
                              <button
                                type="button"
                                disabled={!canEditReporteTecnico || busyAction === `chk-${item.id}`}
                                onClick={() => handleToggleChecklist(item)}
                                className="mt-0.5 text-zinc-700 hover:text-[#D91E1E] disabled:opacity-50"
                              >
                                {item.completada ? (
                                  <CheckSquare className="w-5 h-5 text-emerald-600" />
                                ) : (
                                  <Square className="w-5 h-5 text-zinc-400" />
                                )}
                              </button>
                              <div className="flex-1 min-w-0">
                                <p
                                  className={`text-xs font-semibold ${
                                    item.completada ? 'line-through text-zinc-500' : 'text-zinc-900'
                                  }`}
                                >
                                  {item.descripcion_tarea}
                                </p>
                                {item.completada && item.completada_por && (
                                  <p className="text-[11px] text-emerald-700 mt-0.5">
                                    Completado por <b>{item.completada_por.nombre_completo}</b>
                                    {item.completada_at
                                      ? ` · ${new Date(item.completada_at).toLocaleString()}`
                                      : ''}
                                  </p>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {canEditFieldWork && currentUser?.rol !== 'VERIFICADOR' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    isUploadingThis
                                      ? setActivePhotoTarget(null)
                                      : openPhotoUploaderFor(targetKey, actLabel)
                                  }
                                  className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors ${
                                    isUploadingThis
                                      ? 'bg-[#D91E1E] text-white border-[#D91E1E]'
                                      : itemPhotos.length === 0
                                        ? 'bg-red-50 border-red-300 text-[#D91E1E] hover:bg-red-100'
                                        : 'bg-white border-zinc-300 text-zinc-700 hover:border-[#D91E1E] hover:text-[#D91E1E]'
                                  }`}
                                  title="Subir fotografía obligatoria para esta actividad"
                                >
                                  <Camera className="w-3.5 h-3.5" />
                                  {itemPhotos.length > 0 ? `Foto (${itemPhotos.length})` : 'Foto *'}
                                </button>
                              )}
                              {canManageChecklist && (
                                <button
                                  type="button"
                                  disabled={busyAction === `del-chk-${item.id}`}
                                  onClick={() => handleDeleteChecklistItem(item)}
                                  className="p-1.5 rounded-lg border border-zinc-200 bg-white text-zinc-400 hover:text-red-700 hover:border-red-200"
                                  title="Quitar actividad de la OT"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Observación obligatoria de esta actividad */}
                          <div className="pl-8">
                            <input
                              type="text"
                              disabled={!canEditReporteTecnico}
                              value={itemObsDrafts[item.id] ?? ''}
                              onChange={(e) =>
                                setItemObsDrafts((prev) => ({
                                  ...prev,
                                  [item.id]: e.target.value,
                                }))
                              }
                              placeholder="Observación de esta actividad (obligatoria) *"
                              className="w-full px-3 py-1.5 rounded-lg border border-zinc-200 bg-white text-xs text-zinc-800 disabled:bg-zinc-100"
                            />
                          </div>

                          {/* Selector inline de foto (Cámara o Subir archivo, sin observación por foto) */}
                          {isUploadingThis && (
                            <div className="ml-8 p-3 rounded-xl bg-zinc-50 border border-[#D91E1E]/40 space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-bold text-zinc-700">
                                  Adjuntar fotografía a esta actividad
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setActivePhotoTarget(null)}
                                  className="text-[11px] font-bold text-zinc-500 hover:text-zinc-900"
                                >
                                  Cerrar
                                </button>
                              </div>
                              <PhotoSourcePicker
                                label={
                                  busyAction === 'upload-ev'
                                    ? 'Subiendo fotografía...'
                                    : 'Tomar foto / Subir imagen'
                                }
                                onFileSelected={(f) => handleDirectPhotoUpload(f, { key: targetKey, label: actLabel })}
                              />
                              {compressionInfo && (
                                <p className="text-[11px] text-emerald-700 font-semibold">
                                  {compressionInfo}
                                </p>
                              )}
                            </div>
                          )}

                          {/* Miniaturas de fotos de esta actividad */}
                          {itemPhotos.length > 0 && (
                            <div className="pl-8 flex flex-wrap gap-2">
                              {itemPhotos.map((ev) => (
                                <div
                                  key={ev.id}
                                  className="relative w-20 h-20 rounded-lg border border-zinc-200 overflow-hidden bg-zinc-100 group"
                                >
                                  <button
                                    type="button"
                                    onClick={() => setLightboxEv(ev)}
                                    className="w-full h-full block"
                                    title={`${ev.observacion} (${ev.subido_por?.nombre_completo})`}
                                  >
                                    <img
                                      src={ev.foto_url}
                                      alt={ev.observacion}
                                      referrerPolicy="no-referrer"
                                      onError={handleEvidenceImgError(ev.foto_key)}
                                      className="w-full h-full object-cover"
                                    />
                                  </button>
                                  {canEditReporteTecnico &&
                                    (currentUser?.rol === 'ADMIN' ||
                                      ev.subido_por_id === currentUser?.id) && (
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteEvidence(ev.id)}
                                        className="absolute top-0.5 right-0.5 p-1 rounded bg-white/90 text-red-700 opacity-0 group-hover:opacity-100 transition-opacity"
                                        title="Eliminar foto"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </button>
                                    )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                {(canEditReporteTecnico || canManageChecklist) && (
                  <div className="p-3 bg-zinc-50 border-t border-zinc-200 space-y-2">
                    {canManageChecklist && availablePlanTasks.length > 0 && (
                      <div className="flex flex-col sm:flex-row gap-2">
                        <div className="flex-1">
                          <Combobox
                            options={availablePlanTasks.map((t) => ({
                              value: t.id,
                              label: `[${t.fecha_programada}] ${
                                t.activo ? t.activo.codigo_activo : t.area_equipo_texto || 'General'
                              } — ${t.actividad}`,
                            }))}
                            value={selectedAddPlanId}
                            onChange={(v) => {
                              setSelectedAddPlanId(v);
                              if (v) setNewCheckDesc('');
                            }}
                            placeholder="Agregar actividad planificada disponible (no asignada a otra OT)..."
                          />
                        </div>
                        {selectedAddPlanId && (
                          <button
                            type="button"
                            disabled={busyAction === 'add-chk'}
                            onClick={handleAddChecklistItem}
                            className="px-3.5 py-2 rounded-xl bg-[#D91E1E] text-white text-xs font-bold inline-flex items-center gap-1 shrink-0"
                          >
                            <Plus className="w-4 h-4" /> Incluir en OT
                          </button>
                        )}
                      </div>
                    )}
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={newCheckDesc}
                        onChange={(e) => {
                          setNewCheckDesc(e.target.value);
                          if (e.target.value) setSelectedAddPlanId('');
                        }}
                        placeholder="O escribir una nueva actividad manual..."
                        className={inputClass}
                      />
                      <button
                        type="button"
                        disabled={busyAction === 'add-chk' || !newCheckDesc.trim()}
                        onClick={handleAddChecklistItem}
                        className="px-3.5 rounded-xl bg-zinc-900 text-[#F8B028] text-xs font-bold inline-flex items-center gap-1 shrink-0 disabled:opacity-50"
                      >
                        <Plus className="w-4 h-4" /> Agregar
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Reporte de trabajo y Observaciones con RBAC estricto */}
              <div className="rounded-2xl border border-zinc-200 p-4 space-y-3">
                <h4 className="text-sm font-extrabold text-zinc-900">
                  Reporte Técnico y Observaciones por Rol
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div className="sm:col-span-3">
                    <label className={labelClass}>Reporte del trabajo (Técnico) *</label>
                    <textarea
                      rows={2}
                      disabled={!canEditReporteTecnico}
                      value={reporteTrabajo}
                      onChange={(e) => setReporteTrabajo(e.target.value)}
                      placeholder="Obligatorio: detalla el trabajo ejecutado, repuestos o ajustes..."
                      className={`${inputClass} py-2 disabled:bg-zinc-100`}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Tiempo real (min)</label>
                    <div className="relative">
                      <Clock className="w-4 h-4 text-zinc-400 absolute left-3 top-3" />
                      <input
                        type="number"
                        min={0}
                        disabled={!canEditReporteTecnico}
                        value={tiempoRealMin}
                        onChange={(e) => setTiempoRealMin(e.target.value)}
                        placeholder="Ej. 45"
                        className={`${inputClass} pl-9 disabled:bg-zinc-100`}
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={labelClass}>
                      Observaciones de Mantenimiento (Solo Jefe Mtto) *
                    </label>
                    <input
                      type="text"
                      disabled={!canEditObsMtto}
                      value={obsMtto}
                      onChange={(e) => setObsMtto(e.target.value)}
                      placeholder={
                        canEditObsMtto
                          ? 'Obligatorio antes de aprobar la OT...'
                          : 'Llenado exclusivamente por Jefe de Mantenimiento'
                      }
                      className={`${inputClass} disabled:bg-zinc-100`}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>
                      Observaciones Inocuidad / Calidad (Opcional — Verificador)
                    </label>
                    <input
                      type="text"
                      disabled={!canEditObsProd}
                      value={obsProd}
                      onChange={(e) => setObsProd(e.target.value)}
                      placeholder={
                        canEditObsProd
                          ? 'Opcional (o escribe aquí si devuelves la OT al Jefe)...'
                          : 'Llenado exclusivamente por Verificador de Calidad'
                      }
                      className={`${inputClass} disabled:bg-zinc-100`}
                    />
                  </div>
                </div>
              </div>

              {/* Galería consolidada de evidencias (con botón opcional de foto general) */}
              <div className="rounded-2xl border border-zinc-200 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <h4 className="text-sm font-extrabold text-zinc-900">
                      Galería de Evidencias ({ot.evidencias?.length || 0})
                    </h4>
                    <p className="text-[11px] text-zinc-500">
                      Cada fotografía registra quién y cuándo la subió.
                    </p>
                  </div>
                  {canEditFieldWork && currentUser?.rol !== 'VERIFICADOR' && (
                    <button
                      type="button"
                      onClick={() =>
                        activePhotoTarget?.key === 'general'
                          ? setActivePhotoTarget(null)
                          : openPhotoUploaderFor(
                              'general',
                              ot.activo
                                ? `${ot.activo.codigo_activo} · ${ot.activo.nombre}`
                                : ot.area_zona || 'General'
                            )
                      }
                      className="px-3 py-1.5 rounded-xl border border-zinc-300 bg-white hover:border-[#D91E1E] text-xs font-bold text-zinc-700 inline-flex items-center gap-1.5"
                    >
                      <Camera className="w-3.5 h-3.5 text-[#D91E1E]" /> Foto general de OT
                    </button>
                  )}
                </div>

                {activePhotoTarget?.key === 'general' && (
                  <div className="p-3 rounded-xl bg-zinc-50 border border-[#D91E1E]/40 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-zinc-700">
                        Adjuntar fotografía general de la OT
                      </span>
                      <button
                        type="button"
                        onClick={() => setActivePhotoTarget(null)}
                        className="text-[11px] font-bold text-zinc-500 hover:text-zinc-900"
                      >
                        Cerrar
                      </button>
                    </div>
                    <PhotoSourcePicker
                      label={
                        busyAction === 'upload-ev'
                          ? 'Subiendo fotografía...'
                          : 'Tomar foto / Subir imagen'
                      }
                      onFileSelected={(f) => handleDirectPhotoUpload(f, activePhotoTarget)}
                    />
                    {compressionInfo && (
                      <p className="text-[11px] text-emerald-700 font-semibold">
                        {compressionInfo}
                      </p>
                    )}
                  </div>
                )}

                {(ot.evidencias || []).length === 0 ? (
                  <p className="text-xs text-zinc-400 text-center py-3">
                    Aún no se han cargado fotografías de evidencia.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                    {ot.evidencias.map((ev) => (
                      <div
                        key={ev.id}
                        className="group relative rounded-xl border border-zinc-200 overflow-hidden bg-white shadow-xs"
                      >
                        <button
                          type="button"
                          onClick={() => setLightboxEv(ev)}
                          className="block w-full aspect-square bg-zinc-100 overflow-hidden"
                        >
                          <img
                            src={ev.foto_url}
                            alt={ev.observacion}
                            referrerPolicy="no-referrer"
                            onError={handleEvidenceImgError(ev.foto_key)}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                        </button>
                        <div className="p-2 space-y-0.5">
                          <p className="text-[11px] font-bold text-[#D91E1E] line-clamp-2">
                            {ev.area_equipo_detalle || 'Evidencia general'}
                          </p>
                          <p className="text-[10px] text-zinc-500 truncate">
                            {ev.subido_por?.nombre_completo} ·{' '}
                            {new Date(ev.created_at).toLocaleString()}
                          </p>
                        </div>
                        {canEditReporteTecnico &&
                          (currentUser?.rol === 'ADMIN' || ev.subido_por_id === currentUser?.id) && (
                            <button
                              type="button"
                              onClick={() => handleDeleteEvidence(ev.id)}
                              className="absolute top-1.5 right-1.5 p-1.5 rounded-lg bg-white/90 text-red-700 hover:bg-red-50 shadow-xs"
                              title="Eliminar evidencia"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Flujo de 3 Firmas Digitales (cada rol su firma exclusiva) */}
              <div className="rounded-2xl border border-zinc-200 p-4 space-y-4 bg-zinc-50/70">
                <h4 className="text-sm font-extrabold text-zinc-900">
                  Flujo de 3 Firmas Digitales (cada rol firma exclusivamente su paso)
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {/* Firma 1: Técnico */}
                  <div
                    className={`p-3 rounded-xl border space-y-1.5 ${
                      ot.firma_realizado_img || (ot.estado !== 'ABIERTA' && ot.estado !== 'EN_PROCESO')
                        ? 'bg-emerald-50 border-emerald-200'
                        : 'bg-white border-zinc-200'
                    }`}
                  >
                    <p className="text-[11px] font-extrabold uppercase text-zinc-500">
                      1. Firma Técnico Ejecutor
                    </p>
                    {ot.firma_realizado_img && (
                      <div className="bg-white border border-emerald-200 rounded-lg p-1.5 flex items-center justify-center h-14">
                        <img
                          src={ot.firma_realizado_img}
                          alt="Firma técnico"
                          className="max-h-12 object-contain"
                        />
                      </div>
                    )}
                    <p className="text-xs font-bold text-zinc-900">
                      {ot.realizado_por ? formatResponsableLabel(ot.realizado_por) : 'Pendiente'}
                    </p>
                    <p className="text-[11px] text-zinc-500">
                      {ot.fecha_fin
                        ? `Firmada: ${new Date(ot.fecha_fin).toLocaleString()}`
                        : ot.firma_realizado_img
                          ? 'Firmada en tarea'
                          : 'En ejecución'}
                    </p>
                  </div>

                  {/* Firma 2: Jefe Mtto */}
                  <div
                    className={`p-3 rounded-xl border space-y-1.5 ${
                      ot.aprobado_por_id
                        ? 'bg-emerald-50 border-emerald-200'
                        : 'bg-white border-zinc-200'
                    }`}
                  >
                    <p className="text-[11px] font-extrabold uppercase text-zinc-500">
                      2. Firma Jefe Mantenimiento
                    </p>
                    {ot.firma_aprobado_img && (
                      <div className="bg-white border border-emerald-200 rounded-lg p-1.5 flex items-center justify-center h-14">
                        <img
                          src={ot.firma_aprobado_img}
                          alt="Firma jefe"
                          className="max-h-12 object-contain"
                        />
                      </div>
                    )}
                    <p className="text-xs font-bold text-zinc-900">
                      {ot.aprobado_por ? ot.aprobado_por.nombre_completo : 'Pendiente de firma'}
                    </p>
                    <p className="text-[11px] text-zinc-500">
                      {ot.aprobado_at
                        ? `Aprobada: ${new Date(ot.aprobado_at).toLocaleString()}`
                        : 'Exclusivo rol ADMIN'}
                    </p>
                  </div>

                  {/* Firma 3: Calidad / Inocuidad */}
                  <div
                    className={`p-3 rounded-xl border space-y-1.5 ${
                      ot.verificado_por_id
                        ? 'bg-emerald-50 border-emerald-200'
                        : 'bg-white border-zinc-200'
                    }`}
                  >
                    <p className="text-[11px] font-extrabold uppercase text-zinc-500">
                      3. Firma Verificador Calidad
                    </p>
                    {ot.firma_verificado_img && (
                      <div className="bg-white border border-emerald-200 rounded-lg p-1.5 flex items-center justify-center h-14">
                        <img
                          src={ot.firma_verificado_img}
                          alt="Firma verificador"
                          className="max-h-12 object-contain"
                        />
                      </div>
                    )}
                    <p className="text-xs font-bold text-zinc-900">
                      {ot.verificado_por
                        ? ot.verificado_por.nombre_completo
                        : 'Pendiente de cierre'}
                    </p>
                    <p className="text-[11px] text-zinc-500">
                      {ot.verificado_at
                        ? `Cerrada: ${new Date(ot.verificado_at).toLocaleString()}`
                        : 'Exclusivo rol VERIFICADOR'}
                    </p>
                  </div>
                </div>

                {/* Pad de firma para el rol que le corresponde firmar en este estado */}
                {!isClosed && (canSignTech || canApproveAdmin || canVerifyQuality) && (
                  <div className="p-3.5 rounded-xl bg-white border border-zinc-200 space-y-3">
                    <SignaturePad
                      initialValue={preservedSignatureForSigner}
                      onChange={setFirmaImagen}
                    />

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-zinc-100">
                      {(canApproveAdmin || canVerifyQuality) && (
                        <button
                          type="button"
                          onClick={() => setShowRejectBox((v) => !v)}
                          className="min-h-10 px-4 rounded-xl border border-red-300 text-red-700 hover:bg-red-50 text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <RotateCcw className="w-4 h-4" /> Devolver con Observaciones
                        </button>
                      )}

                      {canSignTech && (
                        <button
                          type="button"
                          disabled={busyAction === 'enviar'}
                          onClick={handleEnviarAprobacion}
                          className="min-h-10 px-4 rounded-xl bg-[#D91E1E] hover:bg-[#b91818] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
                        >
                          {busyAction === 'enviar' ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <PenTool className="w-4 h-4" />
                          )}
                          Firmar Técnico y Enviar a Aprobación
                        </button>
                      )}

                      {canApproveAdmin && (
                        <button
                          type="button"
                          disabled={busyAction === 'aprobar'}
                          onClick={handleAprobar}
                          className="min-h-10 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-[#F8B028] text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
                        >
                          {busyAction === 'aprobar' ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <PenTool className="w-4 h-4" />
                          )}
                          Firmar Aprobación (Jefe Mtto)
                        </button>
                      )}

                      {canVerifyQuality && (
                        <button
                          type="button"
                          disabled={busyAction === 'verificar'}
                          onClick={handleVerificar}
                          className="min-h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
                        >
                          {busyAction === 'verificar' ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <ShieldCheck className="w-4 h-4" />
                          )}
                          Verificar Inocuidad y Cerrar OT
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {showRejectBox && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 space-y-2">
                    <label className={labelClass}>Motivo de devolución *</label>
                    <textarea
                      rows={2}
                      value={rejectMotivo}
                      onChange={(e) => setRejectMotivo(e.target.value)}
                      placeholder="Indica qué falta completar o corregir..."
                      className={`${inputClass} py-2`}
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowRejectBox(false)}
                        className="px-3 py-1.5 rounded-lg border border-zinc-300 bg-white text-xs font-bold"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        disabled={busyAction === 'observar'}
                        onClick={handleObservar}
                        className="px-3.5 py-1.5 rounded-lg bg-[#D91E1E] text-white text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        {busyAction === 'observar' && (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        )}
                        Confirmar Devolución
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Control de Cambios / Auditoría */}
              <div className="rounded-2xl border border-zinc-200 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowHistorial((v) => !v)}
                  className="w-full px-4 py-3 bg-zinc-50 hover:bg-zinc-100 flex items-center justify-between text-xs font-extrabold text-zinc-800"
                >
                  <span className="inline-flex items-center gap-2">
                    <History className="w-4 h-4 text-[#D91E1E]" />
                    Control de Cambios y Auditoría ({ot.historial?.length || 0} eventos)
                  </span>
                  {showHistorial ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>
                {showHistorial && (
                  <div className="divide-y divide-zinc-100 max-h-60 overflow-y-auto bg-white">
                    {(ot.historial || []).length === 0 ? (
                      <p className="p-4 text-xs text-zinc-400 text-center">
                        Sin eventos registrados todavía.
                      </p>
                    ) : (
                      ot.historial.map((h) => (
                        <div key={h.id} className="px-4 py-2.5 text-xs space-y-0.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-zinc-900">
                              {h.usuario ? formatResponsableLabel(h.usuario) : 'Sistema'}{' '}
                              <span className="ml-1 px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-600 text-[10px] font-mono">
                                {h.accion}
                              </span>
                            </span>
                            <span className="text-[11px] text-zinc-400 font-mono">
                              {new Date(h.created_at).toLocaleString()}
                            </span>
                          </div>
                          <p className="text-zinc-600">{h.detalle}</p>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* Barra inferior */}
              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-zinc-200">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-10.5 px-4 rounded-xl border border-zinc-300 text-sm font-semibold text-zinc-700 hover:bg-zinc-50"
                >
                  Cerrar
                </button>
              </div>
            </div>
          )
        )}
      </Modal>

      {/* Lightbox de foto */}
      {lightboxEv && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setLightboxEv(null)}
        >
          <div
            className="max-w-3xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-zinc-200 flex items-center justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-zinc-900">
                  {lightboxEv.area_equipo_detalle || 'Evidencia de OT'}
                </p>
                <p className="text-xs text-zinc-500">
                  {lightboxEv.subido_por?.nombre_completo} ·{' '}
                  {new Date(lightboxEv.created_at).toLocaleString()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxEv(null)}
                className="p-1.5 rounded-lg hover:bg-zinc-100 text-zinc-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-zinc-950 flex items-center justify-center max-h-[75vh]">
              <img
                src={lightboxEv.foto_url}
                alt={lightboxEv.observacion}
                referrerPolicy="no-referrer"
                onError={handleEvidenceImgError(lightboxEv.foto_key)}
                className="max-h-[75vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
