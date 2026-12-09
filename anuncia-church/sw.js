// Service worker mínimo: só mostra notificações e abre o site ao tocar nelas.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type:'window', includeUncontrolled:true }).then(ls => {
    const c = ls.find(x => 'focus' in x); if (c) return c.focus();
    return self.clients.openWindow(self.registration.scope);
  }));
});
