// Hors-ligne : l'app s'ouvre même sans réseau après la première visite.
// - Moteur de détection (vendor/) : ne change jamais -> servi depuis le cache, instantané.
// - Tout le reste (pages, code, vocabulaire de base) : réseau d'abord pour recevoir les mises à jour,
//   cache si pas de réseau.
const V = 'signavoix-v39';
const CORE = ['./', 'index.html', 'style.css', 'app.js', 'voices.js', 'parle.js', 'textscale.js', 'features.js', 'model.js', 'qr.html', 'manifest.webmanifest', 'icon.svg', 'icon-192.png',
  'vendor/vision_bundle.mjs', 'vendor/fonts/fonts.css', 'vendor/fonts/atkinson-400.woff2', 'vendor/fonts/atkinson-700.woff2', 'vendor/qrcode.mjs', 'vendor/hand_landmarker.task', 'vendor/pose_landmarker_lite.task', 'vendor/face_landmarker.task', 'spell.js', 'raw.js', 'kv.js', 'store.js', 'dict.js', 'models/letters.json', 'models/lsf_fr_mots.json', 'words.js', 'ctx.js', 'collect.js', 'confidentialite.html', 'models/mots_fr.txt',
  'vendor/wasm/vision_wasm_internal.js', 'vendor/wasm/vision_wasm_internal.wasm'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V && k !== 'sv-videos').map(k => caches.delete(k)))).then(() => self.clients.claim())));
const keep = (req, r) => { if (r.ok) { const c = r.clone(); caches.open(V).then(x => x.put(req, c)); } return r; };
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url), same = url.origin === location.origin;
  if (!same) return; // aucun serveur tiers : rien à mettre en cache ailleurs
  // vidéos du dictionnaire : laissées au navigateur (Safari lit les vidéos par morceaux, requêtes « Range »)
  if (same && url.pathname.includes('/videos/')) return;
  if (same && url.pathname.includes('/vendor/')) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => keep(req, r))));
    return;
  }
  e.respondWith(fetch(req).then(r => keep(req, r)).catch(() => caches.match(req, { ignoreSearch: true })));
});
