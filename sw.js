/*
 * Service worker AI Mahkamah Live (PWA).
 *
 * - Fail aplikasi: RANGKAIAN DAHULU (kod terkini sentiasa digunakan bila dalam talian),
 *   salinan cache hanya sebagai sandaran jika rangkaian gagal.
 * - Three.js (versi tetap 0.169.0) & fon: CACHE DAHULU, supaya aplikasi dibuka pantas
 *   dan tidak bergantung pada CDN setiap kali.
 * - /api/* (AI, TikTok LIVE, SSE) TIDAK PERNAH disentuh atau disimpan: sentiasa terus ke backend.
 *
 * Naikkan VERSION jika senarai fail berubah.
 */
const VERSION = 'v1';
const SHELL = `mahkamah-shell-${VERSION}`;
const CDN = `mahkamah-cdn-${VERSION}`;

const CORE = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-512.png',
  './icons/apple-touch-icon.png',
  "./css/avatars.css",
  "./css/brain.css",
  "./css/live.css",
  "./css/manager.css",
  "./css/nametags.css",
  "./css/speech.css",
  "./css/style.css",
  "./css/trial.css",
  "./js/boot.js",
  "./js/builder.js",
  "./js/camera.js",
  "./js/config.js",
  "./js/lighting.js",
  "./js/main.js",
  "./js/materials.js",
  "./js/pwa.js",
  "./js/textures.js",
  "./js/ui.js",
  "./js/avatars/appearance.js",
  "./js/avatars/clips.js",
  "./js/avatars/controller.js",
  "./js/avatars/manager.js",
  "./js/avatars/nametags.js",
  "./js/avatars/places.js",
  "./js/avatars/rig.js",
  "./js/avatars/testpanel.js",
  "./js/brain/brain.js",
  "./js/brain/brainpanel.js",
  "./js/brain/bridge.js",
  "./js/brain/memory.js",
  "./js/brain/remote.js",
  "./js/brain/simulator.js",
  "./js/courtroom/dais.js",
  "./js/courtroom/decor.js",
  "./js/courtroom/floor.js",
  "./js/courtroom/index.js",
  "./js/courtroom/kit.js",
  "./js/courtroom/structure.js",
  "./js/live/autotest.js",
  "./js/live/giftfx.js",
  "./js/live/livepanel.js",
  "./js/live/normalize.js",
  "./js/live/pipeline.js",
  "./js/live/rolefx.js",
  "./js/live/roles.js",
  "./js/live/sources.js",
  "./js/live/viewers.js",
  "./js/manager/livemanager.js",
  "./js/manager/managerhud.js",
  "./js/manager/managerpanel.js",
  "./js/manager/managertest.js",
  "./js/manager/report.js",
  "./js/manager/rotation.js",
  "./js/speech/bubbles.js",
  "./js/speech/chieftest.js",
  "./js/speech/director.js",
  "./js/speech/speechpanel.js",
  "./js/speech/voice.js",
  "./js/trial/engine.js",
  "./js/trial/hud.js",
  "./js/trial/trialpanel.js",
  "./js/trial/trialtest.js",
  "./js/trial/writer.js",
];

const CDN_HOSTS = ['cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL);
    // Satu persatu: satu fail gagal tidak menggagalkan pemasangan
    await Promise.all(CORE.map((u) => cache.add(new Request(u, { cache: 'reload' })).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('mahkamah-') && key !== SHELL && key !== CDN) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

async function networkFirst(req) {
  const cache = await caches.open(SHELL);
  try {
    const res = await fetch(req);
    if (res && res.ok && res.type === 'basic') cache.put(req, res.clone()).catch(() => {});
    return res;
  } catch (e) {
    const hit = (await cache.match(req, { ignoreSearch: req.mode === 'navigate' }))
      || (req.mode === 'navigate' ? await cache.match('./index.html') : null);
    if (hit) return hit;
    throw e;
  }
}

async function cacheFirst(req) {
  const cache = await caches.open(CDN);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone()).catch(() => {});
  return res;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    if (url.pathname.includes('/api/')) return; // AI, LIVE & SSE: terus ke backend
    event.respondWith(networkFirst(req));
    return;
  }
  if (CDN_HOSTS.includes(url.hostname)) event.respondWith(cacheFirst(req));
});
