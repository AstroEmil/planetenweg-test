// Erzeugt die QR-Karten. Adresse je Station:  <Startseite>?station=<id>
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const fehler = $('fehler'), ziel = $('karten'), feld = $('basis');
  let nurKurz = true;

  // Startseite = index.html im selben Ordner wie diese Seite (in Moodle: .../pluginfile.php/<nr>/mod_resource/content/<nr>/index.html)
  const start = new URL('index.html', location.href);
  start.search = ''; start.hash = '';
  feld.value = start.href;

  function zeige(html) { fehler.innerHTML = html; fehler.hidden = !html; }

  function zeichne() {
    ziel.innerHTML = '';
    if (typeof qrcode !== 'function') { zeige('<strong>QR-Erzeugung nicht geladen.</strong> Fehlt <code>js/qrcode.js</code>?'); return; }
    let basis;
    try { basis = new URL(feld.value.trim()); } catch (e) { zeige('<strong>Die Adresse ist ungültig.</strong>'); return; }
    basis.search = ''; basis.hash = '';
    const warnungen = [];
    if (basis.protocol === 'file:') warnungen.push('<strong>Seite vom eigenen PC geöffnet:</strong> Die Codes enthielten eine Adresse, die kein Handy erreicht. Bitte diese Seite über Moodle öffnen.');
    else if (/^(localhost|127\.|192\.168\.|10\.)/.test(basis.hostname)) warnungen.push('<strong>Hinweis:</strong> Die Adresse zeigt auf einen Rechner im lokalen Netz. Für den Unterricht die Moodle-Adresse verwenden.');
    else if (basis.protocol !== 'https:') warnungen.push('<strong>Hinweis:</strong> Die Adresse beginnt nicht mit https://. Manche Handys warnen dann oder blockieren die 3D-Anzeige.');
    zeige(warnungen.join('<br>'));

    PLANETEN.filter(p => !nurKurz || p.nr).forEach(p => {
      const adresse = `${basis.href}?station=${encodeURIComponent(p.id)}`;
      const qr = qrcode(0, 'Q');                 // Fehlerkorrektur Q: lesbar trotz Kratzern und Laminierfolie
      qr.addData(adresse);
      qr.make();
      const karte = document.createElement('div');
      karte.className = 'karte';
      karte.innerHTML = `<div class="klein">Planetenweg · ${p.nr ? 'Station ' + p.nr : p.art}</div>
        <div class="name"></div>
        ${qr.createSvgTag(4, 0)}
        <div class="adresse"><a target="_blank" rel="noopener"></a></div>`;
      karte.querySelector('.name').textContent = p.name;
      const a = karte.querySelector('.adresse a');
      a.href = adresse; a.textContent = adresse;
      ziel.appendChild(karte);
    });
  }

  function setzeUmfang(kurz) {
    nurKurz = kurz;
    $('btn-kurz').setAttribute('aria-pressed', kurz);
    $('btn-alle').setAttribute('aria-pressed', !kurz);
    zeichne();
  }
  $('btn-kurz').addEventListener('click', () => setzeUmfang(true));
  $('btn-alle').addEventListener('click', () => setzeUmfang(false));
  $('btn-drucken').addEventListener('click', () => window.print());
  feld.addEventListener('change', zeichne);
  zeichne();
})();
