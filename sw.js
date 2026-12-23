// Zorgt dat de app zonder internet werkt.
// Bij elke start komt de app direct uit de kopie op je telefoon. Daarna wordt op de
// achtergrond een nieuwe kopie opgehaald. Een wijziging zie je dus vanaf de tweede keer openen.

const KOPIE = 'scannie-app';
const BESTANDEN = ['./', 'index.html', 'style.css', 'app.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];

// Alles of niets: pas als elk bestand binnen is, wordt de oude kopie vervangen.
const ververs = async () => {
  const antwoorden = await Promise.all(BESTANDEN.map(b => fetch(b, { cache: 'no-cache' })));
  if (antwoorden.some(a => !a.ok || a.redirected)) throw new Error('Niet alle bestanden zijn opgehaald');
  const kopie = await caches.open(KOPIE);
  await Promise.all(BESTANDEN.map((b, i) => kopie.put(b, antwoorden[i])));
};

addEventListener('install', e => e.waitUntil(ververs().then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(clients.claim()));

addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith((async () => {
    const kopie = await caches.open(KOPIE);
    return await kopie.match(e.request, { ignoreSearch: true }) ?? fetch(e.request);
  })());
  // Even wachten, zodat de pagina eerst in zijn geheel uit de oude kopie laadt.
  if (e.request.mode === 'navigate') {
    e.waitUntil(new Promise(klaar => setTimeout(klaar, 3000)).then(ververs).catch(() => {}));
  }
});
