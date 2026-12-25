// Ladeanzeige: echter Fortschritt aus den geladenen Bytes der 3D-Dateien.
// Bleibt das Laden stehen oder bricht das Skript ab, erscheint ein Hinweis mit «Neu laden»
// und einem Weg zu den Inhalten ohne 3D (?liste), statt eines Balkens, der nie fertig wird.
const box = document.querySelector('#loader');
const bar = document.querySelector('#loader-progress');
const msg = document.querySelector('#loader-msg');
const parts = new Map();
const SLOW_MS = 25000; // so lange ohne Fortschritt gilt als «hängt»
let finished = false;
let watchdog = 0;

if (box) box.dataset.alive = '1'; // das Skript läuft: der Notfall-Timer in index.html greift nicht mehr

function paint() {
  let got = 0;
  let total = 0;
  for (const p of parts.values()) { got += Math.min(p.got, p.total); total += p.total; }
  // Die letzten 10 % gehören dem Aufbau der Szene nach dem Download
  const pct = Math.round((total ? got / total : 0) * 90);
  if (bar) bar.style.width = `${pct}%`;
  bar?.parentElement.setAttribute('aria-valuenow', pct);
}

function say(text) {
  if (!msg || finished) return;
  msg.hidden = false;
  msg.innerHTML = `${text} <a href="">Neu laden</a> · <a href="?liste">Inhalte ohne 3D</a>`;
}

function arm() {
  clearTimeout(watchdog);
  if (!finished) watchdog = setTimeout(() => say('Das Laden dauert länger als üblich.'), SLOW_MS);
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

export function loaderDone() {
  if (finished) return;
  finished = true;
  clearTimeout(watchdog);
  if (bar) bar.style.width = '100%';
  setTimeout(() => box?.classList.add('done'), 350);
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
  say('Die 3D-Szene konnte nicht geladen werden.');
}
addEventListener('error', crashed);
addEventListener('unhandledrejection', crashed);
arm();
