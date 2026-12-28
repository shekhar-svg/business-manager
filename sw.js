/* Static-shell cache only. Never cache Supabase API/auth responses or user records. */
const CACHE_NAME = 'business-manager-shell-v1';
const APP_SHELL = [
  './', './index.html', './login.html', './register.html',
  './pending-approval.html', './super-admin.html', './company-dashboard.html', './offline.html',
  './css/style.css', './js/config.js', './js/auth.js', './js/admin.js',
  './js/company.js', './manifest.webmanifest', './assets/icon-192.png', './assets/icon-512.png'
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.includes('/rest/v1/') || url.pathname.includes('/auth/v1/') || url.pathname.includes('/storage/v1/')) return;
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE_NAME).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then(hit => hit || caches.match('./offline.html'))));
    return;
  }
  event.respondWith(caches.match(req).then(hit => hit || fetch(req)));
});
