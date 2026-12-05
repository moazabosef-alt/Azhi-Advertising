'use strict';

self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', event => {
  if (event.request.mode !== 'navigate' || event.request.method !== 'GET') return;
  // Keep the site's sign-in and live page checks on the network.
  event.respondWith(fetch(event.request).catch(() => new Response(
    '<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>أزهى | الاتصال بالإنترنت</title>' +
    '<body style="font:1rem/1.7 system-ui;padding:2rem;background:#faf8ef;color:#14332d">' +
    '<h1>أزهى للدعاية والإعلان</h1><p>اتصل بالإنترنت لفتح الموقع ومتابعة طلبك.</p>' +
    '<button onclick="location.reload()">إعادة المحاولة</button></body></html>',
    {status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}}
  )));
});

self.addEventListener('notificationclick',event=>{event.notification.close();event.waitUntil(self.clients.openWindow(new URL('?admin=1#dashboard',self.registration.scope).href));});
