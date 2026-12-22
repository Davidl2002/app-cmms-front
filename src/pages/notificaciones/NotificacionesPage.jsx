import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  BellRing,
  CheckCheck,
  CheckCircle2,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useWebSocket } from '../../context/WebSocketContext';

export default function NotificacionesPage() {
  const navigate = useNavigate();
  const {
    isConnected,
    notifications,
    unreadCount,
    pushPermission,
    requestPushPermission,
    markAsRead,
    markAllAsRead,
    clearNotifications,
  } = useWebSocket();

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-zinc-900">Centro de Notificaciones</h2>
          <p className="text-xs sm:text-sm text-zinc-500">
            Historial sincronizado (incluye alertas recibidas con la sesión cerrada) y notificaciones Push.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {pushPermission === 'default' && (
            <button
              type="button"
              onClick={requestPushPermission}
              className="min-h-10 px-3.5 rounded-xl bg-[#D91E1E] hover:bg-[#b91818] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs"
            >
              <BellRing className="w-4 h-4" />
              Activar Push en este dispositivo
            </button>
          )}
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllAsRead}
              className="min-h-10 px-3.5 rounded-xl border border-zinc-300 bg-white hover:bg-zinc-50 text-xs font-semibold text-zinc-700 inline-flex items-center gap-1.5"
            >
              <CheckCheck className="w-4 h-4 text-emerald-600" />
              Marcar leídas
            </button>
          )}
          {notifications.length > 0 && (
            <button
              type="button"
              onClick={clearNotifications}
              className="min-h-10 px-3.5 rounded-xl border border-red-200 bg-white hover:bg-red-50 text-xs font-semibold text-red-700 inline-flex items-center gap-1.5"
            >
              <Trash2 className="w-4 h-4" />
              Limpiar
            </button>
          )}
        </div>
      </div>

      {/* Estado de canal en vivo + estado Push */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div
          className={`p-3.5 rounded-xl border flex items-center gap-2.5 text-xs font-semibold ${
            isConnected
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-amber-50 border-amber-200 text-amber-800'
          }`}
        >
          {isConnected ? <Wifi className="w-4 h-4 shrink-0" /> : <WifiOff className="w-4 h-4 shrink-0" />}
          <span>
            {isConnected
              ? 'Canal WebSocket conectado en tiempo real.'
              : 'Reconectando canal en vivo con el servidor...'}
          </span>
        </div>

        <div
          className={`p-3.5 rounded-xl border flex items-center justify-between gap-2.5 text-xs font-semibold ${
            pushPermission === 'granted'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : pushPermission === 'denied'
              ? 'bg-red-50 border-red-200 text-red-800'
              : 'bg-zinc-100 border-zinc-200 text-zinc-700'
          }`}
        >
          <span className="flex items-center gap-2">
            {pushPermission === 'granted' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <BellRing className="w-4 h-4 shrink-0" />
            )}
            {pushPermission === 'granted'
              ? 'Notificaciones Push del navegador activas.'
              : pushPermission === 'denied'
              ? 'Notificaciones Push bloqueadas en el navegador.'
              : 'Activa las notificaciones Push para avisos del sistema operativo.'}
          </span>
          {pushPermission === 'default' && (
            <button
              type="button"
              onClick={requestPushPermission}
              className="underline font-bold text-[#D91E1E] shrink-0"
            >
              Permitir
            </button>
          )}
        </div>
      </div>

      {notifications.length === 0 ? (
        <div className="bg-white rounded-2xl border border-zinc-200 p-12 text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-zinc-100 text-zinc-400 flex items-center justify-center mx-auto">
            <Bell className="w-6 h-6" />
          </div>
          <p className="text-sm font-bold text-zinc-700">No tienes alertas pendientes</p>
          <p className="text-xs text-zinc-500">
            Incluso si cierras sesión o apagas el teléfono, las asignaciones nuevas quedarán guardadas aquí.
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
                  {new Date(n.timestamp).toLocaleString('es-EC')}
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
