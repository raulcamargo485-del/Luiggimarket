// LuiggyMarket SW: Cache-First solo activos públicos estáticos; Network-First para el resto; NUNCA cachea /admin ni APIs.
const V = 'lm-v11', STATIC = ['/', '/index.html', '/styles.css', '/security.js', '/sb.js', '/i18n.js', '/app.js', '/extra.js', '/fx.js', '/chat.js', '/manifest.json'];
const NEVER = [/^\/\.netlify/, /^\/admin/, /^\/html\.luiggyfong/, /^\/c-[0-9a-f]{24}/, /^\/cloud-config\.js/, /supabase\.co/, /cloudinary\.com\/.*\/upload/, /ntfy/];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(STATIC))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x))))); self.clients.claim(); });
self.addEventListener('message', e => { if (e.data === 'PURGE') caches.keys().then(k => k.forEach(x => caches.delete(x))); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || NEVER.some(p => p.test(u.pathname) || p.test(u.href))) return; // sin intervenir
  if (u.origin === location.origin && STATIC.includes(u.pathname)) {
    e.respondWith(caches.match(r).then(h => h || fetch(r).then(n => { caches.open(V).then(c => c.put(r, n.clone())); return n; })));
  } else {
    e.respondWith(fetch(r).catch(() => caches.match(r))); // Network-First (sin guardar respuestas dinámicas)
  }
});
