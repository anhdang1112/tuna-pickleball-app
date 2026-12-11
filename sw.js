// Bump VERSION whenever a shipped file changes so installed apps pick up the update.
const VERSION = '0.8.0';
const CACHE = `pickleball-${VERSION}`;
const ASSETS = ['./', 'index.html', 'styles.css', 'config.js', 'i18n.js', 'logic.js', 'sync.js', 'store.js', 'app.js', 'manifest.webmanifest', 'privacy.html', 'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png',
  ...'astronaut blossom bolt bubbletea butterfly cat chick clover cowboy crown cupcake dragon eagle fairy fire fox frog gem gorilla hamster heart hero heroine koala lion mage ninja octopus panda pingpong prince princess rabbit ribbon robot rocket shark star strawberry sunflower sunglasses tiger tulip unicorn witch wolf'.split(' ').map((k) => `avatars/${k}.webp`)];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((a) => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

// Network first (always fresh when online), cache as offline fallback. Same-origin only:
// VietQR images and, later, Supabase calls go straight to the network.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; })
      .catch(() => caches.match(e.request).then((r) => r || caches.match('index.html')))
  );
});
