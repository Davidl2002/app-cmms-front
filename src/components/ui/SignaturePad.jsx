import { useCallback, useEffect, useRef, useState } from 'react';
import { Eraser, PenTool } from 'lucide-react';
import PhotoSourcePicker from './PhotoSourcePicker';

export default function SignaturePad({ initialValue = null, onChange }) {
  const canvasRef = useRef(null);
  const drawingRef = useRef(false);
  const hasStrokeRef = useRef(false);
  const [uploadedPreview, setUploadedPreview] = useState(initialValue || '');

  const initCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#18181B';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    hasStrokeRef.current = false;
  }, []);

  useEffect(() => {
    setUploadedPreview(initialValue || '');
    onChange?.(initialValue || null);
  }, [initialValue]);

  useEffect(() => {
    if (!uploadedPreview) {
      initCanvas();
    }
  }, [uploadedPreview, initCanvas]);

  const getPos = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const startDraw = (e) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const { x, y } = getPos(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    drawingRef.current = true;
  };

  const moveDraw = (e) => {
    if (!drawingRef.current || !canvasRef.current) return;
    e.preventDefault();
    const ctx = canvasRef.current.getContext('2d');
    const { x, y } = getPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
    hasStrokeRef.current = true;
  };

  const endDraw = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    if (hasStrokeRef.current && canvasRef.current) {
      onChange?.(canvasRef.current.toDataURL('image/png'));
    }
  };

  const clearPad = () => {
    hasStrokeRef.current = false;
    drawingRef.current = false;
    if (uploadedPreview) {
      setUploadedPreview('');
    } else {
      initCanvas();
    }
    onChange?.(null);
  };

  const handleSignatureFile = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const targetCanvas = document.createElement('canvas');
        const maxW = 480;
        const scale = Math.min(1, maxW / img.width);
        targetCanvas.width = Math.round(img.width * scale);
        targetCanvas.height = Math.round(img.height * scale);
        const ctx = targetCanvas.getContext('2d');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, targetCanvas.width, targetCanvas.height);
        ctx.drawImage(img, 0, 0, targetCanvas.width, targetCanvas.height);
        const dataUrl = targetCanvas.toDataURL('image/png');
        setUploadedPreview(dataUrl);
        hasStrokeRef.current = false;
        onChange?.(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-[11px] font-bold text-zinc-600 inline-flex items-center gap-1">
          <PenTool className="w-3.5 h-3.5 text-[#D91E1E]" />
          Dibuja tu firma o sube una imagen
        </span>
        <div className="flex items-center gap-2">
          <PhotoSourcePicker
            compact
            label="Foto / Imagen de firma"
            onFileSelected={handleSignatureFile}
          />
          <button
            type="button"
            onClick={clearPad}
            className="px-2.5 py-1 rounded-lg border border-zinc-300 bg-white hover:bg-zinc-50 text-[11px] font-bold text-zinc-600 inline-flex items-center gap-1"
          >
            <Eraser className="w-3.5 h-3.5" /> Limpiar
          </button>
        </div>
      </div>

      {uploadedPreview ? (
        <div className="h-28 rounded-xl border border-zinc-300 bg-white flex items-center justify-center p-2 overflow-hidden">
          <img
            src={uploadedPreview}
            alt="Firma cargada"
            className="max-h-24 w-auto object-contain"
          />
        </div>
      ) : (
        <canvas
          ref={canvasRef}
          width={520}
          height={130}
          onMouseDown={startDraw}
          onMouseMove={moveDraw}
          onMouseUp={endDraw}
          onMouseLeave={endDraw}
          onTouchStart={startDraw}
          onTouchMove={moveDraw}
          onTouchEnd={endDraw}
          className="w-full h-28 rounded-xl border border-zinc-300 bg-white cursor-crosshair touch-none"
        />
      )}
    </div>
  );
}
