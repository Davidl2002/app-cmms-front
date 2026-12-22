import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { WS_BASE_URL } from '../api/client';
import {
  getNotificacionesRequest,
  getVapidPublicKeyRequest,
  limpiarNotificacionesRequest,
  marcarNotificacionLeidaRequest,
  marcarTodasLeidasRequest,
  subscribePushRequest,
} from '../api/notificaciones.api';
import { useAuth } from './AuthContext';

const WebSocketContext = createContext(null);
const SYNC_CHANNEL_NAME = 'cmms-notifications-sync';
const CLAIM_PREFIX = 'cmms_notif_claimed_';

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

let sharedAudioCtx = null;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  return sharedAudioCtx;
}

function unlockAudioContext() {
  try {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  } catch {
    // Ignorar si el navegador bloquea AudioContext
  }
}

function playNotificationSound() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;
    const tones = [
      { freq: 880, start: 0, duration: 0.14 },
      { freq: 1174.66, start: 0.13, duration: 0.22 },
    ];
    tones.forEach(({ freq, start, duration }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + start);
      gain.gain.setValueAtTime(0.001, now + start);
      gain.gain.exponentialRampToValueAtTime(0.22, now + start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + start);
      osc.stop(now + start + duration + 0.02);
    });
  } catch {
    // Ignorar errores de reproducción de audio
  }
}

function claimNotificationAlert(dbId) {
  if (!dbId || typeof window === 'undefined') return true;
  try {
    const now = Date.now();
    const key = `${CLAIM_PREFIX}${dbId}`;
    const existing = window.localStorage.getItem(key);
    if (existing && now - Number(existing) < 5 * 60 * 1000) {
      return false;
    }
    window.localStorage.setItem(key, String(now));
    // Limpiar marcas antiguas (> 5 min) de forma ligera
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(CLAIM_PREFIX)) {
        const ts = Number(window.localStorage.getItem(k) || 0);
        if (now - ts > 5 * 60 * 1000) {
          window.localStorage.removeItem(k);
        }
      }
    }
    return true;
  } catch {
    return true;
  }
}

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

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function ensurePushSubscription(swReg) {
  if (
    typeof window === 'undefined' ||
    !('serviceWorker' in navigator) ||
    !('PushManager' in window) ||
    Notification.permission !== 'granted'
  ) {
    return false;
  }
  try {
    const reg = swReg || (await navigator.serviceWorker.ready);
    if (!reg?.pushManager) return false;

    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      const { public_key: publicKey } = await getVapidPublicKeyRequest();
      if (!publicKey) return false;
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
    }
    const jsonSub = sub.toJSON();
    if (jsonSub?.endpoint && jsonSub?.keys?.p256dh && jsonSub?.keys?.auth) {
      await subscribePushRequest({
        endpoint: jsonSub.endpoint,
        keys: {
          p256dh: jsonSub.keys.p256dh,
          auth: jsonSub.keys.auth,
        },
      });
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

async function triggerSystemPushNotification(title, body, route, swReg, onFallbackClick, tag) {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { ok: false, reason: 'unsupported' };
  }
  if (Notification.permission !== 'granted') {
    return { ok: false, reason: `permission_${Notification.permission}` };
  }

  const options = {
    body: body || 'Abre el sistema CMMS ANDESFOODS para revisar el detalle.',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    tag: tag || `cmms-${Date.now()}`,
    renotify: true,
    requireInteraction: true,
    silent: false,
    data: { route: route || '/notificaciones' },
  };

  // En escritorio, new Notification() muestra el aviso directo del navegador sin depender del proxy SW.
  // En Android Chrome, new Notification() lanza Illegal constructor y pasa al fallback de ServiceWorker.
  try {
    const n = new Notification(title, options);
    n.onclick = () => {
      window.focus();
      if (onFallbackClick) onFallbackClick(route || '/notificaciones');
      n.close();
    };
    return { ok: true, method: 'notification' };
  } catch {
    // Fallback a ServiceWorkerRegistration.showNotification (móvil / restricciones)
  }

  try {
    let reg = swReg;
    if (!reg && navigator.serviceWorker) {
      reg = (await navigator.serviceWorker.getRegistration()) || (await navigator.serviceWorker.ready);
    }
    if (reg && reg.active && 'showNotification' in reg) {
      await reg.showNotification(title, { ...options, vibrate: [200, 100, 200] });
      return { ok: true, method: 'service_worker' };
    }
  } catch (err) {
    return { ok: false, reason: err?.message || 'sw_error' };
  }

  return { ok: false, reason: 'unavailable' };
}

export function WebSocketProvider({ children }) {
  const { token, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const userRol = user?.rol;
  const userId = user?.id;

  const [isConnected, setIsConnected] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [activeToast, setActiveToast] = useState(null);
  const [pushPermission, setPushPermission] = useState(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [isPipOpen, setIsPipOpen] = useState(false);

  const wsRef = useRef(null);
  const swRegRef = useRef(null);
  const syncChannelRef = useRef(null);
  const pipWindowRef = useRef(null);
  const reconnectTimerRef = useRef(null);
  const toastTimerRef = useRef(null);
  const lastSyncAtRef = useRef(0);

  // Desbloquear AudioContext en el primer gesto del usuario para permitir sonido en segundo plano
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onGesture = () => unlockAudioContext();
    window.addEventListener('pointerdown', onGesture, { passive: true });
    window.addEventListener('keydown', onGesture, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', onGesture);
      window.removeEventListener('keydown', onGesture);
    };
  }, []);

  // Registrar Service Worker para notificaciones Push del sistema operativo
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return undefined;

    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => {
        swRegRef.current = reg;
        if (isAuthenticated && token && Notification.permission === 'granted') {
          ensurePushSubscription(reg).then(setPushSubscribed);
        }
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

  // Canal de sincronización entre pestañas/ventanas del mismo navegador
  useEffect(() => {
    if (typeof window === 'undefined' || !('BroadcastChannel' in window)) return undefined;
    const channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
    syncChannelRef.current = channel;

    channel.onmessage = (event) => {
      const msg = event.data;
      if (!msg?.type) return;
      if (msg.type === 'MARK_READ') {
        setNotifications((prev) =>
          prev.map((n) =>
            n.id === msg.id || (msg.dbId && n.dbId === msg.dbId) ? { ...n, read: true } : n
          )
        );
        setActiveToast((prev) =>
          prev && (prev.id === msg.id || (msg.dbId && prev.dbId === msg.dbId)) ? null : prev
        );
      } else if (msg.type === 'MARK_ALL_READ') {
        setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
        setActiveToast(null);
      } else if (msg.type === 'CLEAR_ALL') {
        setNotifications([]);
        setActiveToast(null);
      } else if (msg.type === 'DISMISS_TOAST') {
        setActiveToast(null);
      }
    };

    return () => {
      channel.close();
      syncChannelRef.current = null;
    };
  }, []);

  const broadcastSync = useCallback((payload) => {
    try {
      syncChannelRef.current?.postMessage(payload);
    } catch {
      // Ignorar errores de BroadcastChannel
    }
  }, []);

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
    unlockAudioContext();
    try {
      const result = await Notification.requestPermission();
      setPushPermission(result);
      if (result === 'granted') {
        const ok = await ensurePushSubscription(swRegRef.current);
        setPushSubscribed(ok);
        playNotificationSound();
        await triggerSystemPushNotification(
          'CMMS ANDESFOODS — Push Activadas',
          'Recibirás alertas y sonido en tu dispositivo cuando lleguen tareas u órdenes de trabajo.',
          '/notificaciones',
          swRegRef.current,
          navigate,
          'cmms-push-enabled'
        );
      }
      return result;
    } catch {
      return Notification.permission;
    }
  }, [navigate]);

  const testNotification = useCallback(async () => {
    unlockAudioContext();
    playNotificationSound();
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      const perm = await Notification.requestPermission();
      setPushPermission(perm);
    }
    return triggerSystemPushNotification(
      'CMMS ANDESFOODS — Prueba de alerta',
      'Si ves este aviso y escuchaste el sonido, las notificaciones en segundo plano funcionan correctamente.',
      '/notificaciones',
      swRegRef.current,
      navigate,
      `cmms-test-${Date.now()}`
    );
  }, [navigate]);

  const renderPipContent = useCallback(
    (pipWin, items) => {
      if (!pipWin || pipWin.closed) return;
      const doc = pipWin.document;
      const unread = items.filter((n) => !n.read);
      const latest = unread[0] || items[0];

      doc.body.innerHTML = '';
      doc.body.style.margin = '0';
      doc.body.style.fontFamily = 'system-ui, -apple-system, sans-serif';
      doc.body.style.background = '#18181b';
      doc.body.style.color = '#ffffff';
      doc.body.style.padding = '12px';
      doc.body.style.boxSizing = 'border-box';

      const header = doc.createElement('div');
      header.style.display = 'flex';
      header.style.justifyContent = 'space-between';
      header.style.alignItems = 'center';
      header.style.marginBottom = '10px';
      header.innerHTML = `<span style="font-weight:800;font-size:12px;letter-spacing:0.4px;color:#fca5a5;">CMMS ANDESFOODS</span><span style="background:${
        unread.length > 0 ? '#D91E1E' : '#27272a'
      };color:#fff;font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;">${unread.length} sin leer</span>`;
      doc.body.appendChild(header);

      const card = doc.createElement('div');
      card.style.background = '#27272a';
      card.style.borderRadius = '10px';
      card.style.padding = '10px';
      card.style.border = unread.length > 0 ? '1px solid #D91E1E' : '1px solid #3f3f46';

      if (latest) {
        const titleEl = doc.createElement('div');
        titleEl.style.fontWeight = '700';
        titleEl.style.fontSize = '13px';
        titleEl.style.marginBottom = '4px';
        titleEl.textContent = latest.title;

        const descEl = doc.createElement('div');
        descEl.style.fontSize = '12px';
        descEl.style.color = '#d4d4d8';
        descEl.style.marginBottom = '10px';
        descEl.textContent = latest.description || 'Nueva notificación del sistema';

        const btn = doc.createElement('button');
        btn.textContent = 'Abrir en CMMS';
        btn.style.width = '100%';
        btn.style.padding = '7px 10px';
        btn.style.border = 'none';
        btn.style.borderRadius = '8px';
        btn.style.background = '#D91E1E';
        btn.style.color = '#ffffff';
        btn.style.fontWeight = '700';
        btn.style.fontSize = '12px';
        btn.style.cursor = 'pointer';
        btn.onclick = () => {
          window.focus();
          navigate(latest.route || '/notificaciones');
        };

        card.appendChild(titleEl);
        card.appendChild(descEl);
        card.appendChild(btn);
      } else {
        card.innerHTML =
          '<div style="font-size:12px;color:#a1a1aa;text-align:center;padding:12px 0;">Sin notificaciones pendientes</div>';
      }
      doc.body.appendChild(card);
    },
    [navigate]
  );

  const toggleFloatingMonitor = useCallback(async () => {
    if (typeof window === 'undefined' || !('documentPictureInPicture' in window)) {
      return { ok: false, reason: 'unsupported' };
    }
    if (pipWindowRef.current && !pipWindowRef.current.closed) {
      pipWindowRef.current.close();
      pipWindowRef.current = null;
      setIsPipOpen(false);
      return { ok: true, open: false };
    }
    try {
      const pipWin = await window.documentPictureInPicture.requestWindow({
        width: 340,
        height: 185,
      });
      pipWindowRef.current = pipWin;
      setIsPipOpen(true);
      renderPipContent(pipWin, notifications);
      pipWin.addEventListener('pagehide', () => {
        pipWindowRef.current = null;
        setIsPipOpen(false);
      });
      return { ok: true, open: true };
    } catch (err) {
      return { ok: false, reason: err?.message || 'pip_error' };
    }
  }, [notifications, renderPipContent]);

  useEffect(() => {
    if (pipWindowRef.current && !pipWindowRef.current.closed) {
      renderPipContent(pipWindowRef.current, notifications);
    }
  }, [notifications, renderPipContent]);

  // Al iniciar sesión: hidratar notificaciones guardadas en BD (incluyendo las recibidas con la sesión cerrada)
  useEffect(() => {
    if (!isAuthenticated || !token) {
      setNotifications([]);
      setActiveToast(null);
      setPushSubscribed(false);
      return undefined;
    }

    if (Notification.permission === 'granted') {
      ensurePushSubscription(swRegRef.current).then(setPushSubscribed);
    }

    let cancelled = false;

    const hydrate = (allowSummaryAlert = false) => {
      lastSyncAtRef.current = Date.now();
      getNotificacionesRequest({ limit: 50 })
        .then((data) => {
          if (cancelled) return;
          const seen = new Set();
          const mapped = (data.items || [])
            .map(mapDbNotificacion)
            .filter((n) => {
              if (seen.has(n.id)) return false;
              seen.add(n.id);
              return true;
            });
          setNotifications(mapped);

          if (allowSummaryAlert && data.unread_count > 0) {
            const sessionKey = `cmms_offline_summary_${userId || 'user'}`;
            const alreadyShown = window.sessionStorage?.getItem(sessionKey);
            if (!alreadyShown) {
              window.sessionStorage?.setItem(sessionKey, '1');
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
                navigate,
                `cmms-offline-summary-${userId || 'u'}`
              );
            }
          }
        })
        .catch(() => {});
    };

    hydrate(true);

    const onVisibility = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastSyncAtRef.current > 5000) {
        hydrate(false);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [isAuthenticated, token, userId, showToast, navigate]);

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

            // Eventos de sincronización de lectura/limpieza entre sesiones o pestañas
            if (parsed.event === 'notificacion.leida') {
              const readId = parsed.data?.id;
              if (readId) {
                setNotifications((prev) =>
                  prev.map((n) => (n.dbId === readId || n.id === readId ? { ...n, read: true } : n))
                );
                setActiveToast((prev) =>
                  prev && (prev.dbId === readId || prev.id === readId) ? null : prev
                );
              }
              return;
            }
            if (parsed.event === 'notificacion.todas_leidas') {
              setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
              setActiveToast(null);
              return;
            }
            if (parsed.event === 'notificacion.limpiadas') {
              setNotifications([]);
              setActiveToast(null);
              return;
            }

            const item = formatIncomingWs(parsed, userRol);
            setNotifications((prev) => {
              const filtered = item.dbId
                ? prev.filter((p) => p.dbId !== item.dbId && p.id !== item.id)
                : prev;
              return [item, ...filtered].slice(0, 60);
            });
            showToast(item, 6000);

            if (claimNotificationAlert(item.dbId)) {
              playNotificationSound();
              triggerSystemPushNotification(
                item.title,
                item.description,
                item.route,
                swRegRef.current,
                navigate,
                item.dbId ? `cmms-notif-${item.dbId}` : undefined
              );
            }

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

  const markAsRead = useCallback(
    (id) => {
      let targetDbId = null;
      setNotifications((prev) =>
        prev.map((n) => {
          if (n.id === id) {
            targetDbId = n.dbId;
            if (n.dbId && !n.read) {
              marcarNotificacionLeidaRequest(n.dbId).catch(() => {});
            }
            return { ...n, read: true };
          }
          return n;
        })
      );
      setActiveToast((prev) => (prev && prev.id === id ? null : prev));
      broadcastSync({ type: 'MARK_READ', id, dbId: targetDbId });
    },
    [broadcastSync]
  );

  const markAllAsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setActiveToast(null);
    broadcastSync({ type: 'MARK_ALL_READ' });
    marcarTodasLeidasRequest().catch(() => {});
  }, [broadcastSync]);

  const clearNotifications = useCallback(() => {
    setNotifications([]);
    setActiveToast(null);
    broadcastSync({ type: 'CLEAR_ALL' });
    limpiarNotificacionesRequest().catch(() => {});
  }, [broadcastSync]);

  const dismissToast = useCallback(() => {
    setActiveToast(null);
    broadcastSync({ type: 'DISMISS_TOAST' });
  }, [broadcastSync]);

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
      pushSubscribed,
      isPipOpen,
      requestPushPermission,
      testNotification,
      toggleFloatingMonitor,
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
      pushSubscribed,
      isPipOpen,
      requestPushPermission,
      testNotification,
      toggleFloatingMonitor,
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
