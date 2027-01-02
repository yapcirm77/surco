/* Service worker de Surco: precache para funcionar sin conexión.
   Icono actualizado: bici-azada sobre cielo azul. */
const CACHE_NAME = 'surco-v1.19.0-frutales-3';

const ASSET_PATHS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/styles.css?v=1.19.0-frutales-3',
  './icons/logo.svg',
  './icons/favicon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/crops/acelga.svg',
  './icons/crops/achicoria.svg',
  './icons/crops/ajo.svg',
  './icons/crops/albahaca.svg',
  './icons/crops/alcachofa.svg',
  './icons/crops/alquejenje.svg',
  './icons/crops/apio.svg',
  './icons/crops/apio-nabo.svg',
  './icons/crops/batata.svg',
  './icons/crops/berenjena.svg',
  './icons/crops/berros.svg',
  './icons/crops/borraja.svg',
  './icons/crops/brocoli.svg',
  './icons/crops/caigua.svg',
  './icons/crops/calabacin.svg',
  './icons/crops/calabaza.svg',
  './icons/crops/canonigos.svg',
  './icons/crops/cebolla.svg',
  './icons/crops/cebolleta.svg',
  './icons/crops/cebollino.svg',
  './icons/crops/chayota.svg',
  './icons/crops/cilantro.svg',
  './icons/crops/col.svg',
  './icons/crops/col-bruselas.svg',
  './icons/crops/col-china.svg',
  './icons/crops/coliflor.svg',
  './icons/crops/colinabo.svg',
  './icons/crops/curcuma.svg',
  './icons/crops/escarola.svg',
  './icons/crops/esparrago.svg',
  './icons/crops/espinaca.svg',
  './icons/crops/fresa.svg',
  './icons/crops/girasol.svg',
  './icons/crops/guisante.svg',
  './icons/crops/habas.svg',
  './icons/crops/hinojo.svg',
  './icons/crops/jengibre.svg',
  './icons/crops/judia.svg',
  './icons/crops/lechuga.svg',
  './icons/crops/lechuga-lollo.svg',
  './icons/crops/lechuga-roble.svg',
  './icons/crops/maiz.svg',
  './icons/crops/melon.svg',
  './icons/crops/mizuna.svg',
  './icons/crops/nabo.svg',
  './icons/crops/okra.svg',
  './icons/crops/pak-choi.svg',
  './icons/crops/pastinaca.svg',
  './icons/crops/patata.svg',
  './icons/crops/pepino.svg',
  './icons/crops/perejil.svg',
  './icons/crops/pimiento.svg',
  './icons/crops/pina.svg',
  './icons/crops/puerro.svg',
  './icons/crops/rabano.svg',
  './icons/crops/remolacha.svg',
  './icons/crops/ruibarbo.svg',
  './icons/crops/sandia.svg',
  './icons/crops/tatsoi.svg',
  './icons/crops/tomate.svg',
  './icons/crops/yuca.svg',
  './icons/crops/zanahoria.svg',
  './js/app.js',
  './js/associations.js',
  './js/actions.js',
  './js/backups.js',
  './js/constants.js',
  './js/fruit-profiles.js',
  './js/i18n.js',
  './js/locales/es.json',
  './js/locales/en.json',
  './js/model.js',
  './js/photos.js',
  './js/seed.js',
  './js/sales.js',
'./js/climate.js',
'./js/hydrawise.js',
'./js/store.js',
  './js/sync.js',
  './js/utils.js',
  './js/vendor/sjcl.js',
  './js/views/dashboard.js',
  './js/views/parcels.js',
  './js/views/fruits.js',
  './js/views/map.js',
  './js/views/catalog.js',
  './js/views/plan.js',
  './js/views/calendar.js',
  './js/views/rotations.js',
  './js/views/seeds.js',
  './js/views/tasks.js',
  './js/views/itineraries.js',
  './js/views/notes.js',
  './js/views/harvests.js',
  './js/views/sales.js',
  './js/views/climate.js',
  './js/views/costs.js',
  './js/views/inventory.js',
  './js/views/irrigation.js',
  './js/views/hydraulics.js',
  './js/views/scouting.js',
  './js/views/purchases.js',
  './js/views/settings.js',
  './js/views/report.js',
];

const INDEX_URL = new URL('./index.html', self.location).href;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(ASSET_PATHS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

async function handleNavigation(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request);
    if (response && response.ok) {
      cache.put(INDEX_URL, response.clone());
    }
    return response;
  } catch (error) {
    const cached = (await cache.match(INDEX_URL)) || (await cache.match(new URL('./', self.location).href));
    if (cached) return cached;
    return new Response('Surco no está disponible sin conexión todavía. Vuelve a abrirlo con conexión una vez.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  const network = fetch(request)
    .then((response) => {
      if (response && response.ok) {
        cache.put(request, response.clone());
      }
      return response;
    })
    .catch(() => null);
  if (cached) {
    return cached;
  }
  const response = await network;
  if (response) return response;
  return new Response('Este recurso no está disponible sin conexión.', {
    status: 503,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(handleNavigation(request));
    return;
  }

  event.respondWith(staleWhileRevalidate(request));
});
