import { useNavigate } from 'react-router-dom';
import { ArrowRight, Bell, CheckCheck, Trash2, Wifi, WifiOff } from 'lucide-react';
import { useWebSocket } from '../../context/WebSocketContext';

export default function NotificacionesPage() {
  const navigate = useNavigate();
  const { isConnected, notifications, unreadCount, markAsRead, markAllAsRead, clearNotifications } =
    useWebSocket();

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">Centro de Notificaciones</h2>
          <p className="text-xs sm:text-sm text-slate-500">
            Alertas en tiempo real sobre asignaciones, órdenes de trabajo y bitácora.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllAsRead}
              className="min-h-10 px-3.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5"
            >
              <CheckCheck className="w-4 h-4 text-emerald-600" />
              Marcar leídas
            </button>
          )}
          {notifications.length > 0 && (
            <button
              type="button"
              onClick={clearNotifications}
              className="min-h-10 px-3.5 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-xs font-semibold text-rose-700 inline-flex items-center gap-1.5"
            >
              <Trash2 className="w-4 h-4" />
              Limpiar
            </button>
          )}
        </div>
      </div>

      <div
        className={`p-3.5 rounded-xl border flex items-center gap-2.5 text-xs font-semibold ${
          isConnected
            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
            : 'bg-amber-50 border-amber-200 text-amber-800'
        }`}
      >
        {isConnected ? <Wifi className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
        <span>
          {isConnected
            ? 'Conectado al canal WebSocket del servidor. Recibirás alertas instantáneas.'
            : 'Canal en espera de reconexión con el backend...'}
        </span>
      </div>

      {notifications.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <Bell className="w-6 h-6" />
          </div>
          <p className="text-sm font-bold text-slate-700">No tienes alertas recientes</p>
          <p className="text-xs text-slate-500">
            Cuando te asignen una tarea o envíen una OT a revisión aparecerá aquí automáticamente.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {notifications.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => {
                markAsRead(n.id);
                navigate(n.route || '/notificaciones');
              }}
              className={`w-full text-left bg-white rounded-xl border p-4 shadow-xs flex items-center justify-between gap-3 hover:border-[#D91E1E] transition-colors ${
                n.read ? 'border-zinc-200' : 'border-red-300 bg-red-50/40'
              }`}
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2">
                  {!n.read && <span className="w-2 h-2 rounded-full bg-[#D91E1E] shrink-0" />}
                  <p className="text-sm font-bold text-zinc-900">{n.title}</p>
                </div>
                {n.description && <p className="text-xs text-zinc-600">{n.description}</p>}
                <p className="text-[11px] text-zinc-400 font-mono">
                  {new Date(n.timestamp).toLocaleTimeString('es-EC')}
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#D91E1E] shrink-0">
                Abrir <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
