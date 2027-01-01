// The deploy workflow replaces this source version with the main commit SHA.
const CACHE_NAME = 'painter-plus-v51';
const BASE_PATH = self.location.pathname.replace(/\/[^/]*$/, '/');
const ASSETS = [
  `${BASE_PATH}`,
  `${BASE_PATH}index.html`,
  `${BASE_PATH}about.html`,
  `${BASE_PATH}services.html`,
  `${BASE_PATH}portfolio.html`,
  `${BASE_PATH}contact.html`,
  `${BASE_PATH}privacy.html`,
  `${BASE_PATH}terms.html`,
  `${BASE_PATH}offline.html`,
  `${BASE_PATH}color-studio.html`,
  `${BASE_PATH}team.html`,
  `${BASE_PATH}gallery.html`,
  `${BASE_PATH}painter-profile.html`,
  `${BASE_PATH}login.html`,
  `${BASE_PATH}admin.html`,
  `${BASE_PATH}worklog.html`,
  `${BASE_PATH}erp.html`,
  `${BASE_PATH}css/style.css`,
  `${BASE_PATH}css/color-studio-pro.css`,
  `${BASE_PATH}js/auth-config.js`,
  `${BASE_PATH}js/auth.js`,
  `${BASE_PATH}js/login-page.js`,
  `${BASE_PATH}js/accounts-page.js`,
  `${BASE_PATH}js/script.js`,
  `${BASE_PATH}js/color-studio.js`,
  `${BASE_PATH}js/brand-shade-catalog.js`,
  `${BASE_PATH}js/designer-room-combinations.js`,
  `${BASE_PATH}js/color-studio-pro.js`,\n  `${BASE_PATH}js/room-intelligence-core.js`,\n  `${BASE_PATH}js/room-intelligence.js`,
  `${BASE_PATH}js/team.js`,
  `${BASE_PATH}js/measure.js`,
  `${BASE_PATH}js/photo-studio.js`,
  `${BASE_PATH}js/team-page.js`,
  `${BASE_PATH}js/profile-page.js`,
  `${BASE_PATH}js/gallery.js`,
  `${BASE_PATH}js/gallery-page.js`,
  `${BASE_PATH}js/worklog.js`,
  `${BASE_PATH}js/erp.js`,
  `${BASE_PATH}js/erp-page.js`,
  `${BASE_PATH}js/reviews.js`,
  `${BASE_PATH}js/reviews-page.js`,
  `${BASE_PATH}js/smart-bot.js`,
  `${BASE_PATH}manifest.json`,
  `${BASE_PATH}images/icon-192.png`,
  `${BASE_PATH}images/icon-512.png`,
  `${BASE_PATH}images/icon-maskable-512.png`
];

// Precache each asset independently. `cache.addAll()` is all-or-nothing: one
// missing file (a decorative social image, a renamed asset) rejects the whole
// install, so the service worker never activates and the site loses offline
// support entirely. Caching one at a time means a single bad URL is skipped
// instead of taking the whole install down.
function precache(cache) {
  return Promise.all(ASSETS.map((url) =>
    cache.add(url).catch(() => null)
  ));
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(precache).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      // Only delete this app's own old caches. `caches` is shared by every
      // service worker on the origin, so an unfiltered sweep deleted other
      // apps' caches whenever this one activated.
      Promise.all(keys.filter((k) => k !== CACHE_NAME && k.indexOf('painter-plus-') === 0)
        .map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  // Images use network-first so a stale or partial browser cache cannot
  // hide a newly available production photo. Keep a verified cached copy for offline use.
  if (event.request.destination === 'image' && new URL(event.request.url).origin === self.location.origin) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(event.request, { cache: 'no-cache' });
        const isImageResponse = /^image\//i.test(response.headers.get('content-type') || '');
        if (response.ok && isImageResponse) {
          await cache.put(event.request, response.clone());
        }
        return response;
      } catch (_) {
        return (await cache.match(event.request)) || new Response('', { status: 503, statusText: 'Image unavailable offline' });
      }
    })());
    return;
  }
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        // cache successful same-origin GET responses for offline use
        if (response.ok && new URL(event.request.url).origin === self.location.origin) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      }).catch(() => event.request.mode === 'navigate'
        // Only a page navigation can use the offline HTML page. Returning it
        // for a missing .js/.png handed the page an HTML body with the wrong
        // content type, so a script failed with a syntax error instead of a
        // clean network error.
        ? caches.match(`${BASE_PATH}offline.html`)
        : new Response('', { status: 503, statusText: 'Offline' }));
    })
  );
});
