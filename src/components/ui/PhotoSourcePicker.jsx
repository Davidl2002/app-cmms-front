import { useEffect, useRef, useState } from 'react';
import { Camera, ImageUp, Loader2, X } from 'lucide-react';

export default function PhotoSourcePicker({
  onFileSelected,
  label = 'Tomar / Subir Foto',
  compact = false,
}) {
  const uploadInputRef = useRef(null);
  const videoRef = useRef(null);

  const [choosing, setChoosing] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [stream, setStream] = useState(null);
  const [cameraError, setCameraError] = useState('');
  const [startingCam, setStartingCam] = useState(false);

  const stopStream = (targetStream) => {
    const s = targetStream || stream;
    if (s) {
      s.getTracks().forEach((t) => t.stop());
    }
  };

  useEffect(() => {
    if (cameraOpen && stream && videoRef.current) {
      videoRef.current.srcObject = stream;
      videoRef.current.play().catch(() => {});
    }
  }, [cameraOpen, stream]);

  useEffect(() => {
    return () => {
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [stream]);

  const closeCamera = () => {
    stopStream(stream);
    setStream(null);
    setCameraOpen(false);
    setCameraError('');
  };

  const handleOpenCamera = async () => {
    setChoosing(false);
    setCameraError('');
    setCameraOpen(true);

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        'Tu navegador no permite acceso directo a la cámara en esta dirección. Usa "Subir imagen" o abre la app en localhost/HTTPS.'
      );
      return;
    }

    setStartingCam(true);
    try {
      let mediaStream;
      try {
        mediaStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
      } catch {
        mediaStream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }
      setStream(mediaStream);
    } catch (err) {
      const msg =
        err?.name === 'NotAllowedError'
          ? 'Permiso de cámara denegado. Habilita el permiso en tu navegador y vuelve a intentar.'
          : err?.name === 'NotFoundError'
            ? 'No se detectó ninguna cámara conectada en este dispositivo.'
            : 'No se pudo iniciar la cámara del dispositivo.';
      setCameraError(msg);
    } finally {
      setStartingCam(false);
    }
  };

  const handleCaptureFrame = () => {
    const video = videoRef.current;
    if (!video || !stream) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (blob) {
          const file = new File([blob], `camara_${Date.now()}.jpg`, {
            type: 'image/jpeg',
          });
          onFileSelected?.(file);
        }
        closeCamera();
      },
      'image/jpeg',
      0.9
    );
  };

  const handleInputFile = (e) => {
    const file = e.target.files?.[0];
    setChoosing(false);
    if (file) onFileSelected?.(file);
    e.target.value = '';
  };

  return (
    <>
      <input
        ref={uploadInputRef}
        type="file"
        accept="image/*"
        onChange={handleInputFile}
        className="hidden"
      />

      {!choosing ? (
        <button
          type="button"
          onClick={() => setChoosing(true)}
          className={
            compact
              ? 'px-2.5 py-1 rounded-lg border border-zinc-300 bg-white hover:bg-zinc-50 text-[11px] font-bold text-zinc-700 inline-flex items-center gap-1'
              : 'w-full min-h-10 px-3 rounded-xl border border-dashed border-zinc-400 bg-white hover:border-[#D91E1E] text-xs font-bold text-zinc-700 inline-flex items-center justify-center gap-2'
          }
        >
          <Camera className={compact ? 'w-3.5 h-3.5 text-[#D91E1E]' : 'w-4 h-4 text-[#D91E1E]'} />
          {label}
        </button>
      ) : (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleOpenCamera}
            className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#D91E1E] hover:bg-[#b91818] text-white text-[11px] font-bold inline-flex items-center justify-center gap-1"
          >
            <Camera className="w-3.5 h-3.5" /> Tomar foto
          </button>
          <button
            type="button"
            onClick={() => {
              setChoosing(false);
              uploadInputRef.current?.click();
            }}
            className="flex-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-[#F8B028] text-[11px] font-bold inline-flex items-center justify-center gap-1"
          >
            <ImageUp className="w-3.5 h-3.5" /> Subir imagen
          </button>
          <button
            type="button"
            onClick={() => setChoosing(false)}
            className="p-1.5 rounded-lg border border-zinc-300 bg-white text-zinc-500 hover:text-zinc-900"
            title="Cancelar"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {cameraOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={closeCamera}
        >
          <div
            className="max-w-lg w-full bg-white rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-zinc-200 flex items-center justify-between">
              <span className="text-sm font-extrabold text-zinc-900 inline-flex items-center gap-2">
                <Camera className="w-4 h-4 text-[#D91E1E]" /> Cámara del dispositivo
              </span>
              <button
                type="button"
                onClick={closeCamera}
                className="p-1 rounded-lg hover:bg-zinc-100 text-zinc-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-black relative aspect-video flex items-center justify-center">
              {startingCam && (
                <div className="text-white text-xs inline-flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" /> Iniciando cámara...
                </div>
              )}
              {cameraError ? (
                <div className="p-5 text-center space-y-3">
                  <p className="text-red-300 text-xs">{cameraError}</p>
                  <button
                    type="button"
                    onClick={() => {
                      closeCamera();
                      uploadInputRef.current?.click();
                    }}
                    className="px-3.5 py-2 rounded-xl bg-zinc-800 text-[#F8B028] text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <ImageUp className="w-4 h-4" /> Subir imagen desde archivo
                  </button>
                </div>
              ) : (
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
              )}
            </div>

            <div className="p-3 bg-zinc-50 border-t border-zinc-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={closeCamera}
                className="px-4 py-2 rounded-xl border border-zinc-300 bg-white text-xs font-bold text-zinc-700"
              >
                Cancelar
              </button>
              {!cameraError && (
                <button
                  type="button"
                  disabled={!stream}
                  onClick={handleCaptureFrame}
                  className="px-4 py-2 rounded-xl bg-[#D91E1E] hover:bg-[#b91818] text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Camera className="w-4 h-4" /> Capturar Foto
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
