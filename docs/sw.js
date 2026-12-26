// Bewaart de app op het toestel, zodat ze zonder internet werkt.
// VERSIE wordt ingevuld door: node controle/versie.mjs --zet
const VERSIE = '32-3ffa4839';
const VOOR = 'wegwijzer-', OPSLAG = VOOR + VERSIE;
const BESTANDEN = ['./', 'stijl.css', 'app.js', 'zoeken.js', 'toestel.js', 'cirkel.js', 'tas.js', 'opslag.js', 'beheer.js', 'rekenaar.js', 'keuze.js', 'foto.js', 'rad.js', 'kleurkeuze.js', 'venster.js', 'scherm.js', 'manifest.json', 'data/indeling.json', 'data/kleuren.json', 'iconen/icoon-180.png', 'iconen/icoon-192.png', 'iconen/icoon-512.png'];

// Alles of niets: mislukt één bestand, dan blijft de vorige versie gewoon werken.
self.addEventListener('install', e => e.waitUntil(
  caches.open(OPSLAG).then(o => o.addAll(BESTANDEN.map(b => new Request(b, { cache: 'reload' }))))));

// Ruim enkel oude versies van deze app op.
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(namen => Promise.all(namen.filter(n => n.startsWith(VOOR) && n !== OPSLAG).map(n => caches.delete(n))))
    .then(() => self.clients.claim()))); // ook de eerste keer openen hoort er meteen bij

self.addEventListener('fetch', e => {
  const adres = new URL(e.request.url);
  if (e.request.method !== 'GET' || !adres.href.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const opslag = await caches.open(OPSLAG);
    const bewaard = await opslag.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true });
    return bewaard || fetch(e.request);
  })());
});

// Een nieuwe versie wacht tot de gebruikster zelf op Vernieuwen tikt.
self.addEventListener('message', e => {
  if (e.data === 'vernieuw') self.skipWaiting();
  if (e.data === 'versie') e.ports[0].postMessage(VERSIE);
});
