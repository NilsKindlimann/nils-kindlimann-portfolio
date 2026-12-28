// «Easy Ease», reine Rechnung ohne Zeichnen: Bézier-Kurven wie in CSS und After Effects, Bewertung, Runden.
// Kurve = [x1, y1, x2, y2], Zeit und Weg je 0..1.
import { tr } from '../i18n.js';

export function ease(c, t) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const [x1, y1, x2, y2] = c;
  const at = (a, b, u) => 3 * a * u * (1 - u) ** 2 + 3 * b * u * u * (1 - u) + u ** 3;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 22; i++) { // x(u) steigt immer, also reicht Halbieren
    const m = (lo + hi) / 2;
    if (at(x1, x2, m) < t) lo = m; else hi = m;
  }
  return at(y1, y2, (lo + hi) / 2);
}

// 0..100: mittlere Abweichung des Wegs über die ganze Zeit. Verglichen wird die Bewegung, nicht die Lage der Griffe.
export function rate(a, b) {
  let sum = 0;
  const n = 60;
  for (let i = 1; i < n; i++) sum += (ease(a, i / n) - ease(b, i / n)) ** 2;
  return Math.round(100 * Math.exp(-((Math.sqrt(sum / (n - 1)) / 0.14) ** 1.3)));
}

export const Y_MIN = -0.5;
export const Y_MAX = 1.5;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const limit = (c) => [clamp(c[0], 0, 1), clamp(c[1], Y_MIN, Y_MAX), clamp(c[2], 0, 1), clamp(c[3], Y_MIN, Y_MAX)];

// Fünf Runden, von einfach bis Überschwinger. Pro Runde eine aus der Gruppe, leicht verändert.
const POOL = [
  [['Easy Ease', [0.42, 0, 0.58, 1]], [tr('games.soft'), [0.3, 0.05, 0.6, 0.95]]],
  [['Ease Out', [0.12, 0.7, 0.4, 1]], ['Ease In', [0.6, 0, 0.88, 0.3]]],
  [['Expo Out', [0.16, 1, 0.3, 1]], ['Expo In-Out', [0.85, 0.02, 0.15, 0.98]]],
  [[tr('games.overshoot'), [0.34, 1.42, 0.64, 1]], [tr('games.windup'), [0.36, 0, 0.66, -0.42]]],
  [[tr('games.swing'), [0.66, -0.42, 0.34, 1.42]], [tr('games.sling'), [0.7, -0.4, 0.2, 1.1]]],
];
export const ROUNDS = POOL.length;
export function makeRounds(rand = Math.random) {
  const j = () => (rand() - 0.5) * 0.1;
  return POOL.map((g) => {
    const [name, c] = g[Math.floor(rand() * g.length)];
    return { name, curve: limit(c.map((v) => Math.round((v + j()) * 100) / 100)) };
  });
}
