self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

async function showAlertNotification(payload) {
  const title = payload && payload.title ? String(payload.title) : 'New Live Support Alert';
  const body = payload && payload.body ? String(payload.body) : 'A visitor needs your attention.';
  const threadId = payload && payload.threadId ? String(payload.threadId) : '';
  const tag = payload && payload.tag ? String(payload.tag) : 'wtlb-live-support';

  await self.registration.showNotification(title, {
    body,
    tag,
    renotify: true,
    requireInteraction: true,
    icon: '/icon.svg',
    badge: '/icon.svg',
    vibrate: [450, 120, 450, 120, 600],
    data: {
      url: threadId
        ? `/?open=support&thread=${encodeURIComponent(threadId)}`
        : '/?open=support',
      threadId,
    },
    actions: [
      { action: 'reply', title: 'Reply Now' },
      { action: 'silence', title: 'Silence' },
    ],
  });
}

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || data.type !== 'SHOW_SUPPORT_NOTIFICATION') return;
  event.waitUntil(showAlertNotification(data.payload));
});

self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : { body: event.data ? event.data.text() : '' };
  } catch {
    payload = { body: event.data ? event.data.text() : 'New Live Support visitor alert' };
  }
  event.waitUntil(showAlertNotification(payload));
});

self.addEventListener('notificationclick', (event) => {
  const action = event.action;
  const info = event.notification.data || {};
  const targetUrl = info.url || '/?open=support';
  const threadId = info.threadId || '';
  event.notification.close();

  event.waitUntil(
    (async () => {
      const clientList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });

      if (action === 'silence') {
        for (const client of clientList) {
          client.postMessage({ type: 'SUPPORT_SILENCE_ALARM' });
        }
        return;
      }

      for (const client of clientList) {
        if ('focus' in client) {
          await client.focus();
          client.postMessage({ type: 'SUPPORT_OPEN_THREAD', threadId });
          return;
        }
      }

      if (self.clients.openWindow) {
        await self.clients.openWindow(targetUrl);
      }
    })()
  );
});
