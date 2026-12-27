// Papier-Rechnung fürs Skizzenbuch: eine Seite rollt sich über eine wandernde Falte um (ohne three.js, darum testbar).
// q = Fortschritt einer Drehung: 0 = liegt auf der Startseite, 1 = liegt auf der anderen Seite.
// Bis Q_BASE wandert die Falte von der Aussenkante zum Rücken, danach klappt die Seite am Rücken fertig um.
const Q_BASE = 0.7;
const N = 96; // Stützstellen entlang der Seite
const TILT = 0.36; // Falte steht schräg, wenn man oben oder unten zieht (rad)

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const smooth = (x, a = 0, b = 1) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// Falte für den Fortschritt q. R = Seitenbreite, H = Seitenhöhe, zg = Griffhöhe (−H/2 … H/2),
// lag = Nachhängen der freien Kante (Luft), extra = grösserer Radius, wenn darunter noch ein Blatt unterwegs ist
export function makeFold(R, H) {
  const max = R + H / 2;
  const du = max / N;
  const X = new Float32Array(N + 1);
  const Y = new Float32Array(N + 1);
  let ca = 1;
  let sa = 0;
  return {
    set(q, zg = 0, lag = 0, extra = 0) {
      const g = clamp(zg / (H / 2), -1, 1);
      const c = R * Math.max(0, 1 - q / Q_BASE);
      const base = Math.PI * clamp((q - Q_BASE) / (1 - Q_BASE), 0, 1); // Winkel am Rücken
      const r = 0.011 + 0.018 * smooth(q, 0, 0.45) + extra * smooth(q, 0, 0.3);
      const w = Math.PI * r * 1.25; // so breit ist die Biegung
      const arc = Math.sin(Math.PI * q);
      const end = Math.PI - (0.16 + clamp(lag, 0, 1) * 0.7) * arc; // Winkel der freien Kante
      // schräg nur, solange die Falte weit genug vom Rücken weg ist (sonst risse die Seite aus der Bindung)
      const tilt = Math.min(TILT * Math.abs(g) * smooth(q, 0, 0.1) * (1 - smooth(q, 0.12, 0.62)), Math.asin(Math.min(1, (c * 1.6) / H)));
      ca = Math.cos(tilt);
      sa = Math.sin(tilt) * Math.sign(g);
      const start = c > 0 ? c + R * ca + zg * sa - R : 0; // Abstand der Falte in Faltrichtung
      X[0] = Y[0] = 0;
      for (let i = 1; i <= N; i++) {
        const a = base + Math.max(0, end - base) * smooth((i - 0.5) * du - start, 0, w);
        X[i] = X[i - 1] + Math.cos(a) * du;
        Y[i] = Y[i - 1] + Math.sin(a) * du;
      }
    },
    // Punkt der flachen Seite (s = Abstand vom Rücken, z) → gefaltete Lage, x zeigt zur Startseite
    at(s, z, out) {
      const d = s * ca + z * sa;
      let x = d;
      let y = 0;
      if (d > 0) {
        const f = Math.min(d / du, N - 0.001);
        const i = f | 0;
        x = X[i] + (X[i + 1] - X[i]) * (f - i);
        y = Y[i] + (Y[i + 1] - Y[i]) * (f - i);
      }
      out.x = s + ca * (x - d);
      out.y = y;
      out.z = z + sa * (x - d);
      return out;
    },
  };
}

// Weg der Aussenkante zum Fortschritt q: 0 = Startseite, 0.5 = über dem Bund, 1 = andere Seite. pace = Weg pro q
const mid = { x: 0, y: 0, z: 0 };
export function travel(fold, R, q) {
  const x = (k) => { fold.set(clamp(k, 0, 1)); return (1 - fold.at(R, 0, mid).x / R) / 2; };
  return { way: x(q), pace: (x(q + 0.02) - x(q - 0.02)) / (Math.min(1, q + 0.02) - Math.max(0, q - 0.02)) };
}

// Kritisch gedämpfte Feder, exakt gerechnet (unabhängig von der Bildrate)
export function spring(o, goal, w, dt) {
  const d = o.q - goal;
  const k = o.v + w * d;
  const e = Math.exp(-w * dt);
  o.q = goal + (d + k * dt) * e;
  o.v = (o.v - w * k * dt) * e;
}

// Loslassen: Schwung in Fahrtrichtung (Seitenbreiten pro Sekunde) entscheidet, sonst die Strecke
export const FLICK = 1.3;
export const settles = (way, v) => (v > FLICK ? true : v < -FLICK ? false : way > 0.45);

// Widerstand am Anfang und Ende: folgt erst, wird dann immer zäher (höchstens lim)
export const rubber = (d, lim) => Math.sign(d) * lim * (1 - 1 / ((Math.abs(d) * 0.55) / lim + 1));
