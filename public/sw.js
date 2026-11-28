// BoliSaathi service worker: the app opens with no network.
// - App shell (HTML, CSS, JS, fonts): cache first, refreshed in the background.
// - Read-only API (prices, advice, MSP, a parchi): network first, last good answer when offline.
// - Writes are never cached: unsent parchis wait in the page's own queue and sync when back online.
const VERSION = 'bolisaathi-v11';
const SHELL = [
  '/', '/index.html', '/parchi.html', '/kisan.html', '/verify.html', '/check.html', '/report.html', '/buyer.html', '/jform.html', '/fieldtest.html', '/fieldtest-prompts.json',
  '/css/app.css', '/manifest.webmanifest', '/icon.svg',
  '/js/app.js', '/js/parser.js', '/js/data.js', '/js/lang.js', '/js/voice.js', '/js/intents.js', '/js/copy-view.js',
  '/js/advice-view.js', '/js/parchi.js', '/js/kisan.js', '/js/verify.js', '/js/report.js', '/js/check.js', '/vendor/qrcode.js',
  '/js/ui-text.js', '/js/buyer.js', '/js/jform.js', '/js/fieldtest.js', '/js/api.js', '/js/impact-view.js', '/js/page-lang.js', '/js/core.js', '/js/flow.js',
  '/js/views/pit.js', '/js/views/copy.js', '/js/views/bahi.js', '/js/views/bhav.js', '/js/views/bhugtan.js',
  '/fonts/plus-jakarta-sans-latin-400-normal.woff2', '/fonts/plus-jakarta-sans-latin-500-normal.woff2',
  '/fonts/plus-jakarta-sans-latin-600-normal.woff2', '/fonts/plus-jakarta-sans-latin-700-normal.woff2',
  '/fonts/plus-jakarta-sans-latin-800-normal.woff2',
  '/fonts/mukta-devanagari-400-normal.woff2', '/fonts/mukta-devanagari-500-normal.woff2',
  '/fonts/mukta-devanagari-700-normal.woff2', '/fonts/mukta-devanagari-800-normal.woff2',
];
const API_CACHE = /^\/api\/(status|prices|advise|msp|reference|lots\/[\w-]+|verify)(\?|$)/;
const PAGE_ROUTES = { '/kisan': '/kisan.html', '/verify': '/verify.html', '/check': '/check.html', '/report': '/report.html', '/fieldtest': '/fieldtest.html' };

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  if (url.pathname.startsWith('/api/')) {
    if (!API_CACHE.test(url.pathname + url.search) || req.headers.get('x-agent-pin')) return; // private data stays uncached
    e.respondWith(fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then((hit) => hit || new Response(JSON.stringify({ error: 'offline' }), { status: 503, headers: { 'Content-Type': 'application/json' } }))));
    return;
  }

  // Pages: /parchi/:id and friends map to their HTML file.
  let key = url.pathname;
  const dynamic = /^\/(parchi|kharidar|jform)\//.test(key);
  if (key.startsWith('/parchi/')) key = '/parchi.html';
  else if (key.startsWith('/kharidar/')) key = '/buyer.html';
  else if (key.startsWith('/jform/')) key = '/jform.html';
  else if (PAGE_ROUTES[key]) key = PAGE_ROUTES[key];

  e.respondWith(caches.match(key).then((hit) => {
    const refresh = fetch(req).then((res) => {
      if (res.ok && res.type === 'basic' && !dynamic) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(key, copy)); }
      return res;
    }).catch(() => hit);
    return hit || refresh;
  }));
});
