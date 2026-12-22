// Loaded into the generated service worker (vite.config.ts → workbox.importScripts).
// Shows pushes from the send-push Edge Function and opens the app on tap.
self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { body: event.data && event.data.text() }
  }
  event.waitUntil(
    self.registration.showNotification(data.title || 'Ziele', {
      body: data.body || '',
      icon: 'pwa-192x192.png', // coloured app icon as the large picture
      badge: 'badge-96x96.png', // status bar: white silhouette, Android uses only its alpha channel
      tag: data.tag, // same tag replaces instead of stacking
      data: { url: data.url || '#/heute' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = new URL(self.registration.scope + (event.notification.data && event.notification.data.url || '#/heute'))
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      const open = clients.find((c) => c.url.startsWith(self.registration.scope))
      if (open) return open.navigate(target.href).then((c) => (c || open).focus())
      return self.clients.openWindow(target.href)
    }),
  )
})
