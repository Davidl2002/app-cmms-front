import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { WS_BASE_URL } from '../api/client';
import { useAuth } from './AuthContext';

const WebSocketContext = createContext(null);

const EVENT_TITLES = {
  'planificacion.tarea_asignada': 'Nueva tarea asignada',
  'planificacion.tarea_actualizada': 'Tarea planificada actualizada',
  'planificacion.tarea_desasignada': 'Tarea reasignada',
  'planificacion.tarea_estado_actualizado': 'Avance de tarea actualizado',
  'ot.asignada': 'Nueva Orden de Trabajo asignada',
  'ot.pendiente_aprobacion': 'OT pendiente de aprobación',
  'ot.lista_verificacion': 'OT lista para verificación de inocuidad',
  'ot.cerrada': 'Orden de Trabajo cerrada',
  'ot.observada': 'OT devuelta con observaciones',
  'bitacora.registrada': 'Nuevo hallazgo en Bitácora',
  'bitacora.escalada_ot': 'Bitácora escalada a OT formal',
};

function formatNotification(payload) {
  const event = payload?.event || 'info';
  const data = payload?.data || {};
  const title = EVENT_TITLES[event] || 'Notificación del sistema';

  let description = '';
  if (data.codigo_ot) {
    description = `${data.codigo_ot}${data.activo_nombre ? ` • ${data.activo_nombre}` : ''}`;
  } else if (data.actividad) {
    description = `${data.activo_nombre || data.area_equipo_texto || 'Equipo'} • ${data.actividad}`;
  } else if (data.actividad_realizada) {
    description = `${data.activo_nombre || data.equipo_texto || 'Bitácora'} • ${data.actividad_realizada}`;
  }

  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    event,
    title,
    description,
    timestamp: payload?.timestamp || new Date().toISOString(),
    raw: data,
    read: false,
  };
}

export function WebSocketProvider({ children }) {
  const { token, isAuthenticated } = useAuth();
  const [isConnected, setIsConnected] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [activeToast, setActiveToast] = useState(null);
  const wsRef = useRef(null);
  const reconnectTimerRef = useRef(null);
  const toastTimerRef = useRef(null);

  useEffect(() => {
    if (!isAuthenticated || !token) {
      setIsConnected(false);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      return undefined;
    }

    let isUnmounted = false;

    const connectSocket = () => {
      if (isUnmounted) return;
      try {
        const socket = new WebSocket(`${WS_BASE_URL}?token=${encodeURIComponent(token)}`);
        wsRef.current = socket;

        socket.onopen = () => {
          if (!isUnmounted) setIsConnected(true);
        };

        socket.onmessage = (msgEvent) => {
          try {
            const parsed = JSON.parse(msgEvent.data);
            if (!parsed?.event || parsed.event.startsWith('ws.')) return;

            const item = formatNotification(parsed);
            setNotifications((prev) => [item, ...prev].slice(0, 50));
            setActiveToast(item);

            window.dispatchEvent(new CustomEvent('cmms:ws-event', { detail: parsed }));

            if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
            toastTimerRef.current = setTimeout(() => {
              setActiveToast(null);
            }, 5000);
          } catch {
            // Ignorar mensajes no JSON
          }
        };

        socket.onclose = () => {
          if (isUnmounted) return;
          setIsConnected(false);
          reconnectTimerRef.current = setTimeout(connectSocket, 4000);
        };

        socket.onerror = () => {
          socket.close();
        };
      } catch {
        reconnectTimerRef.current = setTimeout(connectSocket, 5000);
      }
    };

    connectSocket();

    const pingInterval = setInterval(() => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send('ping');
      }
    }, 30000);

    return () => {
      isUnmounted = true;
      clearInterval(pingInterval);
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [isAuthenticated, token]);

  const markAllAsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const clearNotifications = useCallback(() => {
    setNotifications([]);
  }, []);

  const dismissToast = useCallback(() => {
    setActiveToast(null);
  }, []);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const value = useMemo(
    () => ({
      isConnected,
      notifications,
      unreadCount,
      activeToast,
      markAllAsRead,
      clearNotifications,
      dismissToast,
    }),
    [isConnected, notifications, unreadCount, activeToast, markAllAsRead, clearNotifications, dismissToast]
  );

  return <WebSocketContext.Provider value={value}>{children}</WebSocketContext.Provider>;
}

export function useWebSocket() {
  const ctx = useContext(WebSocketContext);
  if (!ctx) {
    throw new Error('useWebSocket debe utilizarse dentro de un WebSocketProvider');
  }
  return ctx;
}
