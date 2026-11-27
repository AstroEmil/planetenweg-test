// ================= HIER ANPASSEN =================
// Eine Zeile pro Station, sortiert nach Abstand zur Sonne.
//   id          steht im QR-Code hinter  ?station=  (klein, ohne Umlaute und Leerzeichen)
//   nr          Stationsnummer der Kurzfassung (erscheint auf der QR-Karte); ohne nr = nur Langfassung
//   name        wird auf der Seite angezeigt
//   art         Stern, Planet, Zwergplanet oder Mond (Überschrift der Gruppe in der Übersicht)
//   durchmesser in km
//   messen      nur bei länglichen Körpern: 'laengste' -> Durchmesser = längste Achse
//   infokarten  welche Infokarten an der Station angeboten werden (Namen aus INFOKARTEN unten).
//               Fehlt die Angabe, wird infokarten/<id>.pdf verwendet.
//   infotexte   welche Infotexte an der Station angeboten werden (Namen aus INFOTEXTE unten).
//               Fehlt die Angabe, wird infotexte/<id>.pdf verwendet.
//   Die ERSTE Datei der Liste wird als großer Knopf gezeigt, alle weiteren als kleine Knöpfe
//   darunter ("Mehr zu …"). Wer z. B. in der Kurzfassung keine Mondkarten möchte, löscht sie einfach.
//
// Die Dateien heißen wie die id:
//   Modell:     modelle/<id>.glb       z. B. modelle/erde.glb
//   Infokarte:  infokarten/<name>.pdf  z. B. infokarten/io.pdf
//   Infotext:   infotexte/<name>.pdf   z. B. infotexte/jupitermonde.pdf
//
// Quellen: NASA NSSDC Planetary Fact Sheet (Planeten, Erdmond, Pluto) und Sun Fact Sheet
// (mittlerer Radius 695 700 km); NASA Science (Ceres: Radius 476 km, Makemake: Radius 715 km);
// Eris: Sicardy et al. 2011, Nature 478; Haumea: Ortiz et al. 2017, Nature 550 (2322 x 1704 x 1026 km).
const PLANETEN = [
  { id: 'sonne',    nr: '1',  name: 'Sonne',    art: 'Stern',       durchmesser: 1391400 },
  { id: 'merkur',   nr: '2',  name: 'Merkur',   art: 'Planet',      durchmesser: 4879 },
  { id: 'venus',    nr: '3',  name: 'Venus',    art: 'Planet',      durchmesser: 12104 },
  { id: 'erde',     nr: '4a', name: 'Erde',     art: 'Planet',      durchmesser: 12756 },
  { id: 'mond',     nr: '4b', name: 'Erdmond',  art: 'Mond',        durchmesser: 3475 },
  { id: 'mars',     nr: '5',  name: 'Mars',     art: 'Planet',      durchmesser: 6792 },
  { id: 'ceres',              name: 'Ceres',    art: 'Zwergplanet', durchmesser: 952,
    infotexte: ['zwergplaneten', 'asteroidenguertel'] },
  { id: 'jupiter',  nr: '6',  name: 'Jupiter',  art: 'Planet',      durchmesser: 142984,
    infokarten: ['jupiter', 'io', 'europa', 'ganymed', 'callisto'],
    infotexte: ['jupiter', 'jupitermonde'] },
  { id: 'saturn',   nr: '7',  name: 'Saturn',   art: 'Planet',      durchmesser: 120536,
    infokarten: ['saturn', 'titan', 'rhea'],
    infotexte: ['saturn', 'saturnmonde'] },
  { id: 'uranus',   nr: '8',  name: 'Uranus',   art: 'Planet',      durchmesser: 51118 },
  { id: 'neptun',   nr: '9',  name: 'Neptun',   art: 'Planet',      durchmesser: 49528,
    infotexte: ['neptun', 'neptunmonde'] },
  { id: 'pluto',              name: 'Pluto',    art: 'Zwergplanet', durchmesser: 2376,
    infotexte: ['zwergplaneten', 'kuiperguertel'] },
  { id: 'haumea',             name: 'Haumea',   art: 'Zwergplanet', durchmesser: 2322, messen: 'laengste',
    infotexte: ['zwergplaneten', 'kuiperguertel'] },
  { id: 'makemake',           name: 'Makemake', art: 'Zwergplanet', durchmesser: 1430,
    infotexte: ['zwergplaneten', 'kuiperguertel'] },
  { id: 'eris',               name: 'Eris',     art: 'Zwergplanet', durchmesser: 2326,
    infotexte: ['zwergplaneten', 'kuiperguertel'] },
];

// Beschriftung der Infokarten-Knöpfe (Dateiname ohne .pdf : angezeigter Titel)
const INFOKARTEN = {
  sonne: 'Infokarte_Sonne', merkur: 'Infokarte_Merkur', venus: 'Infokarte_Venus', erde: 'Infokarte_Erde', mond: 'Infokarte_Erdmond', mars: 'Infokarte_Mars',
  ceres: 'Infokarte_Ceres', jupiter: 'Infokarte_Jupiter', io: 'Infokarte_Io', europa: 'Infokarte_Europa', ganymed: 'Infokarte_Ganymed', callisto: 'Infokarte_Callisto',
  saturn: 'Infokarte_Saturn', titan: 'Infokarte_Titan', rhea: 'Infokarte_Rhea', uranus: 'Infokarte_Uranus', neptun: 'Infokarte_Neptun',
  pluto: 'Infokarte_Pluto', haumea: 'Infokarte_Haumea', makemake: 'Infokarte_Makemake', eris: 'Infokarte_Eris',
};

// Beschriftung der Infotext-Knöpfe (Dateiname ohne .pdf : angezeigter Titel)
const INFOTEXTE = {
  sonne: 'Infotext_Sonne', merkur: 'Infotext_Merkur', venus: 'Infotext_Venus', erde: 'Infotext_Erde', mond: 'Infotext_Erdmond', mars: 'Infotext_Mars',
  jupiter: 'Infotext_Jupiter', saturn: 'Infotext_Saturn', uranus: 'Infotext_Uranus', neptun: 'Infotext_Neptun',
  jupitermonde: 'Infotext_Jupitermonde', saturnmonde: 'Infotext_Saturnmonde', neptunmonde: 'Infotext_Neptunmonde',
  asteroidenguertel: 'Infotext_Asteroidengürtel', kuiperguertel: 'Infotext_Kuipergürtel', zwergplaneten: 'Infotext_Zwergplaneten',
};

const REFERENZ = 'jupiter';   // Bezugsgröße im Größenvergleich (größter Planet)
const START = 'erde';         // wird in der Übersicht (ohne Station) zuerst gezeigt
// ==================================================
