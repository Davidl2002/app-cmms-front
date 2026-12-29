import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { handleEvidenceImgError } from '../../api/client';
import {
  ArrowUpRight,
  CheckCircle2,
  ClipboardPlus,
  Clock,
  Layers,
  Loader2,
  Pause,
  Play,
  Trash2,
  X,
} from 'lucide-react';
import {
  completarBitacoraRequest,
  deleteBitacoraEvidenciaRequest,
  generarOtDesdeBitacoraRequest,
  getBitacoraDetalleRequest,
  iniciarBitacoraRequest,
  pausarBitacoraRequest,
  reanudarBitacoraRequest,
  uploadBitacoraEvidenciaRequest,
} from '../../api/bitacora.api';
import { extractApiError } from '../../api/client';
import Modal from '../../components/ui/Modal';
import PhotoSourcePicker from '../../components/ui/PhotoSourcePicker';
import { confirmAppAction, showErrorAlert, showSuccessAlert } from '../../utils/alerts';
import { PRIORIDAD_CLASSES, PRIORIDAD_LABELS } from '../../utils/bitacora';
import { compressEvidenceImage, formatResponsableLabel } from '../../utils/ordenesTrabajo';
import {
  ESTADO_TAREA_CLASSES,
  ESTADO_TAREA_LABELS,
  formatTimer,
  getElapsedSeconds,
} from '../../utils/planificacion';

export default function BitacoraDetalleModal({
  bitacoraId,
  isOpen,
  onClose,
  currentUser,
  onUpdated,
}) {
  const navigate = useNavigate();
  const [registro, setRegistro] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busyAction, setBusyAction] = useState('');
  const [lightboxEv, setLightboxEv] = useState(null);
  const [nowMs, setNowMs] = useState(Date.now());

  const loadDetalle = async () => {
    if (!bitacoraId) return;
    setLoading(true);
    try {
      const data = await getBitacoraDetalleRequest(bitacoraId);
      setRegistro(data);
    } catch (err) {
      showErrorAlert(extractApiError(err, 'No se pudo cargar el detalle de bitácora.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && bitacoraId) {
      loadDetalle();
    }
  }, [isOpen, bitacoraId]);

  useEffect(() => {
    if (!isOpen || !registro || registro.estado !== 'EN_PROCESO' || registro.en_pausa) {
      return undefined;
    }
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [isOpen, registro?.estado, registro?.en_pausa]);

  const canModify =
    registro &&
    currentUser &&
    currentUser.rol !== 'VERIFICADOR' &&
    (['ADMIN', 'SUPERADMIN'].includes(currentUser.rol) ||
      registro.registrado_por_id === currentUser.id ||
      (registro.responsables || []).some((r) => r.id === currentUser.id));

  const canEscalate =
    registro &&
    currentUser &&
    !registro.ot_id &&
    ['ADMIN', 'SUPERADMIN'].includes(currentUser.rol);

  const handleTimerAction = async (actionFn, actionName, successMsg) => {
    if (!registro) return;
    if (actionName === 'completar' && (registro.evidencias || []).length === 0) {
      showErrorAlert(
        'Debes subir o tomar por lo menos una fotografía antes de marcar este registro como Completada.'
      );
      return;
    }
    setBusyAction(actionName);
    try {
      const updated = await actionFn(registro.id);
      setRegistro(updated);
      setNowMs(Date.now());
      if (successMsg) showSuccessAlert(successMsg);
      onUpdated?.();
    } catch (err) {
      showErrorAlert(extractApiError(err, 'No se pudo actualizar el estado del temporizador.'));
    } finally {
      setBusyAction('');
    }
  };

  const handleUploadPhoto = async (rawFile) => {
    if (!rawFile || !registro) return;
    setBusyAction('upload-ev');
    try {
      let fileToUpload = rawFile;
      try {
        fileToUpload = await compressEvidenceImage(rawFile);
      } catch {
        fileToUpload = rawFile;
      }
      const fd = new FormData();
      fd.append('archivo', fileToUpload);
      await uploadBitacoraEvidenciaRequest(registro.id, fd);
      showSuccessAlert('Fotografía adjuntada a la bitácora.');
      await loadDetalle();
      onUpdated?.();
    } catch (err) {
      showErrorAlert(extractApiError(err, 'No se pudo subir la fotografía.'));
    } finally {
      setBusyAction('');
    }
  };

  const handleDeletePhoto = async (evId) => {
    if (!registro) return;
    const ok = await confirmAppAction({
      title: 'Eliminar fotografía',
      message: '¿Seguro que deseas eliminar esta fotografía de la bitácora?',
      confirmLabel: 'Sí, eliminar',
      tone: 'danger',
    });
    if (!ok) return;
    setBusyAction(`del-ev-${evId}`);
    try {
      await deleteBitacoraEvidenciaRequest(registro.id, evId);
      showSuccessAlert('Fotografía eliminada.');
      await loadDetalle();
      onUpdated?.();
    } catch (err) {
      showErrorAlert(extractApiError(err, 'No se pudo eliminar la fotografía.'));
    } finally {
      setBusyAction('');
    }
  };

  const handleEscalarOT = async () => {
    if (!registro) return;
    const ok = await confirmAppAction({
      title: 'Escalar hallazgo a Orden de Trabajo',
      message:
        'Se creará una Orden de Trabajo formal (RM-OTC-01) vinculada a este registro de bitácora y se notificará al responsable. ¿Continuar?',
      confirmLabel: 'Sí, generar OT',
      tone: 'primary',
    });
    if (!ok) return;

    setBusyAction('escalar');
    try {
      const updated = await generarOtDesdeBitacoraRequest(registro.id, {});
      setRegistro(updated);
      showSuccessAlert(
        `Hallazgo escalado a Orden de Trabajo ${updated.orden_trabajo?.codigo_ot || ''}.`
      );
      onUpdated?.();
    } catch (err) {
      showErrorAlert(extractApiError(err, 'No se pudo escalar el registro a OT.'));
    } finally {
      setBusyAction('');
    }
  };

  const elapsedSec = registro ? getElapsedSeconds(registro, nowMs) : 0;

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={
          registro
            ? `Bitácora #${registro.id} · ${registro.anio}-S${String(registro.numero_semana).padStart(2, '0')}`
            : 'Detalle de Bitácora'
        }
        subtitle={
          registro
            ? registro.activo
              ? `${registro.activo.codigo_activo} · ${registro.activo.nombre}`
              : registro.equipo_texto || 'Registro operativo'
            : 'Cargando...'
        }
        maxWidth="max-w-3xl"
      >
        {loading && !registro ? (
          <div className="py-12 flex flex-col items-center gap-3 text-zinc-500">
            <Loader2 className="w-7 h-7 animate-spin text-[#D91E1E]" />
            <span className="text-sm font-medium">Cargando registro...</span>
          </div>
        ) : (
          registro && (
            <div className="space-y-4">
              {/* Estado, prioridad, temporizador y OT vinculada */}
              <div className="p-4 rounded-2xl bg-zinc-50 border border-zinc-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold border ${
                        PRIORIDAD_CLASSES[registro.prioridad] || 'bg-zinc-100'
                      }`}
                    >
                      Prioridad {PRIORIDAD_LABELS[registro.prioridad] || registro.prioridad}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                        registro.estado === 'EN_PROCESO' && registro.en_pausa
                          ? 'bg-amber-50 text-amber-800 border-amber-300'
                          : ESTADO_TAREA_CLASSES[registro.estado] || 'bg-zinc-100'
                      }`}
                    >
                      {registro.estado === 'EN_PROCESO' && registro.en_pausa
                        ? 'En Pausa'
                        : ESTADO_TAREA_LABELS[registro.estado] || registro.estado}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-zinc-900 text-[#F8B028] text-xs font-bold font-mono inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" /> {formatTimer(elapsedSec)}
                    </span>
                    {registro.unidad_ref && (
                      <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold inline-flex items-center gap-1">
                        <Layers className="w-3.5 h-3.5" /> {registro.unidad_ref}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-600">
                    Fecha: <b>{registro.fecha_inicio}</b>
                    {registro.fecha_fin ? ` al ${registro.fecha_fin}` : ''} · Registrado por:{' '}
                    <b>{registro.registrado_por?.nombre_completo}</b>
                  </p>
                </div>

                {currentUser?.rol !== 'TECNICO' && (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {registro.orden_trabajo ? (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          navigate(`/ordenes-trabajo?ot_id=${registro.orden_trabajo.id}`);
                        }}
                        className="px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-[#F8B028] text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        Ver {registro.orden_trabajo.codigo_ot}
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      canEscalate && (
                        <button
                          type="button"
                          disabled={busyAction === 'escalar'}
                          onClick={handleEscalarOT}
                          className="px-3.5 py-2 rounded-xl bg-[#D91E1E] hover:bg-[#b91818] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
                        >
                          {busyAction === 'escalar' ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <ClipboardPlus className="w-3.5 h-3.5" />
                          )}
                          Escalar a OT Formal
                        </button>
                      )
                    )}
                  </div>
                )}
              </div>

              {/* Controles de temporizador */}
              {canModify && registro.estado !== 'COMPLETADA' && (
                <div className="p-3 rounded-xl bg-white border border-zinc-200 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-zinc-700">
                    Control de tiempo de intervención
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {registro.estado === 'PENDIENTE' && (
                      <button
                        type="button"
                        disabled={Boolean(busyAction)}
                        onClick={() =>
                          handleTimerAction(iniciarBitacoraRequest, 'iniciar', 'Temporizador iniciado.')
                        }
                        className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <Play className="w-3.5 h-3.5" /> Iniciar
                      </button>
                    )}
                    {registro.estado === 'EN_PROCESO' && !registro.en_pausa && (
                      <button
                        type="button"
                        disabled={Boolean(busyAction)}
                        onClick={() =>
                          handleTimerAction(pausarBitacoraRequest, 'pausar', 'Temporizador en pausa.')
                        }
                        className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <Pause className="w-3.5 h-3.5" /> Pausar
                      </button>
                    )}
                    {registro.estado === 'EN_PROCESO' && registro.en_pausa && (
                      <button
                        type="button"
                        disabled={Boolean(busyAction)}
                        onClick={() =>
                          handleTimerAction(reanudarBitacoraRequest, 'reanudar', 'Temporizador reanudado.')
                        }
                        className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <Play className="w-3.5 h-3.5" /> Reanudar
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={Boolean(busyAction)}
                      onClick={() =>
                        handleTimerAction(
                          completarBitacoraRequest,
                          'completar',
                          'Registro marcado como Completado.'
                        )
                      }
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Marcar Completada
                    </button>
                  </div>
                </div>
              )}

              {/* Contenido técnico */}
              <div className="rounded-2xl border border-zinc-200 p-4 space-y-3 text-xs">
                {registro.descripcion_hallazgo && (
                  <div>
                    <p className="font-extrabold uppercase text-zinc-500 text-[11px]">
                      Hallazgo / Falla reportada
                    </p>
                    <p className="text-zinc-800 mt-0.5 leading-relaxed">
                      {registro.descripcion_hallazgo}
                    </p>
                  </div>
                )}
                <div>
                  <p className="font-extrabold uppercase text-zinc-500 text-[11px]">
                    Actividad realizada
                  </p>
                  <p className="text-sm font-semibold text-zinc-900 mt-0.5 leading-relaxed">
                    {registro.actividad_realizada}
                  </p>
                </div>
                {registro.observaciones && (
                  <div>
                    <p className="font-extrabold uppercase text-zinc-500 text-[11px]">
                      Observaciones
                    </p>
                    <p className="text-zinc-700 mt-0.5">{registro.observaciones}</p>
                  </div>
                )}
                <div>
                  <p className="font-extrabold uppercase text-zinc-500 text-[11px] mb-1">
                    Responsables
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {(registro.responsables || []).length > 0 ? (
                      registro.responsables.map((r) => (
                        <span
                          key={r.id}
                          className="px-2.5 py-0.5 rounded-lg bg-zinc-900 text-[#F8B028] text-xs font-bold"
                        >
                          {formatResponsableLabel(r)}
                        </span>
                      ))
                    ) : (
                      <span className="text-zinc-400 italic">Sin responsables asignados</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Evidencias fotográficas MinIO */}
              <div className="rounded-2xl border border-zinc-200 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h4 className="text-sm font-extrabold text-zinc-900">
                    Fotografías de Bitácora ({registro.evidencias?.length || 0}){' '}
                    {registro.estado !== 'COMPLETADA' && (
                      <span className="text-[11px] font-semibold text-[#D91E1E]">
                        (Mínimo 1 foto para completar)
                      </span>
                    )}
                  </h4>
                  {canModify && (
                    <div className="w-52">
                      <PhotoSourcePicker
                        compact
                        label={busyAction === 'upload-ev' ? 'Subiendo...' : 'Tomar / Subir Foto'}
                        onFileSelected={handleUploadPhoto}
                      />
                    </div>
                  )}
                </div>

                {(registro.evidencias || []).length === 0 ? (
                  <p className="text-xs text-zinc-400 text-center py-4">
                    No se han adjuntado fotografías a este hallazgo.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                    {registro.evidencias.map((ev) => (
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
                            alt={ev.observacion || 'Evidencia bitácora'}
                            referrerPolicy="no-referrer"
                            onError={handleEvidenceImgError(ev.foto_key)}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                        </button>
                        <div className="p-2">
                          <p className="text-[10px] text-zinc-500 truncate">
                            {ev.subido_por?.nombre_completo} ·{' '}
                            {new Date(ev.created_at).toLocaleString()}
                          </p>
                        </div>
                        {canModify && (
                          <button
                            type="button"
                            disabled={busyAction === `del-ev-${ev.id}`}
                            onClick={() => handleDeletePhoto(ev.id)}
                            className="absolute top-1.5 right-1.5 p-1.5 rounded-lg bg-white/90 text-red-700 hover:bg-red-50 shadow-xs"
                            title="Eliminar foto"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end pt-2 border-t border-zinc-200">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-10 px-4 rounded-xl border border-zinc-300 text-sm font-semibold text-zinc-700 hover:bg-zinc-50"
                >
                  Cerrar
                </button>
              </div>
            </div>
          )
        )}
      </Modal>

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
              <p className="text-xs text-zinc-600">
                {lightboxEv.subido_por?.nombre_completo} ·{' '}
                {new Date(lightboxEv.created_at).toLocaleString()}
              </p>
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
                alt="Evidencia bitácora"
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
