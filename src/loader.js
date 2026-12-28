// Ladeanzeige: echter Fortschritt aus den geladenen Bytes der 3D-Dateien.
// Bleibt das Laden stehen oder bricht das Skript ab, erscheint ein Hinweis mit «Neu laden»
// und einem Weg zu den Inhalten ohne 3D (?liste), statt eines Ladebilds, das nie fertig wird.
// Der Fortschritt füllt das Logo (--p in index.html); den Übergang in die Szene macht src/intro.js.
import { first } from './lang-choice.js';

const box = document.querySelector('#loader');
const bar = document.querySelector('#loader-progress');
const msg = document.querySelector('#loader-msg');
const parts = new Map();
const SLOW_MS = 25000; // so lange ohne Fortschritt gilt als «hängt»
let finished = false;
let watchdog = 0;
let asking = false; // die Karte am Anfang ist offen (src/welcome.js)

if (box) box.dataset.alive = '1'; // das Skript läuft: der Notfall-Timer in index.html greift nicht mehr

function paint() {
  let got = 0;
  let total = 0;
  for (const p of parts.values()) { got += Math.min(p.got, p.total); total += p.total; }
  // Die letzten 10 % gehören dem Aufbau der Szene nach dem Download
  const pct = Math.round((total ? got / total : 0) * 90);
  show(pct);
}

function show(pct) {
  box?.style.setProperty('--p', pct / 100);
  if (bar) bar.textContent = `${pct} %`;
  bar?.parentElement.setAttribute('aria-valuenow', pct);
}

function say(text) {
  if (!msg || finished) return;
  msg.hidden = false;
  msg.innerHTML = `${text} <a href="">${first('reload')}</a> · <a href="?liste">${first('list')}</a>`;
}

// Karte offen: ist alles da, wartet die Seite nur noch auf den Besucher und hängt nicht
export function waiting(on) { asking = on; arm(); }
/** Beschriftung in der Sprache der Karte */
export function relabel() { bar?.parentElement.setAttribute('aria-label', first('loading')); }

function arm() {
  clearTimeout(watchdog);
  const idle = asking && parts.size && [...parts.values()].every((p) => p.got >= p.total);
  if (!finished && !idle) watchdog = setTimeout(() => say(first('slow')), SLOW_MS);
}

// Datei anmelden: gibt den onProgress-Callback für den Loader zurück. expected = Grösse in Bytes (Schätzwert,
// wird durch die echte Grösse ersetzt, sobald der Server sie nennt).
export function track(name, expected) {
  const p = { got: 0, total: expected };
  parts.set(name, p);
  arm();
  return (e) => {
    if (e.lengthComputable && e.total) p.total = e.total;
    p.got = e.loaded;
    if (msg && !msg.hidden && !finished) msg.hidden = true; // es geht doch weiter
    paint();
    arm();
  };
}

// Datei fertig (oder gescheitert, dann springt das gecodete Modell ein): zählt als erledigt
export function settle(name) {
  const p = parts.get(name);
  if (p) p.got = p.total;
  paint();
  arm();
}

// Szene steht: Logo ganz füllen, Texte ausblenden. Erfüllt, sobald nur noch das ruhige Logo zu sehen ist.
export function loaderFull() {
  finished = true;
  clearTimeout(watchdog);
  if (msg) msg.hidden = true;
  show(100);
  box?.classList.add('full');
  return new Promise((r) => { setTimeout(r, 600); }); // so lange dauern die Übergänge in index.html
}

export function loaderDone() {
  finished = true;
  clearTimeout(watchdog);
  box?.classList.add('done');
}

// Ladeanzeige ohne Animation entfernen (Ansicht ohne 3D)
export function loaderOff() {
  finished = true;
  clearTimeout(watchdog);
  box?.remove();
}

// Bricht das Skript beim Start ab, bliebe der Balken sonst für immer stehen
function crashed() {
  if (finished || !box?.isConnected) return;
  clearTimeout(watchdog);
  say(first('broken'));
}
addEventListener('error', crashed);
addEventListener('unhandledrejection', crashed);
arm();
