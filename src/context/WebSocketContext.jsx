import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { WS_BASE_URL } from '../api/client';
import {
  getNotificacionesRequest,
  limpiarNotificacionesRequest,
  marcarNotificacionLeidaRequest,
  marcarTodasLeidasRequest,
} from '../api/notificaciones.api';
import { useAuth } from './AuthContext';

const WebSocketContext = createContext(null);

const EVENT_TITLES = {
  'planificacion.tarea_asignada': 'Nueva tarea asignada',
  'planificacion.tarea_actualizada': 'Tarea planificada actualizada',
  'planificacion.tarea_desasignada': 'Tarea reasignada',
  'planificacion.tarea_estado_actualizado': 'Avance de tarea actualizado',
  'planificacion.tarea_pausada': 'Tarea en pausa',
  'planificacion.tarea_reanudada': 'Tarea reanudada',
  'ot.asignada': 'Nueva Orden de Trabajo asignada',
  'ot.pendiente_aprobacion': 'OT pendiente de aprobación',
  'ot.lista_verificacion': 'OT lista para verificación de inocuidad',
  'ot.cerrada': 'Orden de Trabajo cerrada',
  'ot.observada': 'OT devuelta con observaciones',
  'bitacora.registrada': 'Nuevo hallazgo en Bitácora',
  'bitacora.escalada_ot': 'Bitácora escalada a OT formal',
};

function resolveNotificationRoute(event, data, userRol) {
  if (event.startsWith('planificacion.')) {
    if (
      userRol !== 'TECNICO' &&
      (event === 'planificacion.tarea_estado_actualizado' ||
        event === 'planificacion.tarea_pausada' ||
        event === 'planificacion.tarea_reanudada')
    ) {
      return '/planificacion';
    }
    return '/mis-tareas';
  }
  if (event.startsWith('ot.')) {
    return data.ot_id ? `/ordenes-trabajo?ot_id=${data.ot_id}` : '/ordenes-trabajo';
  }
  if (event.startsWith('bitacora.')) {
    if (event === 'bitacora.escalada_ot' && data.ot_id) {
      return `/ordenes-trabajo?ot_id=${data.ot_id}`;
    }
    return data.bitacora_id ? `/bitacora?bitacora_id=${data.bitacora_id}` : '/bitacora';
  }
  return '/notificaciones';
}

function mapDbNotificacion(row) {
  return {
    id: row.id,
    dbId: row.id,
    event: row.event,
    title: row.titulo,
    description: row.mensaje || '',
    route: row.ruta || '/notificaciones',
    timestamp: row.created_at,
    read: Boolean(row.leida),
  };
}

function formatIncomingWs(payload, userRol) {
  if (payload?.notificacion) {
    return mapDbNotificacion(payload.notificacion);
  }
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
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    dbId: null,
    event,
    title,
    description,
    route: resolveNotificationRoute(event, data, userRol),
    timestamp: payload?.timestamp || new Date().toISOString(),
    read: false,
  };
}

async function triggerSystemPushNotification(title, body, route, swReg, onFallbackClick) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const options = {
    body: body || 'Abre el sistema CMMS ANDESFOODS para revisar el detalle.',
    tag: `cmms-${Date.now()}`,
    data: { route: route || '/notificaciones' },
  };

  try {
    const reg = swReg || (await navigator.serviceWorker?.getRegistration());
    if (reg && 'showNotification' in reg) {
      await reg.showNotification(title, options);
      return;
    }
  } catch {
    // Fallback a Notification estándar
  }

  try {
    const n = new Notification(title, options);
    n.onclick = () => {
      window.focus();
      if (onFallbackClick) onFallbackClick(route || '/notificaciones');
      n.close();
    };
  } catch {
    // Ignorar restricciones del navegador
  }
}

export function WebSocketProvider({ children }) {
  const { token, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const userRol = user?.rol;

  const [isConnected, setIsConnected] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [activeToast, setActiveToast] = useState(null);
  const [pushPermission, setPushPermission] = useState(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });

  const wsRef = useRef(null);
  const swRegRef = useRef(null);
  const reconnectTimerRef = useRef(null);
  const toastTimerRef = useRef(null);

  // Registrar Service Worker para notificaciones Push del sistema operativo
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return undefined;

    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => {
        swRegRef.current = reg;
      })
      .catch(() => {});

    const onSwMessage = (event) => {
      if (event.data?.type === 'CMMS_NAVIGATE' && event.data.route) {
        navigate(event.data.route);
      }
    };
    navigator.serviceWorker.addEventListener('message', onSwMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onSwMessage);
  }, [navigate]);

  const showToast = useCallback((item, durationMs = 6000) => {
    setActiveToast(item);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setActiveToast(null);
    }, durationMs);
  }, []);

  const requestPushPermission = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPushPermission('unsupported');
      return 'unsupported';
    }
    try {
      const result = await Notification.requestPermission();
      setPushPermission(result);
      if (result === 'granted') {
        await triggerSystemPushNotification(
          'CMMS ANDESFOODS — Push Activadas',
          'Recibirás alertas en tu dispositivo cuando lleguen tareas u órdenes de trabajo.',
          '/notificaciones',
          swRegRef.current,
          navigate
        );
      }
      return result;
    } catch {
      return Notification.permission;
    }
  }, [navigate]);

  // Al iniciar sesión: hidratar notificaciones guardadas en BD (incluyendo las recibidas con la sesión cerrada)
  useEffect(() => {
    if (!isAuthenticated || !token) {
      setNotifications([]);
      setActiveToast(null);
      return undefined;
    }

    let cancelled = false;
    getNotificacionesRequest({ limit: 50 })
      .then((data) => {
        if (cancelled) return;
        const mapped = (data.items || []).map(mapDbNotificacion);
        setNotifications(mapped);

        if (data.unread_count > 0) {
          const newestUnread = mapped.find((n) => !n.read);
          const summaryToast =
            data.unread_count === 1 && newestUnread
              ? newestUnread
              : {
                  id: newestUnread?.id || 'offline-summary',
                  dbId: null,
                  title: `Tienes ${data.unread_count} notificaciones sin leer`,
                  description: newestUnread
                    ? `Más reciente: ${newestUnread.title} — ${newestUnread.description}`
                    : 'Revisa las novedades recibidas mientras no estabas conectado.',
                  route: '/notificaciones',
                };
          showToast(summaryToast, 8000);
          triggerSystemPushNotification(
            summaryToast.title,
            summaryToast.description,
            summaryToast.route,
            swRegRef.current,
            navigate
          );
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, token, showToast, navigate]);

  // Conexión WebSocket en tiempo real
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

            const item = formatIncomingWs(parsed, userRol);
            setNotifications((prev) => {
              const filtered = item.dbId ? prev.filter((p) => p.dbId !== item.dbId) : prev;
              return [item, ...filtered].slice(0, 60);
            });
            showToast(item, 6000);

            triggerSystemPushNotification(
              item.title,
              item.description,
              item.route,
              swRegRef.current,
              navigate
            );

            window.dispatchEvent(new CustomEvent('cmms:ws-event', { detail: parsed }));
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
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [isAuthenticated, token, userRol, showToast, navigate]);

  const markAsRead = useCallback((id) => {
    setNotifications((prev) =>
      prev.map((n) => {
        if (n.id === id) {
          if (n.dbId && !n.read) {
            marcarNotificacionLeidaRequest(n.dbId).catch(() => {});
          }
          return { ...n, read: true };
        }
        return n;
      })
    );
  }, []);

  const markAllAsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    marcarTodasLeidasRequest().catch(() => {});
  }, []);

  const clearNotifications = useCallback(() => {
    setNotifications([]);
    limpiarNotificacionesRequest().catch(() => {});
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
      pushPermission,
      requestPushPermission,
      markAsRead,
      markAllAsRead,
      clearNotifications,
      dismissToast,
    }),
    [
      isConnected,
      notifications,
      unreadCount,
      activeToast,
      pushPermission,
      requestPushPermission,
      markAsRead,
      markAllAsRead,
      clearNotifications,
      dismissToast,
    ]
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
