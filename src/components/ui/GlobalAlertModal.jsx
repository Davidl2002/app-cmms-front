import { useEffect, useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, HelpCircle, Info, X } from 'lucide-react';

export default function GlobalAlertModal() {
  const [alert, setAlert] = useState(null);
  const [confirmState, setConfirmState] = useState(null);

  useEffect(() => {
    const onAlert = (e) => {
      const detail = e.detail;
      if (detail?.message) {
        setAlert(detail);
      }
    };
    const onConfirm = (e) => {
      const detail = e.detail;
      if (detail?.resolve) {
        setConfirmState(detail);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setAlert(null);
        setConfirmState((prev) => {
          if (prev?.resolve) prev.resolve(false);
          return null;
        });
      }
    };
    window.addEventListener('cmms:alert', onAlert);
    window.addEventListener('cmms:confirm', onConfirm);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('cmms:alert', onAlert);
      window.removeEventListener('cmms:confirm', onConfirm);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const handleConfirmChoice = (accepted) => {
    if (confirmState?.resolve) confirmState.resolve(accepted);
    setConfirmState(null);
  };

  if (confirmState) {
    const isDanger = confirmState.tone === 'danger';
    return (
      <div
        className="fixed inset-0 z-[110] bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4"
        onClick={() => handleConfirmChoice(false)}
      >
        <div
          className="w-full max-w-md bg-white rounded-2xl border border-zinc-200 shadow-2xl overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="p-5 flex items-start gap-3.5">
            <div
              className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                isDanger
                  ? 'bg-red-50 text-[#D91E1E] border-red-200'
                  : 'bg-amber-50 text-amber-600 border-amber-200'
              }`}
            >
              <HelpCircle className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-sm font-extrabold text-zinc-900">
                {confirmState.title}
              </h3>
              <p className="text-xs sm:text-sm text-zinc-700 mt-1 leading-relaxed break-words">
                {confirmState.message}
              </p>
            </div>
          </div>

          <div className="px-5 py-3 bg-zinc-50 border-t border-zinc-200 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => handleConfirmChoice(false)}
              className="px-4 py-2 rounded-xl border border-zinc-300 bg-white hover:bg-zinc-100 text-xs font-bold text-zinc-700"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => handleConfirmChoice(true)}
              className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-colors ${
                isDanger
                  ? 'bg-[#D91E1E] hover:bg-[#b91818] text-white'
                  : 'bg-zinc-900 hover:bg-zinc-800 text-[#F8B028]'
              }`}
            >
              {confirmState.confirmLabel || 'Confirmar'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!alert) return null;

  const isError = alert.type === 'error';
  const isSuccess = alert.type === 'success';
  const isWarn = alert.type === 'warning';

  const Icon = isError
    ? AlertCircle
    : isSuccess
      ? CheckCircle2
      : isWarn
        ? AlertTriangle
        : Info;

  const iconBoxClass = isError
    ? 'bg-red-50 text-[#D91E1E] border-red-200'
    : isSuccess
      ? 'bg-emerald-50 text-emerald-600 border-emerald-200'
      : isWarn
        ? 'bg-amber-50 text-amber-600 border-amber-200'
        : 'bg-zinc-100 text-zinc-700 border-zinc-200';

  const btnClass = isError
    ? 'bg-[#D91E1E] hover:bg-[#b91818] text-white'
    : isSuccess
      ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
      : 'bg-zinc-900 hover:bg-zinc-800 text-[#F8B028]';

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={() => setAlert(null)}
    >
      <div
        className="w-full max-w-md bg-white rounded-2xl border border-zinc-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 flex items-start gap-3.5">
          <div
            className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${iconBoxClass}`}
          >
            <Icon className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-sm font-extrabold text-zinc-900">
              {alert.title || (isError ? 'Atención' : isSuccess ? 'Listo' : 'Aviso')}
            </h3>
            <p className="text-xs sm:text-sm text-zinc-700 mt-1 leading-relaxed break-words">
              {alert.message}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAlert(null)}
            className="p-1 rounded-lg text-zinc-400 hover:text-zinc-800 hover:bg-zinc-100"
            title="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-3 bg-zinc-50 border-t border-zinc-200 flex justify-end">
          <button
            type="button"
            onClick={() => setAlert(null)}
            className={`px-5 py-2 rounded-xl text-xs font-extrabold transition-colors ${btnClass}`}
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
