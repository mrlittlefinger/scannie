// Zorgt dat de app zonder internet werkt en zichzelf bijwerkt.
// De app start altijd uit de kopie op je telefoon. Daarna wordt op de achtergrond gekeken of er
// een nieuwe versie is. Is die compleet binnen, dan krijgt de app een seintje en herlaadt hij zichzelf.

const KOPIE = 'scannie-app';
const BESTANDEN = ['./', 'index.html', 'style.css', 'app.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
const MET_VERSIE = ['./', 'index.html', 'style.css', 'app.js'];

const versieVan = tekst => Number(tekst?.match(/scannie-versie: (\d+)/)?.[1] ?? 0);

// Alles of niets: pas als elk bestand binnen is en bij dezelfde versie hoort, wordt de oude kopie vervangen.
const ververs = async () => {
  const antwoorden = await Promise.all(BESTANDEN.map(b => fetch(b, { cache: 'no-cache' })));
  if (antwoorden.some(a => !a.ok || a.redirected)) throw new Error('Niet alle bestanden zijn opgehaald');
  const kopie = await caches.open(KOPIE);
  const nieuw = await Promise.all(antwoorden.map(a => a.clone().text()));
  const oud = await Promise.all(BESTANDEN.map(async b => (await kopie.match(b))?.text()));

  // Vlak na een update kan de server nog even oude en nieuwe bestanden door elkaar geven.
  const versies = MET_VERSIE.map(b => versieVan(nieuw[BESTANDEN.indexOf(b)]));
  if (versies.some(v => v !== versies[0])) throw new Error('De bestanden horen niet bij dezelfde versie');
  if (versies[0] < versieVan(oud[0])) throw new Error('Dit is een oudere versie');
  if (nieuw.every((tekst, i) => tekst === oud[i])) return;

  await Promise.all(BESTANDEN.map((b, i) => kopie.put(b, antwoorden[i])));
  if (oud[0] === undefined) return;  // de eerste keer valt er niets te herladen
  for (const venster of await clients.matchAll({ type: 'window', includeUncontrolled: true })) venster.postMessage('bijgewerkt');
};

addEventListener('install', e => e.waitUntil(ververs().then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(clients.claim()));

// De app vraagt hierom als je ernaar terugkeert zonder hem opnieuw te starten.
addEventListener('message', e => {
  if (e.data === 'controleer') e.waitUntil(ververs().catch(() => {}));
});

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
