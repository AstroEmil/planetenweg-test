// Planetenweg – Stationsseite (läuft auf GitHub Pages ebenso wie als Datei-Material in Moodle)
// Die Liste der Stationen steht in planeten.js.
(function () {
  'use strict';

  const RAHMEN = 2.1;   // Startansicht im Größenvergleich: sichtbarer Bereich in Jupiter-Radien (Platz für Saturnringe)
  const FOV = 30;       // fester Bildwinkel im Größenvergleich (Grad)
  const ZOOMSTUFEN = [1, 1.35, 1.75, 2.25, 3];   // Leser: Breite der Seiten relativ zur Bildschirmbreite
  const JS_ORDNER = new URL('./', document.currentScript.src).href;

  const $ = (id) => document.getElementById(id);
  const mv = $('viewer'), fehler = $('fehler'), auswahl = $('auswahl');
  const ref = PLANETEN.find(p => p.id === REFERENZ);
  const erde = PLANETEN.find(p => p.id === 'erde');
  const zahl = (x, n) => x.toLocaleString('de-DE', { minimumFractionDigits: n, maximumFractionDigits: n });
  const schuetze = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let index = 0, modus = 'normiert', mass = null, ladeNr = 0, breite = 0, station = false;
  const knoepfe = [];

  const zeigeFehler = (html) => { fehler.innerHTML = html; fehler.hidden = false; };
  const versteckeFehler = () => { fehler.hidden = true; fehler.innerHTML = ''; };
  const MELDUNG_LOGIN = '<strong>Kein Zugriff auf die Datei.</strong> Moodle verlangt eine (neue) Anmeldung. ' +
    'Bitte die Seite neu laden oder den QR-Code noch einmal scannen. Hilft das nicht: Lehrkraft fragen (Gastzugang im Kurs).';

  // ---------- Übersicht: Knöpfe nach Gruppen ----------
  [['Stern', 'Sonne'], ['Planet', 'Planeten'], ['Mond', 'Monde'], ['Zwergplanet', 'Zwergplaneten']].forEach(([art, titel]) => {
    const liste = PLANETEN.map((p, i) => [p, i]).filter(([p]) => (p.art || 'Planet') === art);
    if (!liste.length) return;
    const g = document.createElement('div');
    g.className = 'gruppe';
    g.innerHTML = `<span>${titel}</span>`;
    liste.forEach(([p, i]) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = p.name;
      b.addEventListener('click', () => zeigePlanet(i));
      knoepfe[i] = b; g.appendChild(b);
    });
    auswahl.appendChild(g);
  });

  // ---------- Dateien prüfen ----------
  // Fragt nur die Kopfzeilen ab (HEAD). Lehnt der Server HEAD ab, wird GET begonnen und sofort abgebrochen.
  // Liefert zusätzlich die Fassung (ETag), damit nach dem Austausch einer Datei nie die alte aus dem Zwischenspeicher erscheint.
  // login = true: Moodle hat auf die Anmeldeseite umgeleitet (Gastzugang fehlt oder Sitzung abgelaufen).
  async function pruefe(pfad) {
    for (const methode of ['HEAD', 'GET']) {
      const abbruch = new AbortController();
      try {
        const r = await fetch(pfad, { method: methode, cache: 'no-store', credentials: 'same-origin', signal: abbruch.signal });
        abbruch.abort();
        if (methode === 'HEAD' && (r.status === 405 || r.status === 501)) continue;
        const typ = r.headers.get('content-type') || '';
        const login = r.redirected || (r.ok && /text\/html/.test(typ));
        const v = (r.headers.get('etag') || r.headers.get('last-modified') || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 40);
        return { da: r.ok && !login, status: r.status, login, v };
      } catch (e) {
        if (methode === 'GET') return { da: false, status: 0, login: false, v: '' };
      }
    }
    return { da: false, status: 0, login: false, v: '' };
  }
  const mitFassung = (pfad, v) => v ? `${pfad}?v=${v}` : pfad;

  // ---------- Welche Station? ----------
  // QR-Code: index.html?station=erde   (bleibt auch nach einer Moodle-Anmeldung erhalten)
  // ältere Codes: index.html#erde      (funktioniert weiterhin)
  function start() {
    versteckeFehler();
    const such = new URLSearchParams(location.search).get('station') || '';
    const id = decodeURIComponent(such || location.hash.slice(1)).trim().toLowerCase();
    const i = PLANETEN.findIndex(p => p.id === id);
    station = i >= 0;
    auswahl.hidden = station;                      // an einer Station: keine Auswahl, nur dieses Objekt
    $('lehrkraft').hidden = station;
    zeigePlanet(station ? i : Math.max(0, PLANETEN.findIndex(p => p.id === START)));
    if (id && !station) zeigeFehler(`<strong>Unbekannte Station „${schuetze(id)}“.</strong> Stimmt der QR-Code?`);
  }

  async function zeigePlanet(i) {
    index = i; mass = null; const nr = ++ladeNr;
    const p = PLANETEN[i];
    if (!fehler.innerHTML.includes('Unbekannte')) versteckeFehler();
    knoepfe.forEach((b, k) => b && b.setAttribute('aria-pressed', k === i));
    $('titel').textContent = p.name;
    $('oberzeile').textContent = station
      ? `Planetenweg · ${p.nr ? 'Station ' + p.nr + ' · ' : ''}${p.art || 'Planet'}`
      : 'Planetenweg · Übersicht';
    document.title = `${p.name} – Planetenweg`;
    mv.setAttribute('alt', `3D-Modell: ${p.name}`);
    // erst unverändert laden und messen
    mv.setAttribute('scale', '1 1 1');
    mv.setAttribute('camera-target', 'auto auto auto');
    mv.setAttribute('field-of-view', 'auto');
    mv.setAttribute('camera-orbit', '0deg 75deg auto');
    ['min-camera-orbit', 'max-camera-orbit', 'min-field-of-view', 'max-field-of-view'].forEach(a => mv.removeAttribute(a));
    $('vergleich').hidden = true;
    schreibeDaten();
    zeigeMaterial(p, nr);

    if (window.EINGEBETTET && EINGEBETTET[p.id]) { mv.setAttribute('src', EINGEBETTET[p.id]); return; }
    const pfad = `modelle/${p.id}.glb`;
    const r = await pruefe(pfad);
    if (nr !== ladeNr) return;                     // inzwischen anderes Objekt gewählt
    if (r.login) { mv.removeAttribute('src'); zeigeFehler(MELDUNG_LOGIN); return; }
    if (r.status === 404) {
      mv.removeAttribute('src');
      zeigeFehler(`<strong>Datei nicht gefunden:</strong> <code>${pfad}</code>. ` +
        'Liegt sie im Ordner „modelle“ und stimmt der Name genau (Kleinschreibung)?');
      return;
    }
    $('ladebalken').hidden = false;
    mv.setAttribute('src', mitFassung(pfad, r.v));
  }

  // ---------- Infokarten und Infotexte ----------
  // Großer Knopf: jeweils die ERSTE Datei aus planeten.js (eigene Infokarte, eigener Infotext).
  // Kleine Knöpfe "Mehr dazu": alle weiteren Dateien (z. B. Mondkarten, Text zu den Monden).
  const SYMBOL_TEXT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/></svg>';
  const SYMBOL_KARTE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M7 13h4M7 16h7M15 13h2"/></svg>';
  const ARTEN = [
    { schluessel: 'infokarten', ordner: 'infokarten', wort: 'Infokarte', symbol: SYMBOL_KARTE, klasse: 'knopf-karte',
      titel: () => (typeof INFOKARTEN !== 'undefined' ? INFOKARTEN : {}) },
    { schluessel: 'infotexte', ordner: 'infotexte', wort: 'Infotext', symbol: SYMBOL_TEXT, klasse: 'knopf-text',
      titel: () => (typeof INFOTEXTE !== 'undefined' ? INFOTEXTE : {}) },
  ];

  async function zeigeMaterial(p, nr) {
    const haupt = $('material-haupt'), mehr = $('material-mehr');
    haupt.innerHTML = ''; mehr.innerHTML = ''; mehr.hidden = true;
    const listen = ARTEN.map(art => ({ art, namen: p[art.schluessel] || [p.id] }));
    const ergebnisse = await Promise.all(listen.map(({ art, namen }) =>
      Promise.all(namen.map(n => pruefe(`${art.ordner}/${n}.pdf`)))));
    if (nr !== ladeNr) return;
    const extras = [];
    listen.forEach(({ art, namen }, k) => {
      const titel = art.titel();
      namen.forEach((n, j) => {
        const r = ergebnisse[k][j];
        const name = titel[n] || n;
        const url = mitFassung(`${art.ordner}/${n}.pdf`, r.v);
        if (j === 0) {
          if (r.da) {
            const b = document.createElement('button');
            b.type = 'button'; b.className = `knopf-material ${art.klasse}`;
            b.innerHTML = art.symbol + art.wort;
            b.setAttribute('aria-label', `${art.wort}: ${name}`);
            b.addEventListener('click', () => oeffneLeser(url, `${art.wort}: ${name}`));
            haupt.appendChild(b);
          } else {
            const s = document.createElement('span');
            s.className = 'material-fehlt';
            s.textContent = r.login ? `${art.wort}: keine Berechtigung (Seite neu laden)` : `${art.wort} folgt`;
            haupt.appendChild(s);
          }
        } else if (r.da) {
          extras.push({ art, name, url });
        }
      });
    });
    if (extras.length) {
      const l = document.createElement('span');
      l.className = 'material-label'; l.textContent = 'Mehr dazu:';
      mehr.appendChild(l);
      extras.forEach(({ art, name, url }) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'chip';
        b.innerHTML = art.symbol + schuetze(name);
        b.setAttribute('aria-label', `${art.wort}: ${name}`);
        b.title = `${art.wort}: ${name}`;
        b.addEventListener('click', () => oeffneLeser(url, `${art.wort}: ${name}`));
        mehr.appendChild(b);
      });
      mehr.hidden = false;
    }
  }

  // ---------- 3D-Modell ----------
  mv.addEventListener('progress', (ev) => {
    const anteil = ev.detail && typeof ev.detail.totalProgress === 'number' ? ev.detail.totalProgress : 0;
    $('balken-fuellung').style.width = `${Math.round(anteil * 100)}%`;
    $('ladetext').textContent = `Modell wird geladen … ${Math.round(anteil * 100)} %`;
    if (anteil >= 1) $('ladebalken').hidden = true;
  });

  mv.addEventListener('load', () => {
    $('ladebalken').hidden = true;
    const d = mv.getDimensions(), c = mv.getBoundingBoxCenter();
    const p = PLANETEN[index];
    // Durchmesser im Modell: kleinste Ausdehnung (Saturnringe zählen so nicht mit), bei länglichen Körpern die längste
    const masse = [d.x, d.y, d.z];
    mass = { d: p.messen === 'laengste' ? Math.max(...masse) : Math.min(...masse), c };
    anwenden(true);
  });

  mv.addEventListener('error', async (ev) => {
    $('ladebalken').hidden = true;
    const pfad = `modelle/${PLANETEN[index].id}.glb`;
    const r = await pruefe(pfad);
    if (r.login) { zeigeFehler(MELDUNG_LOGIN); return; }
    const technik = ev.detail && ev.detail.sourceError ? String(ev.detail.sourceError.message || ev.detail.sourceError) : '';
    zeigeFehler(`<strong>Modell konnte nicht geladen werden:</strong> <code>${pfad}</code>. ` +
      'Bitte Internetverbindung prüfen. Beim Export aus Blender: Format „glTF-Binär (.glb)“, Komprimierung aus.' +
      (technik ? `<br><small>Technischer Hinweis: ${schuetze(technik).slice(0, 200)}</small>` : ''));
  });

  // Kameraabstand so, dass ein Bereich von <rahmen> Jupiter-Radien sichtbar ist
  function abstand(rahmen) {
    const r = mv.getBoundingClientRect();
    return rahmen / (Math.tan(FOV / 2 * Math.PI / 180) * Math.min(1, r.width / r.height));
  }

  // zuruecksetzen = true: Startansicht (Blickwinkel und Zoom); sonst bleibt der Blickwinkel erhalten
  function anwenden(zuruecksetzen) {
    if (!mass) return;
    const o = mv.getCameraOrbit();
    const winkel = zuruecksetzen ? '0deg 75deg' : `${o.theta}rad ${o.phi}rad`;
    const p = PLANETEN[index];
    if (modus === 'normiert') {
      mv.setAttribute('scale', '1 1 1');
      mv.setAttribute('camera-target', 'auto auto auto');
      ['min-camera-orbit', 'max-camera-orbit', 'min-field-of-view', 'max-field-of-view'].forEach(a => mv.removeAttribute(a));
      mv.setAttribute('field-of-view', 'auto');
      mv.setAttribute('camera-orbit', `${winkel} auto`);
      $('vergleich').hidden = true;
    } else {
      // Objekt so skalieren, dass Jupiter den Radius 1 hat; die Startansicht ist für alle Objekte gleich weit weg.
      // Ausnahme: Objekte, die größer sind als die Bezugsgröße (Sonne) – dann rückt die Kamera so weit zurück, dass sie ganz zu sehen sind.
      const r = p.durchmesser / ref.durchmesser;          // Radius des Objekts in Jupiter-Radien
      const s = r * 2 / mass.d;
      const R = abstand(Math.max(RAHMEN, r * 1.15));
      mv.setAttribute('scale', `${s} ${s} ${s}`);
      mv.setAttribute('camera-target', `${mass.c.x * s}m ${mass.c.y * s}m ${mass.c.z * s}m`);
      mv.setAttribute('min-camera-orbit', `-Infinity 22.5deg ${Math.max(r * 2.5, 0.06)}m`);
      mv.setAttribute('max-camera-orbit', `Infinity 157.5deg ${R * 1.5}m`);
      mv.setAttribute('min-field-of-view', '10deg');
      mv.setAttribute('max-field-of-view', '45deg');
      mv.setAttribute('field-of-view', `${FOV}deg`);
      mv.setAttribute('camera-orbit', `${winkel} ${R}m`);
      zeichneVergleich();
      $('vergleich').hidden = false;
    }
    if (mv.jumpCameraToGoal) mv.jumpCameraToGoal();
  }

  // Maßstabsgetreue Skizze: Bezugsgröße (Jupiter) und das gewählte Objekt nebeneinander
  function zeichneVergleich() {
    const p = PLANETEN[index], D = 120, y = 72;
    const gross = Math.max(p.durchmesser, ref.durchmesser);
    const dRef = D * ref.durchmesser / gross, dP = Math.max(D * p.durchmesser / gross, 1.5);
    const xRef = p === ref ? 160 : 92;
    const kreisRef = `<circle cx="${xRef}" cy="${y}" r="${dRef / 2}" fill="none" stroke="var(--akzent)" stroke-width="1.5" stroke-dasharray="${dRef > 20 ? '5 4' : '2 2'}"/>` +
      `<text x="${xRef}" y="150" text-anchor="middle" fill="var(--leise)" font-size="12">${ref.name}</text>`;
    const kreisP = p === ref ? '' :
      `<circle cx="236" cy="${y}" r="${dP / 2}" fill="var(--planet)"/>` +
      `<text x="236" y="150" text-anchor="middle" fill="var(--text)" font-size="12">${p.name}</text>`;
    $('vergleich-svg').innerHTML = kreisRef + kreisP;
    let text;
    if (p === ref) text = `Bezugsgröße: ${ref.name}`;
    else if (p.durchmesser > ref.durchmesser) text = `Maßstabsgetreu: ${p.name} ist ${zahl(p.durchmesser / ref.durchmesser, 1)}-mal größer als ${ref.name}. `;
    else text = `Maßstabsgetreu: ${p.name} ist ${zahl(ref.durchmesser / p.durchmesser, 1)}-mal kleiner als ${ref.name}. `;
    if (p !== ref) text += 'Im 3D-Bild gilt der Maßstab in der Startansicht.';
    $('vergleich-text').textContent = text;
  }

  function schreibeDaten() {
    const p = PLANETEN[index];
    $('daten').innerHTML =
      `<strong>${p.name}</strong> · Ø ${zahl(p.durchmesser, 0)} km${p.messen === 'laengste' ? ' (längste Achse)' : ''} · ` +
      `${zahl(p.durchmesser / erde.durchmesser, 2)} × Erde · ${zahl(p.durchmesser / ref.durchmesser, 3)} × ${ref.name}`;
  }

  function setzeModus(m) {
    modus = m;
    $('btn-normiert').setAttribute('aria-pressed', m === 'normiert');
    $('btn-vergleich').setAttribute('aria-pressed', m === 'vergleich');
    anwenden(false);
  }
  $('btn-normiert').addEventListener('click', () => setzeModus('normiert'));
  $('btn-vergleich').addEventListener('click', () => setzeModus('vergleich'));
  $('btn-reset').addEventListener('click', () => anwenden(true));
  // nur bei echter Breitenänderung neu berechnen (nicht, wenn am Handy die Adresszeile ein- und ausfährt)
  window.addEventListener('resize', () => {
    const w = mv.getBoundingClientRect().width;
    if (modus === 'vergleich' && Math.abs(w - breite) > 2) anwenden(false);
    breite = w;
    if (!leser.hidden) zeichneSeiten();
  });
  window.addEventListener('hashchange', start);

  // ---------- Leser für Infokarten und Infotexte (pdf.js, liegt im Ordner js) ----------
  // Android-Browser zeigen PDFs nicht selbst an, sondern laden sie herunter. Deshalb zeichnet pdf.js die Seiten
  // direkt in diese Seite. „Zurück“ (Knopf oder Zurück-Taste des Handys) führt wieder zum Modell.
  const leser = $('leser'), seitenBox = $('leser-seiten');
  const dokumente = new Map();
  let pdfjs = null, aktuellesDok = null, zoomStufe = 0, zeichenNr = 0, offenAus = null;

  async function ladePdfjs() {
    if (!pdfjs) {
      pdfjs = await import(JS_ORDNER + 'pdf.js');
      pdfjs.GlobalWorkerOptions.workerSrc = JS_ORDNER + 'pdf.worker.js';
    }
    return pdfjs;
  }

  const leserMeldung = (html) => { seitenBox.innerHTML = `<p class="leser-meldung">${html}</p>`; };

  async function oeffneLeser(url, titel) {
    offenAus = document.activeElement;
    $('leser-titel').textContent = titel;
    $('leser-datei').href = url;
    zoomStufe = 0; aktualisiereZoomKnoepfe();
    leserMeldung('Wird geladen …');
    leser.hidden = false;
    document.body.classList.add('leser-offen');
    history.pushState({ leser: true }, '');
    $('leser-zu').focus();
    const nr = ++zeichenNr;
    try {
      const lib = await ladePdfjs();
      let dok = dokumente.get(url);
      if (!dok) {
        dok = await lib.getDocument({
          url, isEvalSupported: false, disableRange: true, disableStream: true, withCredentials: true,
        }).promise;
        dokumente.set(url, dok);
      }
      if (nr !== zeichenNr || leser.hidden) return;
      aktuellesDok = dok;
      seitenBox.scrollTop = 0;
      zeichneSeiten();
    } catch (e) {
      if (nr !== zeichenNr) return;
      const r = await pruefe(url.split('?')[0]);
      leserMeldung(r.login
        ? 'Kein Zugriff: Moodle verlangt eine neue Anmeldung. Bitte zurückgehen und die Seite neu laden.'
        : 'Die Datei konnte nicht angezeigt werden. Unten lässt sie sich als PDF-Datei öffnen.');
    }
  }

  function schliesseLeser() {
    zeichenNr++;
    leser.hidden = true;
    document.body.classList.remove('leser-offen');
    seitenBox.querySelectorAll('canvas').forEach(c => { c.width = 0; c.height = 0; });   // Speicher freigeben (wichtig auf iPhones)
    seitenBox.innerHTML = '';
    aktuellesDok = null;
    if (offenAus && offenAus.focus) offenAus.focus();
  }

  // Zeichnet alle Seiten in der gewählten Größe. Schärfe passt sich dem Bildschirm an,
  // ist aber je Seite begrenzt, damit ältere Handys nicht abstürzen.
  async function zeichneSeiten() {
    const dok = aktuellesDok;
    if (!dok) return;
    const nr = ++zeichenNr;
    const verfuegbar = Math.min(seitenBox.clientWidth - 16, 760);
    const breiteCss = Math.round(verfuegbar * ZOOMSTUFEN[zoomStufe]);
    const dpr = window.devicePixelRatio || 1;
    seitenBox.querySelectorAll('canvas').forEach(c => { c.width = 0; c.height = 0; });
    seitenBox.innerHTML = '';
    const flaechen = [];
    for (let s = 1; s <= dok.numPages; s++) {
      const c = document.createElement('canvas');
      c.className = 'platzhalter';
      c.setAttribute('role', 'img');
      c.setAttribute('aria-label', `Seite ${s} von ${dok.numPages}`);
      c.style.width = `${breiteCss}px`;
      c.style.height = `${Math.round(breiteCss * 1.414)}px`;
      seitenBox.appendChild(c);
      flaechen.push(c);
    }
    for (let s = 1; s <= dok.numPages; s++) {
      if (nr !== zeichenNr) return;
      const seite = await dok.getPage(s);
      const basis = seite.getViewport({ scale: 1 });
      const massstab = breiteCss / basis.width;
      const hoeheCss = basis.height * massstab;
      const schaerfe = Math.min(dpr * 1.25, Math.sqrt(3.5e6 / (breiteCss * hoeheCss)));
      const vp = seite.getViewport({ scale: massstab * schaerfe });
      const c = flaechen[s - 1];
      c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
      c.style.height = `${Math.round(hoeheCss)}px`;
      c.className = '';
      await seite.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
    }
  }

  function aktualisiereZoomKnoepfe() {
    $('leser-kleiner').disabled = zoomStufe === 0;
    $('leser-groesser').disabled = zoomStufe === ZOOMSTUFEN.length - 1;
  }
  function zoome(schritt) {
    const neu = Math.min(ZOOMSTUFEN.length - 1, Math.max(0, zoomStufe + schritt));
    if (neu === zoomStufe) return;
    // Leseposition (relativ) beibehalten
    const anteil = seitenBox.scrollHeight ? seitenBox.scrollTop / seitenBox.scrollHeight : 0;
    zoomStufe = neu; aktualisiereZoomKnoepfe();
    zeichneSeiten();
    requestAnimationFrame(() => { seitenBox.scrollTop = anteil * seitenBox.scrollHeight; });
  }
  $('leser-kleiner').addEventListener('click', () => zoome(-1));
  $('leser-groesser').addEventListener('click', () => zoome(1));
  $('leser-zu').addEventListener('click', () => {
    if (history.state && history.state.leser) history.back(); else schliesseLeser();
  });
  window.addEventListener('popstate', () => { if (!leser.hidden) schliesseLeser(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !leser.hidden) $('leser-zu').click(); });

  // ---------- Start ----------
  start();
  breite = mv.getBoundingClientRect().width;

  if (location.protocol === 'file:') {
    zeigeFehler('<strong>Per Doppelklick geöffnet:</strong> So lädt der Browser keine Modelle. ' +
      'Bitte die Seite über Moodle (oder einen Webserver) öffnen – siehe LIESMICH.');
  } else {
    Promise.race([customElements.whenDefined('model-viewer'), new Promise(ok => setTimeout(() => ok('zeit'), 8000))])
      .then(r => {
        if (r === 'zeit') zeigeFehler('<strong>Die 3D-Anzeige konnte nicht geladen werden.</strong> ' +
          'Fehlt die Datei <code>js/model-viewer.min.js</code> im Paket? Sonst: Internetverbindung prüfen.');
      });
  }
})();
