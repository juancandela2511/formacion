// Service Worker ultraligero para Contigo Notificaciones PC (PWA nativa sin alertas antivirus)
self.addEventListener('install', () => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

// Handler fetch mínimo requerido por Chrome/Edge para habilitar la instalación nativa en Windows
self.addEventListener('fetch', () => {})

// Al hacer clic en una notificación de Windows, enfoca o abre la ventana de la App PC
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((lista) => {
      for (const cliente of lista) {
        if ('focus' in cliente) {
          return cliente.focus()
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow('/?modo=app_pc')
      }
      return undefined
    }),
  )
})
