/* خدمة الإشعارات لتطبيق فكرني: تعرض التنبيهات وتفتح الصفحة المناسبة عند الضغط عليها */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const href = (e.notification.data && e.notification.data.href) || 'lessons.html';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) { if ('focus' in c) { c.navigate(href).catch(() => {}); return c.focus(); } }
    return self.clients.openWindow(href);
  }));
});
