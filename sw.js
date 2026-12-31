'use strict';

// برنامج الحجوزات يفتح بدون اتصال: الشبكة أولاً ثم النسخة المحفوظة. لا تُحفظ بيانات الطلبات هنا.
const PROGRAM='azha-program-v1';
const PROGRAM_FILES=['program.html','program.js','program.css','program.webmanifest','config.js','connection.js?v=program-1','icons/azha-192.png'];
const programUrls=new Set(PROGRAM_FILES.map(f=>new URL(f,self.location).href));
self.addEventListener('install',event=>event.waitUntil(caches.open(PROGRAM).then(c=>c.addAll(PROGRAM_FILES)).catch(()=>{})));
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||!programUrls.has(request.url))return;
  event.stopImmediatePropagation();
  event.respondWith(fetch(request).then(r=>{if(r.ok){const copy=r.clone();caches.open(PROGRAM).then(c=>c.put(request,copy));}return r;}).catch(()=>caches.match(request)));
});

self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', event => {
  if (event.request.mode !== 'navigate' || event.request.method !== 'GET') return;
  // Keep the site's sign-in and live page checks on the network.
  event.respondWith(fetch(event.request).catch(() => new Response(
    '<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>أزهى | الاتصال بالإنترنت</title>' +
    '<body style="font:1rem/1.7 system-ui;padding:2rem;background:#E5E5E5;color:#7030A0">' +
    '<h1>أزهى للدعاية والإعلان</h1><p>اتصل بالإنترنت لفتح الموقع ومتابعة طلبك.</p>' +
    '<button onclick="location.reload()">إعادة المحاولة</button></body></html>',
    {status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}}
  )));
});

self.addEventListener('notificationclick',event=>{event.notification.close();event.waitUntil(self.clients.openWindow(new URL('?admin=1#dashboard',self.registration.scope).href));});
