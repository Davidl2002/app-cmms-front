self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  // No interceptar peticiones externas (ej. Backblaze B2 / S3) ni llamadas a la API
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});

self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { title: 'CMMS ANDESFOODS', body: event.data ? event.data.text() : '' };
  }

  const title = payload.title || 'CMMS ANDESFOODS';
  const body = payload.body || 'Tienes una nueva notificación pendiente.';
  const route = payload.route || '/notificaciones';
  const tag = payload.tag || (payload.notifId ? `cmms-notif-${payload.notifId}` : `cmms-push-${Date.now()}`);

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      const hasOpenWindow = clientList.some((c) => c.url.startsWith(self.location.origin));
      return self.registration.showNotification(title, {
        body,
        icon: '/icon-192.png',
        badge: '/icon-192.png',
        tag,
        renotify: !hasOpenWindow,
        requireInteraction: true,
        silent: false,
        vibrate: [200, 100, 200],
        data: { route },
      });
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetRoute = event.notification.data?.route || '/notificaciones';
  const targetUrl = new URL(targetRoute, self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.startsWith(self.location.origin) && 'focus' in client) {
          client.postMessage({ type: 'CMMS_NAVIGATE', route: targetRoute });
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return null;
    })
  );
});
