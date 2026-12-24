'use strict';
{
  // Een code ziet er zo uit: { id, name, kind, val, kleur }
  // kind is 'img' (een afbeelding als data-URL) of 'ean' (een barcode van 13 cijfers).
  // kleur is een van de KLEUREN. Oudere codes en back-ups hebben die nog niet.

  const el = id => document.getElementById(id);

  // ---------- Bijwerken ----------

  // Dit staat vooraan, zodat het ook werkt als er verderop iets misgaat.
  // sw.js geeft een seintje als er een nieuwe versie klaarstaat. Staat er een code of formulier open,
  // versleep je een kaart of kun je nog iets terugzetten, dan wacht het herladen tot je daarmee klaar bent.
  let nieuweVersie = false;
  const herlaadAlsHetKan = () => {
    if (nieuweVersie && !document.querySelector('dialog[open], .gesleept') && el('balk').hidden) location.reload();
  };
  navigator.serviceWorker?.addEventListener('message', e => {
    if (e.data !== 'bijgewerkt') return;
    nieuweVersie = true;
    herlaadAlsHetKan();
  });
  document.addEventListener('close', herlaadAlsHetKan, true);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    herlaadAlsHetKan();
    navigator.serviceWorker?.controller?.postMessage('controleer');
  });

  // ---------- Instellingen ----------

  const OPSLAG = 'scannie-codes';
  const GESLEEPT = 'scannie-gesleept';      // staat er zodra je een keer hebt gesleept
  const LAATSTE_BACKUP = 'scannie-backup';  // de datum, zoals 2026-12-24
  const KLEUREN = ['roze', 'blauw', 'geel', 'groen'];  // dezelfde namen als in index.html en style.css
  const MAX_AFBEELDING = 1200;            // langste zijde in pixels
  const MAX_BACKUP = 20 * 1024 * 1024;    // 20 MB

  let codes = [];
  let open = null;        // de code die groot in beeld staat
  let bewerkt = null;     // de code in het formulier, of null bij een nieuwe
  let verwijderd = null;  // { plek, code } zolang terugzetten kan
  let balkTimer;

  // ---------- Controleren ----------

  // Het laatste cijfer van een EAN-13 wordt uit de eerste 12 berekend.
  const controlecijfer = twaalf => {
    const som = [...twaalf].reduce((t, c, i) => t + Number(c) * (i % 2 ? 3 : 1), 0);
    return String((10 - som % 10) % 10);
  };
  const isEan = v => /^\d{13}$/.test(v) && controlecijfer(v.slice(0, 12)) === v[12];

  const isGeldig = c =>
    c !== null && typeof c === 'object' &&
    typeof c.name === 'string' && c.name.trim() !== '' && c.name.length <= 40 &&
    typeof c.val === 'string' &&
    (c.kind === 'img' ? /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(c.val)
      : c.kind === 'ean' && isEan(c.val));

  // ---------- Kleuren ----------

  // Zonder geldige kleur telt de plek in de lijst: roze, blauw, geel, groen en weer opnieuw.
  const metKleur = (c, plek) => KLEUREN.includes(c.kleur) ? c : { ...c, kleur: KLEUREN[plek % KLEUREN.length] };

  // De kleur die het minst voorkomt, als voorstel voor een nieuwe code.
  const vrijeKleur = () => {
    const aantal = k => codes.filter(c => c.kleur === k).length;
    return KLEUREN.reduce((beste, k) => aantal(k) < aantal(beste) ? k : beste);
  };

  // ---------- Bewaren ----------

  const laad = () => {
    let ruw = null;
    try {
      ruw = localStorage.getItem(OPSLAG);
      const lijst = ruw === null ? [] : JSON.parse(ruw);
      codes = lijst.filter(isGeldig).map((c, i) => metKleur({ ...c, id: String(c.id) }, i));
      if (codes.length === lijst.length) return;
    } catch {
      codes = [];
    }
    // Er klopt iets niet. Bewaar het origineel apart, zodat het niet wordt overschreven.
    try { if (ruw) localStorage.setItem(OPSLAG + '-beschadigd', ruw); } catch { /* niets aan te doen */ }
    meld(ruw === null
      ? 'De browser blokkeert de opslag. Codes kunnen niet worden bewaard.'
      : 'Niet alle codes konden worden gelezen. Zet je back-up terug of voeg ze opnieuw toe.');
  };

  // Voor kleine dingen die niet erg zijn om te vergeten.
  const onthoud = (naam, waarde) => { try { localStorage.setItem(naam, waarde); } catch { /* dan niet */ } };
  const herinner = naam => { try { return localStorage.getItem(naam); } catch { return null; } };

  // Bewaart de nieuwe lijst. Lukt dat niet, dan blijft de oude lijst staan.
  const bewaar = nieuweLijst => {
    try {
      localStorage.setItem(OPSLAG, JSON.stringify(nieuweLijst));
    } catch {
      return false;
    }
    codes = nieuweLijst;
    tekenLijst();
    return true;
  };

  // ---------- Codes tekenen ----------

  const tekenBarcode = v => {
    const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
    const patroon = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'][v[0]];
    const R = c => L[c].replace(/./g, bit => 1 - bit);
    const G = c => [...R(c)].reverse().join('');
    const links = [...v.slice(1, 7)].map((c, i) => patroon[i] === 'L' ? L[c] : G(c)).join('');
    const rechts = [...v.slice(7)].map(R).join('');
    const strepen = '101' + links + '01010' + rechts + '101';
    // 11 lege stroken links en 7 rechts: die witte rand hebben scanners nodig.
    const pad = [...strepen].map((bit, i) => bit === '1' ? `M${i + 11} 0h1v56h-1z` : '').join('');
    const ruimte = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ruimte, 'svg');
    svg.setAttribute('viewBox', '0 0 113 56');
    svg.setAttribute('shape-rendering', 'crispEdges');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Barcode');
    const strepenpad = document.createElementNS(ruimte, 'path');
    strepenpad.setAttribute('d', pad);
    svg.append(strepenpad);
    return svg;
  };

  const tekenCode = c => {
    if (c.kind === 'ean') return tekenBarcode(c.val);
    const img = new Image();
    img.src = c.val;
    img.alt = 'Afbeelding van de code';
    img.draggable = false;
    return img;
  };

  // ---------- Lijst ----------

  const meld = tekst => {
    el('melding').textContent = tekst;
    el('melding').hidden = !tekst;
    if (tekst) scrollTo(0, 0);
  };

  const tekenLijst = () => {
    el('lijst').replaceChildren(...codes.map(c => {
      const kaart = document.createElement('button');
      const naam = document.createElement('b');
      const plaatje = document.createElement('span');
      kaart.className = `kaart ${c.kleur}`;
      kaart.dataset.id = c.id;
      naam.textContent = c.name;
      plaatje.className = 'plaatje';
      plaatje.setAttribute('aria-hidden', 'true');
      plaatje.append(tekenCode(c));
      kaart.append(naam, plaatje);
      kaart.onclick = () => toonCode(c);
      return kaart;
    }));
    if (!codes.length) {
      const leeg = document.createElement('p');
      leeg.textContent = 'Nog geen codes. Tik op de plus om er een toe te voegen.';
      el('lijst').append(leeg);
    }
    el('backup').hidden = !codes.length;
    el('sleeptip').hidden = codes.length < 2 || herinner(GESLEEPT) !== null;
    toonLaatsteBackup();
  };

  // ---------- Volgorde slepen ----------

  // Even ingedrukt houden begint het slepen. Een korte tik opent de code en vegen blijft scrollen.
  let druk = null;           // { kaart, vinger, y, greep, timer, sleept } zolang een kaart is ingedrukt
  let netGesleept = false;   // de klik direct na het slepen telt niet mee

  // Laat een kaart naar zijn plek glijden, behalve als de telefoon op minder beweging staat.
  const glij = (kaart, vanaf, schaal = 1) => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    kaart.animate([{ transform: `translateY(${vanaf - kaart.offsetTop}px) scale(${schaal})` }, { transform: 'none' }], { duration: 180, easing: 'ease-out' });
  };

  // De buurkaart wisselt van plek. De gesleepte kaart zelf blijft staan, anders laat de browser de vinger los.
  const wissel = (kaart, buur, kant) => {
    const vanaf = buur.offsetTop;
    kaart[kant](buur);
    glij(buur, vanaf);
  };

  const toonPlek = kaart => {
    const plek = el('plek');
    plek.hidden = false;
    plek.style.top = `${kaart.offsetTop}px`;
    plek.style.left = `${kaart.offsetLeft}px`;
    plek.style.width = `${kaart.offsetWidth}px`;
    plek.style.height = `${kaart.offsetHeight}px`;
  };

  const volgVinger = () => {
    if (!druk?.sleept) return;
    const { kaart, y, greep } = druk;
    if (!kaart.isConnected) { druk = null; el('plek').hidden = true; return; }  // de lijst is in een ander tabblad veranderd
    if (y < 80) scrollBy(0, -8);
    if (y > innerHeight - 80) scrollBy(0, 8);
    // De kaart blijft binnen de lijst, zodat hij niet over de tekst erboven of eronder schuift.
    const lijst = el('lijst');
    const laagste = lijst.offsetTop + lijst.offsetHeight - kaart.offsetHeight;
    const boven = Math.min(laagste, Math.max(lijst.offsetTop, y + scrollY - greep));
    const midden = k => k.offsetTop + k.offsetHeight / 2;
    while (kaart.previousElementSibling && boven < midden(kaart.previousElementSibling)) wissel(kaart, kaart.previousElementSibling, 'after');
    while (kaart.nextElementSibling && boven + kaart.offsetHeight > midden(kaart.nextElementSibling)) wissel(kaart, kaart.nextElementSibling, 'before');
    kaart.style.transform = `translateY(${boven - kaart.offsetTop}px) scale(1.03)`;
    druk.boven = boven;
    toonPlek(kaart);
    requestAnimationFrame(volgVinger);
  };

  const laatLos = bewaren => {
    if (!druk) return;
    clearTimeout(druk.timer);
    const { sleept, kaart, boven } = druk;
    druk = null;
    if (!sleept) return;
    el('plek').hidden = true;
    netGesleept = true;
    setTimeout(() => { netGesleept = false; }, 100);
    const volgorde = [...el('lijst').children].map(k => k.dataset.id);
    const lijst = volgorde.map(id => codes.find(c => c.id === id));
    if (bewaren && lijst.some((c, i) => c !== codes[i])) onthoud(GESLEEPT, 'ja');
    if (!bewaren || !bewaar(lijst)) tekenLijst();
    if (bewaren && codes !== lijst) meld('De volgorde kan niet worden bewaard. De opslag is vol of geblokkeerd.');
    const losgelaten = [...el('lijst').children].find(k => k.dataset.id === kaart.dataset.id);
    if (losgelaten) glij(losgelaten, boven, 1.03);
    herlaadAlsHetKan();
  };

  el('lijst').onpointerdown = e => {
    const kaart = e.target.closest('.kaart');
    if (!kaart || !e.isPrimary || e.button !== 0 || codes.length < 2) return;
    laatLos(false);
    druk = { kaart, vinger: e.pointerId, y: e.clientY, sleept: false };
    druk.timer = setTimeout(() => {
      druk.sleept = true;
      druk.greep = druk.y - kaart.getBoundingClientRect().top;
      kaart.setPointerCapture(druk.vinger);
      kaart.classList.add('gesleept');
      navigator.vibrate?.(20);
      volgVinger();
    }, 400);
  };
  el('lijst').onpointermove = e => {
    if (e.pointerId !== druk?.vinger) return;
    if (druk.sleept) druk.y = e.clientY;
    else if (Math.abs(e.clientY - druk.y) > 10) laatLos(false);
  };
  el('lijst').onpointerup = e => { if (e.pointerId === druk?.vinger) laatLos(true); };
  el('lijst').onpointercancel = e => { if (e.pointerId === druk?.vinger) laatLos(false); };
  el('lijst').oncontextmenu = e => { if (druk) e.preventDefault(); };
  el('lijst').addEventListener('touchmove', e => { if (druk?.sleept) e.preventDefault(); }, { passive: false });
  el('lijst').addEventListener('click', e => { if (netGesleept) e.stopPropagation(); }, true);

  // ---------- Code groot in beeld ----------

  let schermslot = null;
  const houdSchermAan = async () => {
    try {
      const slot = await navigator.wakeLock.request('screen');
      schermslot?.release();
      schermslot = slot;
      if (!el('codescherm').open) laatSchermLos();
    } catch { /* niet elke telefoon kan dit */ }
  };
  const laatSchermLos = () => { schermslot?.release(); schermslot = null; };

  const toonCode = c => {
    open = c;
    el('codenaam').textContent = c.name;
    el('groot').replaceChildren(tekenCode(c));
    el('cijfers').textContent = c.kind === 'ean' ? c.val : '';
    el('teller').textContent = codes.length > 1 ? `${codes.findIndex(k => k.id === c.id) + 1} van ${codes.length}` : '';
    if (!el('codescherm').open) el('codescherm').showModal();
    houdSchermAan();
  };

  // Vegen of de pijltjestoetsen: stap is 1 voor de volgende code en -1 voor de vorige.
  const blader = stap => {
    const plek = codes.findIndex(c => c.id === open.id);
    const c = plek < 0 ? undefined : codes[plek + stap];
    if (!c) return;
    toonCode(c);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    el('groot').animate([{ transform: `translateX(${stap * 60}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 180, easing: 'ease-out' });
  };

  let veeg = null;  // waar de vinger neerkwam
  el('codescherm').onpointerdown = e => { veeg = e.isPrimary ? { x: e.clientX, y: e.clientY } : null; };
  el('codescherm').onpointercancel = () => { veeg = null; };
  // Houd de browser zelf van de veeg af. Met touch-action in de CSS mist Chrome soms de tik die erna komt.
  el('codescherm').addEventListener('touchmove', e => {
    if (!veeg || e.touches.length > 1 || !e.cancelable) return;
    if (Math.abs(e.touches[0].clientX - veeg.x) > Math.abs(e.touches[0].clientY - veeg.y)) e.preventDefault();
  }, { passive: false });
  el('codescherm').onpointerup = e => {
    if (!veeg) return;
    const [x, y] = [e.clientX - veeg.x, e.clientY - veeg.y];
    veeg = null;
    if (Math.abs(x) > 60 && Math.abs(x) > 2 * Math.abs(y)) blader(x < 0 ? 1 : -1);
  };
  el('codescherm').onkeydown = e => {
    if (e.key === 'ArrowRight') blader(1);
    if (e.key === 'ArrowLeft') blader(-1);
  };

  el('sluiten').onclick = () => el('codescherm').close();
  el('codescherm').onclose = laatSchermLos;
  el('bewerken').onclick = () => openFormulier(open);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && el('codescherm').open) houdSchermAan();
  });

  // ---------- Afbeelding kiezen en bijsnijden ----------

  let bron = null;      // de gekozen afbeelding
  let kader = null;     // het gekozen stuk { x, y, b, h } in pixels van de bron
  let keuze = 0;        // telt mee, zodat een trage eerdere keuze een latere niet overschrijft
  let sleepStart = null;

  const tekenVoorbeeld = () => {
    const doek = el('voorbeeld');
    const pen = doek.getContext('2d');
    pen.fillStyle = '#fff';
    pen.fillRect(0, 0, doek.width, doek.height);
    pen.drawImage(bron, 0, 0, doek.width, doek.height);
    if (kader) {
      const s = doek.width / bron.naturalWidth;
      const [x, y, b, h] = [kader.x * s, kader.y * s, kader.b * s, kader.h * s];
      pen.fillStyle = '#12163ab0';
      pen.beginPath();
      pen.rect(0, 0, doek.width, doek.height);
      pen.rect(x, y, b, h);
      pen.fill('evenodd');
      pen.strokeStyle = '#e0457b';
      pen.lineWidth = Math.max(3, doek.width / 150);
      pen.strokeRect(x, y, b, h);
    }
    el('heleafbeelding').hidden = !kader;
  };

  const wisAfbeelding = () => {
    keuze++;
    bron = kader = sleepStart = null;
    el('bestand').value = '';
    el('uitsnede').hidden = true;
    el('bewaren').disabled = false;
  };

  // Chrome op Android kan codes in een afbeelding zelf vinden. Andere browsers slaan dit over.
  const zoekCode = async img => {
    try {
      const gevonden = await new BarcodeDetector().detect(img);
      if (gevonden.length !== 1) return null;
      const r = gevonden[0].boundingBox;
      const rand = Math.max(r.width, r.height) * 0.04;
      const x = Math.max(0, r.x - rand);
      const y = Math.max(0, r.y - rand);
      const b = Math.min(img.naturalWidth, r.x + r.width + rand) - x;
      const h = Math.min(img.naturalHeight, r.y + r.height + rand) - y;
      return b > 10 && h > 10 ? { x, y, b, h } : null;
    } catch {
      return null;
    }
  };

  const leesAlsUrl = bestand => new Promise((klaar, mis) => {
    const lezer = new FileReader();
    lezer.onload = () => klaar(lezer.result);
    lezer.onerror = mis;
    lezer.readAsDataURL(bestand);
  });

  el('bestand').onchange = async () => {
    const bestand = el('bestand').files[0];
    if (!bestand) return;
    const dezeKeuze = ++keuze;
    bron = kader = null;
    el('uitsnede').hidden = true;
    el('fout').textContent = '';
    el('bewaren').disabled = true;
    try {
      const img = new Image();
      img.src = await leesAlsUrl(bestand);
      await img.decode();
      if (!img.naturalWidth) throw new Error('leeg');
      const gevonden = await zoekCode(img);
      if (dezeKeuze !== keuze) return;
      bron = img;
      kader = gevonden;
      const s = Math.min(1, 1000 / Math.max(img.naturalWidth, img.naturalHeight));
      el('voorbeeld').width = Math.max(1, Math.round(img.naturalWidth * s));
      el('voorbeeld').height = Math.max(1, Math.round(img.naturalHeight * s));
      el('uitsnede').hidden = false;
      el('uitsnedetip').textContent = gevonden
        ? 'Code gevonden. Klopt het kader niet? Sleep er zelf een om de code.'
        : 'Sleep een kader om de code, met een klein wit randje eromheen.';
      tekenVoorbeeld();
    } catch {
      if (dezeKeuze === keuze) el('fout').textContent = 'Deze afbeelding kan niet worden geopend. Maak er een schermafbeelding van en kies die.';
    } finally {
      if (dezeKeuze === keuze) el('bewaren').disabled = false;
    }
  };

  const plekInBron = e => {
    const r = el('voorbeeld').getBoundingClientRect();
    const binnen = v => Math.min(1, Math.max(0, v));
    return {
      x: binnen((e.clientX - r.left) / r.width) * bron.naturalWidth,
      y: binnen((e.clientY - r.top) / r.height) * bron.naturalHeight,
    };
  };
  el('voorbeeld').onpointerdown = e => {
    el('voorbeeld').setPointerCapture(e.pointerId);
    sleepStart = plekInBron(e);
  };
  el('voorbeeld').onpointermove = e => {
    if (!sleepStart) return;
    const p = plekInBron(e);
    const nieuw = {
      x: Math.min(p.x, sleepStart.x), y: Math.min(p.y, sleepStart.y),
      b: Math.abs(p.x - sleepStart.x), h: Math.abs(p.y - sleepStart.y),
    };
    // Een tik of een heel klein sleepje telt niet mee.
    if (nieuw.b < bron.naturalWidth * 0.04 || nieuw.h < bron.naturalHeight * 0.02) return;
    kader = nieuw;
    tekenVoorbeeld();
  };
  el('voorbeeld').onpointerup = el('voorbeeld').onpointercancel = () => { sleepStart = null; };
  el('heleafbeelding').onclick = () => { kader = null; tekenVoorbeeld(); };

  // Maakt een nieuwe afbeelding van alleen het gekozen stuk, met een witte rand.
  const maakAfbeelding = () => {
    const k = kader ?? { x: 0, y: 0, b: bron.naturalWidth, h: bron.naturalHeight };
    const s = Math.min(1, MAX_AFBEELDING / Math.max(k.b, k.h));
    const breed = Math.max(1, Math.round(k.b * s));
    const hoog = Math.max(1, Math.round(k.h * s));
    const rand = kader ? Math.round(Math.max(breed, hoog) * 0.06) : 0;
    const doek = document.createElement('canvas');
    doek.width = breed + 2 * rand;
    doek.height = hoog + 2 * rand;
    const pen = doek.getContext('2d');
    pen.fillStyle = '#fff';
    pen.fillRect(0, 0, doek.width, doek.height);
    pen.drawImage(bron, k.x, k.y, k.b, k.h, rand, rand, breed, hoog);
    return doek.toDataURL('image/jpeg', 0.92);
  };

  // ---------- Formulier ----------

  const toonVelden = () => {
    const soort = el('soort').value;
    el('afbeeldingveld').hidden = soort !== 'img';
    el('inhoudveld').hidden = soort === 'img';
    el('fout').textContent = '';
  };

  const openFormulier = c => {
    bewerkt = c;
    el('formulier').reset();
    wisAfbeelding();
    el('formtitel').textContent = c ? 'Code bewerken' : 'Code toevoegen';
    el('verwijderen').hidden = !c;
    if (c) {
      el('soort').value = c.kind;
      el('inhoud').value = c.kind === 'img' ? '' : c.val;
      el('naam').value = c.name;
    }
    el('formulier').elements.kleur.value = c ? c.kleur : vrijeKleur();
    toonVelden();
    el('formscherm').showModal();
    el('formscherm').scrollTop = 0;
  };

  // Geeft { val } terug, of { fout } met wat de gebruiker moet doen.
  const leesInvoer = soort => {
    if (soort === 'img') {
      if (bron) return { val: maakAfbeelding() };
      if (bewerkt?.kind === 'img') return { val: bewerkt.val };
      return { fout: 'Kies een afbeelding.' };
    }
    const v = el('inhoud').value.replace(/[\s-]/g, '');
    if (!/^\d{13}$/.test(v)) return { fout: 'Vul alle 13 cijfers in. Heeft je code er meer of minder, kies dan een afbeelding.' };
    if (!isEan(v)) return { fout: 'Deze cijfers kloppen niet. Kijk ze nog eens na.' };
    return { val: v };
  };

  el('formulier').onsubmit = e => {
    e.preventDefault();
    if (el('bewaren').disabled) return;
    const soort = el('soort').value;
    const naam = el('naam').value.trim();
    const { val, fout } = leesInvoer(soort);
    el('fout').textContent = fout ?? (naam ? '' : 'Geef de code een naam.');
    if (fout || !naam) return;

    const code = { id: bewerkt?.id ?? crypto.randomUUID(), name: naam, kind: soort, val, kleur: el('formulier').elements.kleur.value };
    const bestaat = codes.some(c => c.id === code.id);  // kan in een ander tabblad verwijderd zijn
    const lijst = bestaat ? codes.map(c => c.id === code.id ? code : c) : [...codes, code];
    if (!bewaar(lijst)) {
      el('fout').textContent = 'Bewaren lukt niet. De opslag is vol of geblokkeerd.';
      return;
    }
    navigator.storage?.persist?.().catch(() => {});  // vraagt de browser de codes niet op te ruimen
    el('formscherm').close();
    toonCode(code);
  };

  el('soort').onchange = toonVelden;
  el('toevoegen').onclick = () => openFormulier(null);
  el('annuleren').onclick = () => el('formscherm').close();
  el('formscherm').onclose = wisAfbeelding;

  // ---------- Verwijderen en terugzetten ----------

  el('verwijderen').onclick = () => {
    const plek = codes.findIndex(c => c.id === bewerkt.id);
    const code = codes[plek];
    if (!code || !bewaar(codes.filter(c => c !== code))) {
      el('fout').textContent = 'Verwijderen lukt niet.';
      return;
    }
    verwijderd = { plek, code };
    el('formscherm').close();
    el('codescherm').close();
    el('balktekst').textContent = `${code.name} verwijderd`;
    el('balk').hidden = false;
    clearTimeout(balkTimer);
    balkTimer = setTimeout(() => { el('balk').hidden = true; herlaadAlsHetKan(); }, 8000);
  };

  el('herstel').onclick = () => {
    clearTimeout(balkTimer);
    el('balk').hidden = true;
    if (!bewaar([...codes.slice(0, verwijderd.plek), verwijderd.code, ...codes.slice(verwijderd.plek)])) meld('Terugzetten lukt niet. De opslag is vol of geblokkeerd.');
  };

  // ---------- Back-up ----------

  const toonLaatsteBackup = () => {
    const datum = new Date(`${herinner(LAATSTE_BACKUP)}T00:00`);
    el('laatstebackup').hidden = !codes.length;
    el('laatstebackup').textContent = isNaN(datum)
      ? 'Nog geen back-up gemaakt.'
      : `Laatste back-up: ${datum.toLocaleDateString('nl', { day: 'numeric', month: 'long', year: 'numeric' })}`;
  };

  el('backup').onclick = async () => {
    const nu = new Date();
    const vandaag = [nu.getFullYear(), nu.getMonth() + 1, nu.getDate()].map(n => String(n).padStart(2, '0')).join('-');
    const gelukt = () => { onthoud(LAATSTE_BACKUP, vandaag); toonLaatsteBackup(); };
    const tekst = JSON.stringify({ app: 'scannie', versie: 1, codes: codes.map(({ name, kind, val, kleur }) => ({ name, kind, val, kleur })) });
    const bestand = new File([tekst], `scannie-backup-${vandaag}.txt`, { type: 'text/plain' });
    // Op een telefoon opent het deelmenu, op een computer wordt het bestand gedownload.
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [bestand] })) {
      try {
        await navigator.share({ files: [bestand] });
        gelukt();
        return;
      } catch (e) {
        if (e.name === 'AbortError') return;
      }
    }
    const link = document.createElement('a');
    link.href = URL.createObjectURL(bestand);
    link.download = bestand.name;
    link.click();
    gelukt();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    meld('Back-up gemaakt. Bewaar het bestand op een veilige plek, want iedereen kan de codes erin lezen.');
  };

  el('terugzetten').onclick = () => el('backupbestand').click();
  el('backupbestand').onchange = async () => {
    const bestand = el('backupbestand').files[0];
    if (!bestand) return;
    try {
      if (bestand.size > MAX_BACKUP) throw new Error('te groot');
      const inhoud = JSON.parse(await bestand.text());
      if (inhoud?.app !== 'scannie' || !Array.isArray(inhoud.codes)) throw new Error('geen back-up');
      const geldig = inhoud.codes.filter(isGeldig);
      const sleutel = c => JSON.stringify([c.name, c.kind, c.val]);
      const aanwezig = new Set(codes.map(sleutel));
      const nieuw = [];
      for (const c of geldig) {
        if (aanwezig.has(sleutel(c))) continue;
        aanwezig.add(sleutel(c));
        nieuw.push(metKleur({ id: crypto.randomUUID(), name: c.name, kind: c.kind, val: c.val, kleur: c.kleur }, codes.length + nieuw.length));
      }
      if (nieuw.length && !bewaar([...codes, ...nieuw])) {
        meld('Terugzetten lukt niet. De opslag is vol of geblokkeerd.');
      } else {
        const overgeslagen = inhoud.codes.length - geldig.length;
        meld(`${nieuw.length} ${nieuw.length === 1 ? 'code' : 'codes'} toegevoegd.` + (overgeslagen ? ` ${overgeslagen} onleesbaar en overgeslagen.` : ''));
      }
    } catch {
      meld('Dit is geen geldige back-up van Scannie.');
    }
    el('backupbestand').value = '';
  };

  // ---------- Starten ----------

  // Staat de app ook in een ander tabblad open, neem dan de wijzigingen daarvan over.
  addEventListener('storage', e => { if (e.key === OPSLAG) { laad(); tekenLijst(); } });

  const geinstalleerd = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  el('installeertip').hidden = geinstalleerd || !matchMedia('(pointer: coarse)').matches;

  laad();
  tekenLijst();
  navigator.serviceWorker?.register('sw.js').catch(() => {});
}
