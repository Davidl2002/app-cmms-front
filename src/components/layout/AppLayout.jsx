import { useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { BellRing, X } from 'lucide-react';
import { useWebSocket } from '../../context/WebSocketContext';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import BottomNav from './BottomNav';

export default function AppLayout() {
  const { activeToast, dismissToast, markAsRead } = useWebSocket();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    try {
      const saved = localStorage.getItem('cmms_sidebar_open');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });

  const toggleSidebar = () => {
    setSidebarOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('cmms_sidebar_open', String(next));
      } catch {
        // Ignorar errores de almacenamiento
      }
      return next;
    });
  };

  return (
    <div className="min-h-screen bg-zinc-50 flex flex-col md:flex-row">
      {/* Barra lateral en flujo Flexbox: ocultable en escritorio */}
      <Sidebar isOpen={sidebarOpen} />

      {/* Columna principal adaptable a cualquier resolución de pantalla */}
      <div className="flex-1 min-w-0 flex flex-col">
        <Topbar sidebarOpen={sidebarOpen} onToggleSidebar={toggleSidebar} />

        {/* Aviso emergente (toast) clickeable de notificación WebSocket */}
        {activeToast && (
          <div
            role="button"
            tabIndex={0}
            onClick={() => {
              markAsRead(activeToast.id);
              dismissToast();
              navigate(activeToast.route || '/notificaciones');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                markAsRead(activeToast.id);
                dismissToast();
                navigate(activeToast.route || '/notificaciones');
              }
            }}
            className="fixed top-20 right-4 left-4 sm:left-auto sm:w-96 z-50 bg-zinc-900 hover:bg-zinc-800 text-white rounded-xl shadow-2xl border-l-4 border-[#F8B028] p-3.5 flex items-start gap-3 cursor-pointer transition-colors"
          >
            <div className="w-8 h-8 rounded-lg bg-[#D91E1E]/25 text-[#F8B028] flex items-center justify-center shrink-0 mt-0.5">
              <BellRing className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-extrabold text-[#F8B028] uppercase tracking-wide">
                Alerta en Tiempo Real · Clic para abrir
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
              onClick={(e) => {
                e.stopPropagation();
                dismissToast();
              }}
              className="p-1 rounded-md text-zinc-400 hover:text-white hover:bg-white/10"
              aria-label="Cerrar alerta"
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
