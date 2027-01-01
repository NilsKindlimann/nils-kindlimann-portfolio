// Kamera der Zwischenszenen: eine einzige Fahrt ohne Schnitt. Es gibt immer genau eine Quelle (die Übersicht des
// Besuchers, eine Einstellung der Szene, wieder die Übersicht). Beim Wechsel wird der Abstand zur neuen Quelle samt
// Geschwindigkeit gemerkt und weich auf null gebracht. Ort, Richtung, Tempo und Bildwinkel springen darum nie, auch
// nicht, wenn mitten in einer Fahrt übersprungen wird. Am Ende liegt die Kamera exakt auf der lebenden Übersicht.
//
// Ansicht = { pos: [x,y,z], target: [x,y,z], fov }. Gerechnet wird mit [x, y, z, gier, nick, fov] (Winkel in rad).
const TAU = Math.PI * 2;
const LIFTS = [0, 0.08, 0.16, 0.26, 0.38]; // so hoch darf die Fahrt über ein Hindernis steigen (m)

/** Winkel a um ganze Umdrehungen verschieben, bis er am nächsten bei b liegt */
export const nearTurn = (a, b) => a + Math.round((b - a) / TAU) * TAU;
export function toVec({ pos, target, fov }) {
  const d = target.map((t, i) => t - pos[i]);
  return [...pos, Math.atan2(d[0], d[2]), Math.atan2(d[1], Math.hypot(d[0], d[2])), fov];
}
export function toView([x, y, z, yaw, pitch, fov]) {
  const c = Math.cos(pitch);
  return { pos: [x, y, z], target: [x + Math.sin(yaw) * c, y + Math.sin(pitch), z + Math.cos(yaw) * c], fov };
}
// Quintische Kurven: k0 bringt einen Abstand von 1 auf 0, k1 eine Anfangsgeschwindigkeit von 1 auf 0 (Anfang und Ende ruckfrei)
export const k0 = (s) => 1 - s * s * s * (10 - 15 * s + 6 * s * s);
export const k1 = (s) => s - s * s * s * (6 - 8 * s + 3 * s * s);
const bump = (s) => 16 * s * s * (1 - s) * (1 - s);

/** Wie viele Punkte der Strecke liegen in einem Kasten? (Anfang und Ende zählen nicht: dort steht die Kamera gewollt) */
export function blocked(points, boxes, r = 0.05) {
  return points.filter((p) => boxes.some((b) => p.every((v, i) => v > b.min[i] - r && v < b.max[i] + r))).length;
}

// ---------- Fahrten zu einem Gegenstand und zurück (camera.js) ----------
// Verlauf einer Fahrt. Der Blick geht voraus, der Körper folgt. Davor holt die Kamera ein wenig aus (gegen die Fahrt), am Ende
// fährt sie ein wenig zu weit und setzt sich. Beides in Metern und klein: nah am Objekt soll das Bild nicht pumpen.
export const quint = (t) => { const x = Math.min(1, Math.max(0, t)); return x * x * x * (10 - 15 * x + 6 * x * x); };
const swell = (x) => (x <= 0 || x >= 1 ? 0 : Math.sin(Math.PI * x) ** 2);
/** t 0…1 → { body, gaze }: Anteil des Wegs für Ort und Blickpunkt. back, over: Ausholen und Überschwingen als Anteil */
export function travel(t, back = 0.012, over = 0.012) {
  return { body: quint((t - 0.06) / 0.8) - back * swell(t / 0.3) + over * swell((t - 0.68) / 0.32), gaze: quint(t / 0.74) };
}
// Umwege um Gegenstände: [zur Seite, hoch] in Metern, der kleinste zuerst
const DETOURS = [[0, 0], [0, 0.08], [0.14, 0.04], [-0.14, 0.04], [0, 0.17], [0.24, 0.08], [-0.24, 0.08], [0, 0.28], [0.2, 0.24], [-0.2, 0.24], [0, 0.42]];
/** Bogen einer Fahrt von a nach b: immer ein Hauch nach oben, und so weit daneben, dass die Kamera durch keinen Kasten fährt */
export function bow(a, b, boxes = []) {
  const d = b.map((v, i) => v - a[i]);
  const flat = Math.hypot(d[0], d[2]) || 1;
  const D = Math.hypot(...d);
  const side = [-d[2] / flat, 0, d[0] / flat];
  let best = null;
  for (const [s, h] of DETOURS) {
    const arc = [side[0] * s, h + Math.min(0.035, D * 0.03), side[2] * s];
    const way = Array.from({ length: 25 }, (_, i) => { const k = 0.06 + i * 0.0367; return a.map((v, j) => v + d[j] * k + arc[j] * 4 * k * (1 - k)); });
    const n = blocked(way, boxes, 0.045);
    if (!best || n < best.n) best = { n, arc };
    if (!n) break;
  }
  return best.arc;
}

export function createTrack() {
  let src = null; // (dt) → Ansicht
  let base = null; // letzte Quelle als Vektor
  let out = null;
  let vel = [0, 0, 0, 0, 0, 0];
  let off = vel;
  let offV = vel;
  let t = 0;
  let T = 1;
  let lift = 0;
  const pull = (s) => off.map((o, i) => o * k0(s) + offV[i] * T * k1(s));
  return {
    get on() { return !!src; },
    /** Fahrt zur Quelle beendet: die Kamera liegt genau auf ihr */
    get landed() { return t >= T; },
    /** von genau hier losfahren (v = Geschwindigkeit der Ansicht) */
    start(view, v) { out = toVec(view); vel = v ? [...v] : [0, 0, 0, 0, 0, 0]; },
    /** neue Quelle; sec = Dauer der Fahrt dorthin, v = ihre Geschwindigkeit, boxes = Möbel, über die gestiegen wird */
    go(fn, sec, { v = [0, 0, 0, 0, 0, 0], boxes = [] } = {}) {
      src = fn;
      base = toVec(fn(0));
      base[3] = nearTurn(base[3], out[3]); // immer der kurze Weg herum
      off = out.map((o, i) => o - base[i]);
      offV = vel.map((o, i) => o - v[i]);
      t = 0;
      T = Math.max(sec, 1e-3);
      const way = (h) => Array.from({ length: 17 }, (_, i) => { const s = 0.1 + i * 0.05; const p = pull(s); return [0, 1, 2].map((k) => base[k] + p[k] + (k === 1 ? h * bump(s) : 0)); });
      let best = Infinity;
      if (boxes.length) for (const h of LIFTS) { const n = blocked(way(h), boxes); if (n < best) { best = n; lift = h; } if (!n) break; } else lift = 0;
    },
    /** ohne Fahrt dorthin («Bewegung reduzieren», Layoutwechsel) */
    jump(fn) { src = fn; base = out = toVec(fn(0)); vel = [0, 0, 0, 0, 0, 0]; off = offV = vel; t = T = 1; lift = 0; },
    tick(dt) {
      const s = toVec(src(dt));
      s[3] = nearTurn(s[3], base[3]); // läuft über ±180° hinweg weiter
      base = s;
      t = Math.min(T, t + dt);
      const k = t / T;
      const p = t >= T ? null : pull(k);
      const now = s.map((v, i) => v + (p ? p[i] : 0) + (p && i === 1 ? lift * bump(k) : 0));
      if (dt > 0) vel = now.map((v, i) => (v - out[i]) / dt);
      out = now;
      return toView(out);
    },
    stop() { src = null; },
  };
}
