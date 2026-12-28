import { useEffect, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Loader2,
  PenTool,
  Plus,
  ShieldAlert,
  Trash2,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { extractApiError, handleEvidenceImgError } from '../../api/client';
import {
  deleteTareaEvidenciaFotoRequest,
  getTareaEvidenciasRequest,
  updateTareaEvidenciasRequest,
  uploadTareaEvidenciaFotoRequest,
} from '../../api/planificacion.api';
import Modal from '../../components/ui/Modal';
import PhotoSourcePicker from '../../components/ui/PhotoSourcePicker';
import SignaturePad from '../../components/ui/SignaturePad';
import { useAuth } from '../../context/AuthContext';
import { confirmAppAction, showErrorAlert, showSuccessAlert } from '../../utils/alerts';

export default function TareaEvidenciasModal({ isOpen, onClose, tarea, onSaved }) {
  const { user: currentUser } = useAuth();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [detalle, setDetalle] = useState(null);

  const [observacion, setObservacion] = useState('');
  const [firmaImg, setFirmaImg] = useState('');
  const [conciliacionPiezas, setConciliacionPiezas] = useState([]);
  const [lightboxEv, setLightboxEv] = useState(null);

  const loadDetalle = async ({ syncFields = true } = {}) => {
    if (!tarea?.id) return;
    setLoading(true);
    try {
      const data = await getTareaEvidenciasRequest(tarea.id);
      setDetalle(data);
      if (syncFields) {
        setObservacion(data.evidencia_observacion || '');
        setFirmaImg(data.firma_tecnico_img || '');
        setConciliacionPiezas(
          Array.isArray(data.conciliacion_piezas) ? data.conciliacion_piezas : []
        );
      }
    } catch (err) {
      showErrorAlert(extractApiError(err, 'No se pudieron cargar las evidencias de la tarea.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && tarea?.id) {
      loadDetalle();
    } else {
      setDetalle(null);
      setLightboxEv(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, tarea?.id]);

  if (!isOpen || !tarea) return null;

  const responsables = detalle?.responsables || tarea.responsables || [];
  const primerResponsableId =
    detalle?.primer_responsable_id ||
    tarea.primer_responsable_id ||
    (responsables.length > 0 ? responsables[0].id : null);
  const primerResponsable = responsables.find((r) => r.id === primerResponsableId) || responsables[0];
  const isFirstTechnician = Boolean(
    currentUser && primerResponsableId && currentUser.id === primerResponsableId
  );

  const handleUploadPhoto = async (file) => {
    if (!file) return;
    setUploadingPhoto(true);
    try {
      await uploadTareaEvidenciaFotoRequest(tarea.id, file);
      await loadDetalle({ syncFields: false });
      if (onSaved) onSaved();
    } catch (err) {
      showErrorAlert(extractApiError(err, 'No se pudo subir la foto de evidencia.'));
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleDeletePhoto = async (evidenciaId) => {
    const ok = await confirmAppAction({
      title: 'Eliminar foto',
      message: '¿Eliminar esta foto de evidencia?',
      confirmLabel: 'Eliminar',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await deleteTareaEvidenciaFotoRequest(tarea.id, evidenciaId);
      await loadDetalle({ syncFields: false });
      if (onSaved) onSaved();
    } catch (err) {
      showErrorAlert(extractApiError(err, 'No se pudo eliminar la foto.'));
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!observacion.trim()) {
      showErrorAlert('Debes ingresar la observación del trabajo realizado.');
      return;
    }
    if ((detalle?.evidencias || []).length === 0) {
      showErrorAlert('Debes subir o tomar al menos una foto de evidencia.');
      return;
    }
    if (isFirstTechnician && !firmaImg) {
      showErrorAlert('Como primer técnico asignado, debes registrar tu firma antes de guardar.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        evidencia_observacion: observacion.trim(),
        conciliacion_piezas: conciliacionPiezas
          .map((p) => ({
            ingreso: (p.ingreso || '').trim(),
            egreso: (p.egreso || '').trim(),
            justificacion: (p.justificacion || '').trim(),
          }))
          .filter((p) => p.ingreso || p.egreso || p.justificacion),
      };
      if (isFirstTechnician) {
        payload.firma_tecnico_img = firmaImg || null;
      }
      await updateTareaEvidenciasRequest(tarea.id, payload);
      showSuccessAlert('Evidencias guardadas correctamente. Quedarán listas para la Orden de Trabajo.');
      if (onSaved) onSaved();
      onClose();
    } catch (err) {
      showErrorAlert(extractApiError(err, 'No se pudieron guardar las evidencias.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title="Evidencias de Ejecución"
        subtitle={
          tarea.activo
            ? `${tarea.activo.codigo_activo} · ${tarea.activo.nombre}`
            : tarea.area_equipo_texto || 'Tarea planificada'
        }
        maxWidth="max-w-2xl"
      >
        {loading && !detalle ? (
          <div className="py-12 flex flex-col items-center gap-2 text-zinc-500 text-sm">
            <Loader2 className="w-6 h-6 animate-spin text-[#D91E1E]" />
            Cargando evidencias de la tarea...
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-4">
            {/* Actividad + Equipo asignado */}
            <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 space-y-2">
              <p className="text-sm font-bold text-zinc-900">{tarea.actividad}</p>
              {responsables.length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap text-xs text-zinc-600">
                  <Users className="w-3.5 h-3.5 text-[#D91E1E] shrink-0" />
                  <span className="font-semibold">Asignados:</span>
                  {responsables.map((u) => {
                    const isFirst = u.id === primerResponsableId;
                    return (
                      <span
                        key={u.id}
                        className={`px-2 py-0.5 rounded-md font-semibold text-[11px] ${
                          isFirst
                            ? 'bg-red-100 text-[#D91E1E] border border-red-200'
                            : 'bg-white text-zinc-700 border border-zinc-200'
                        }`}
                      >
                        {u.codigo_tecnico ? `${u.codigo_tecnico} · ` : ''}
                        {u.nombre_completo}
                        {isFirst ? ' (Firma)' : ''}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 1. Observación (cualquier técnico asignado puede llenar/editar) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-zinc-700">
                  Observación del trabajo realizado *
                </label>
                {detalle?.evidencia_actualizada_por && (
                  <span className="text-[11px] text-zinc-400">
                    Por {detalle.evidencia_actualizada_por.nombre_completo} ·{' '}
                    {new Date(detalle.evidencia_actualizada_at).toLocaleString('es-EC')}
                  </span>
                )}
              </div>
              <textarea
                rows={3}
                value={observacion}
                onChange={(e) => setObservacion(e.target.value)}
                placeholder="Describe el trabajo realizado, mediciones o novedades encontradas..."
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 bg-white text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-[#D91E1E]/25 focus:border-[#D91E1E]"
              />
            </div>

            {/* 2. Fotos (cualquier técnico asignado puede subir/tomar/eliminar) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <label className="text-xs font-bold text-zinc-700 flex items-center gap-1.5">
                  <Camera className="w-4 h-4 text-[#D91E1E]" />
                  Fotos de evidencia * ({detalle?.evidencias?.length || 0})
                </label>
                <PhotoSourcePicker
                  onFileSelected={handleUploadPhoto}
                  disabled={uploadingPhoto}
                  buttonLabel={uploadingPhoto ? 'Subiendo...' : 'Subir o tomar foto'}
                />
              </div>

              {(detalle?.evidencias || []).length === 0 ? (
                <div className="rounded-xl border border-dashed border-zinc-300 bg-zinc-50 p-5 text-center text-xs text-zinc-500">
                  Aún no hay fotos cargadas. Sube o toma al menos una foto de evidencia.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {detalle.evidencias.map((ev) => (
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
                          alt="Evidencia tarea"
                          referrerPolicy="no-referrer"
                          onError={handleEvidenceImgError(ev.foto_key)}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                      </button>
                      <div className="p-1.5">
                        <p className="text-[10px] text-zinc-500 truncate">
                          {ev.subido_por?.nombre_completo}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeletePhoto(ev.id)}
                        className="absolute top-1.5 right-1.5 p-1 rounded-lg bg-white/90 text-red-700 hover:bg-red-50 shadow-xs"
                        title="Eliminar foto"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 3. Conciliación de Piezas y Partes */}
            <div className="rounded-xl border border-zinc-200 bg-white p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-extrabold text-zinc-800 flex items-center gap-1.5">
                  <Wrench className="w-4 h-4 text-[#D91E1E]" />
                  Conciliación de Piezas y Partes (opcional)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setConciliacionPiezas((prev) => [
                      ...prev,
                      { ingreso: '', egreso: '', justificacion: '' },
                    ])
                  }
                  className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-[#F8B028] text-[11px] font-bold inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Agregar pieza / parte
                </button>
              </div>

              {conciliacionPiezas.length === 0 ? (
                <p className="text-[11px] text-zinc-500">
                  Si utilizaste o reemplazaste repuestos/piezas, agrégalos aquí para que salgan en la Orden de Trabajo.
                </p>
              ) : (
                <div className="space-y-2">
                  {conciliacionPiezas.map((row, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-zinc-50 p-2 rounded-lg border border-zinc-200"
                    >
                      <span className="sm:col-span-1 text-[11px] font-mono font-bold text-zinc-500 text-center">
                        #{idx + 1}
                      </span>
                      <input
                        type="text"
                        value={row.ingreso}
                        onChange={(e) => {
                          const val = e.target.value;
                          setConciliacionPiezas((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, ingreso: val } : r))
                          );
                        }}
                        placeholder="Ingreso (ej. 2 rodamientos)"
                        className="sm:col-span-3 px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white text-xs"
                      />
                      <input
                        type="text"
                        value={row.egreso}
                        onChange={(e) => {
                          const val = e.target.value;
                          setConciliacionPiezas((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, egreso: val } : r))
                          );
                        }}
                        placeholder="Egreso (ej. 2 usados)"
                        className="sm:col-span-3 px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white text-xs"
                      />
                      <input
                        type="text"
                        value={row.justificacion}
                        onChange={(e) => {
                          const val = e.target.value;
                          setConciliacionPiezas((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, justificacion: val } : r))
                          );
                        }}
                        placeholder="Justificación..."
                        className="sm:col-span-4 px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white text-xs"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setConciliacionPiezas((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="sm:col-span-1 p-1.5 rounded-lg text-red-600 hover:bg-red-50 flex justify-center"
                        title="Quitar fila"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 4. Firma del Técnico (SOLO el primer técnico asignado) */}
            <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-extrabold text-zinc-800 flex items-center gap-1.5">
                  <PenTool className="w-4 h-4 text-[#D91E1E]" />
                  Firma del Técnico Responsable
                </span>
                {detalle?.firmado_por && (
                  <span className="text-[11px] font-semibold text-emerald-700 inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Firmado por {detalle.firmado_por.nombre_completo}
                  </span>
                )}
              </div>

              {isFirstTechnician ? (
                <SignaturePad
                  value={firmaImg}
                  onChange={setFirmaImg}
                  label="Firma (1.er técnico asignado)"
                />
              ) : (
                <div className="space-y-2">
                  <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                    <span>
                      Solo el primer técnico asignado (
                      <strong>{primerResponsable?.nombre_completo || 'No definido'}</strong>) puede
                      registrar la firma de esta tarea. Tú puedes completar las observaciones y fotos.
                    </span>
                  </div>
                  {detalle?.firma_tecnico_img && (
                    <div className="bg-white border border-zinc-200 rounded-lg p-2 flex items-center justify-center h-20">
                      <img
                        src={detalle.firma_tecnico_img}
                        alt="Firma técnico"
                        className="max-h-16 object-contain"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-zinc-200">
              <button
                type="button"
                onClick={onClose}
                className="min-h-10 px-4 rounded-xl border border-zinc-300 text-sm font-semibold text-zinc-700 hover:bg-zinc-50"
              >
                Cerrar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-10 px-5 rounded-xl bg-[#D91E1E] hover:bg-[#b91818] text-white text-sm font-bold inline-flex items-center gap-2 disabled:opacity-50"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                Guardar Evidencias
              </button>
            </div>
          </form>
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
                {new Date(lightboxEv.created_at).toLocaleString('es-EC')}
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
                alt="Evidencia tarea"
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
