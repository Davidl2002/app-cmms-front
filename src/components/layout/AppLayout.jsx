import { Outlet } from 'react-router-dom';
import { BellRing, X } from 'lucide-react';
import { useWebSocket } from '../../context/WebSocketContext';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import BottomNav from './BottomNav';

export default function AppLayout() {
  const { activeToast, dismissToast } = useWebSocket();

  return (
    <div className="min-h-screen bg-zinc-50 flex flex-col md:flex-row">
      {/* Barra lateral en flujo Flexbox: imposible que se superponga al contenido */}
      <Sidebar />

      {/* Columna principal adaptable a cualquier resolución de pantalla */}
      <div className="flex-1 min-w-0 flex flex-col">
        <Topbar />

        {/* Aviso emergente (toast) de notificación WebSocket en tiempo real */}
        {activeToast && (
          <div className="fixed top-20 right-4 left-4 sm:left-auto sm:w-96 z-50 bg-zinc-900 text-white rounded-xl shadow-2xl border-l-4 border-[#F8B028] p-3.5 flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#D91E1E]/25 text-[#F8B028] flex items-center justify-center shrink-0 mt-0.5">
              <BellRing className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-extrabold text-[#F8B028] uppercase tracking-wide">
                Alerta en Tiempo Real
              </p>
              <p className="text-sm font-semibold truncate mt-0.5">{activeToast.title}</p>
              {activeToast.description && (
                <p className="text-xs text-zinc-300 line-clamp-2 mt-0.5">
                  {activeToast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={dismissToast}
              className="p-1 rounded-md text-zinc-400 hover:text-white hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 pb-24 md:pb-10">
          <Outlet />
        </main>
      </div>

      <BottomNav />
    </div>
  );
}
