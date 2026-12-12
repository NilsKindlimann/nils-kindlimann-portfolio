// Handy neigen = Kamera kreist in der Übersicht (Ersatz für den Maus-Orbit, weil Touch kein Hover hat).
// Liefert x/y in -1…1 an onTilt. Die Grenzen macht der Kamera-Rig (Orbit ist begrenzt).
const RANGE_X = 18; // Grad links/rechts bis zum Rand
const RANGE_Y = 12; // Grad vor/zurück bis zum Rand
const DRIFT = 4; // Sekunden: so schnell wandert die Ruhelage zur aktuellen Haltung

const clamp = (v) => Math.max(-1, Math.min(1, v));

export function createTilt(onTilt) {
  if (typeof window.DeviceOrientationEvent === 'undefined') return;
  let base = null; // Ruhelage = wie das Handy gehalten wird
  let last = 0;
  let lastAlpha = null; // Kompassrichtung: Handy drehen (wie bei 360°-Videos)
  let turn = 0;
  const out = { x: 0, y: 0 };

  function onOrient(e) {
    if (e.beta == null || e.gamma == null) return;
    // Querformat: Achsen tauschen bzw. umdrehen
    const angle = screen.orientation?.angle ?? window.orientation ?? 0;
    let lr = e.gamma;
    let fb = e.beta;
    if (angle === 90) { lr = e.beta; fb = -e.gamma; }
    else if (angle === -90 || angle === 270) { lr = -e.beta; fb = e.gamma; }
    else if (angle === 180) { lr = -e.gamma; fb = -e.beta; }

    // Drehen um die Hochachse dazunehmen (alpha springt bei 0/360, darum Differenzen aufsummieren)
    if (e.alpha != null) {
      if (lastAlpha != null) turn -= ((e.alpha - lastAlpha + 540) % 360) - 180;
      lastAlpha = e.alpha;
      lr += turn;
    }

    const now = performance.now();
    const dt = last ? Math.min(0.2, (now - last) / 1000) : 0;
    last = now;
    if (!base) base = { lr, fb };
    // Ruhelage folgt langsam, damit die Ansicht nie am Rand hängen bleibt
    const k = 1 - Math.exp(-dt / DRIFT);
    base.lr += (lr - base.lr) * k;
    base.fb += (fb - base.fb) * k;

    const x = clamp((lr - base.lr) / RANGE_X);
    const y = clamp((fb - base.fb) / RANGE_Y);
    // Sensorrauschen glätten
    const s = 1 - Math.exp(-dt / 0.08);
    out.x += (x - out.x) * s;
    out.y += (y - out.y) * s;
    // Handy nach vorn kippen = nach oben schauen, wie bei 360°-Videos
    onTilt(out.x, -out.y);
  }

  const start = () => window.addEventListener('deviceorientation', onOrient);
  const ask = window.DeviceOrientationEvent.requestPermission;
  if (typeof ask === 'function') {
    // iOS: Erlaubnis nur aus einer Geste heraus, also beim ersten Antippen
    window.addEventListener('pointerup', () => {
      ask.call(window.DeviceOrientationEvent).then((r) => { if (r === 'granted') start(); }).catch(() => {});
    }, { once: true });
  } else {
    start();
  }
}
