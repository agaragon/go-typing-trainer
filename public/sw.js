// Offline support.
//
// - Install: precaches the app shell (index, hashed JS/CSS, icons, manifest), so
//   the installed app opens offline right after the first visit. The list and
//   the cache version are injected at build time (vite.config.ts → pwaPrecache).
// - Navigations, wasm/, tla/ and z3/ (no content hash in the file names): network
//   first, cache as fallback. The evaluators (17 MB Go, 5 MB TLA+) are not
//   precached: they are cached the first time a challenge is opened.
// - Everything else from this origin: cache first (hashed, immutable files).
// - Every same-origin response gets COOP/COEP headers, which GitHub Pages cannot
//   set: they make the page cross-origin isolated, the only way browsers give
//   out SharedArrayBuffer, which Z3's threads need. All the app's own files are
//   same-origin; Convex and the Rust Playground are reached with CORS, which
//   COEP allows.
const PRECACHE = self.__PRECACHE__ || { version: 'dev', files: [] };
const CACHE = `go-typing-${PRECACHE.version}`;
// Some servers answer with `Vary: Origin`; <script crossorigin> requests carry an
// Origin header that the precache requests did not, so a plain match would miss.
const MATCH = { ignoreVary: true };

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(['./', ...PRECACHE.files]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

function networkFirst(req, fallback) {
  return fetch(req)
    .then((res) => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
      }
      return res;
    })
    .catch(() => caches.match(req, MATCH).then((r) => r || fallback()));
}

function isolate(res) {
  if (!res || res.status === 0 || res.type === 'opaqueredirect') return res;
  const headers = new Headers(res.headers);
  headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
  headers.set('Cross-Origin-Resource-Policy', 'same-origin');
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  event.respondWith(respond(req, url).then(isolate));
});

function respond(req, url) {
  if (req.mode === 'navigate') return networkFirst(req, () => caches.match(self.registration.scope, MATCH));
  if (/\/(wasm|tla|z3)\//.test(url.pathname)) return networkFirst(req, () => Response.error());
  return caches.match(req, MATCH).then(
    (hit) =>
      hit ||
      fetch(req).then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      }),
  );
}
