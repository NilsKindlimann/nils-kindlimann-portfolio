// Notizwand: Masse, Ordnung und gespeicherte Lage der Zettel. Ohne three.js, damit sich alles testen lässt.
//
// Koordinaten: Meter auf dem Brett, x = 0 in der Mitte, y = 0 an der Unterkante, r = Drehung (rad).
// Gespeichert wird pro Besucher im localStorage: { v: 1, p: { [schlüssel]: [x, y, r, ebene] } }.
// Schlüssel: 'n<id>' für Zettel vom Server, 'l<zeit>' für eigene (die bekommen ihre id erst später).
export const COLS = 6;
export const ROWS = 4;
export const SLOTS = COLS * ROWS;
export const WN = 0.085; // Zettel an der Wand etwas grösser als echt, damit man sie aus der Übersicht erkennt
const GAP = 0.102;
const MARGIN = 0.035;
export const FRAME = 0.019; // Breite der Holzleiste
export const BW = COLS * GAP + MARGIN * 2;
export const BH = ROWS * GAP + MARGIN * 2;

const KEY = 'nk-notewall-v1';
const KEEP = 120; // so viele Lagen merken (auch von Zetteln, die gerade nicht hängen)
const R_MAX = 0.14; // stärker schief hängt kein Zettel

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const keysOf = (n) => [n.at != null && `l${n.at}`, n.id != null && `n${n.id}`].filter(Boolean);

// Fester Zufall aus dem Schlüssel: jeder Zettel behält Winkel, Farbton und Befestigung, egal an welchem Platz
export function seeded(key) {
  let h = 2166136261;
  for (const c of String(key)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Ganzer Zettel bleibt innerhalb des Rahmens
export function clampPose({ x, y, r }) {
  r = clamp(r, -R_MAX, R_MAX);
  const h = (WN / 2) * (Math.cos(r) + Math.abs(Math.sin(r))) + 0.002;
  return { x: clamp(x, -BW / 2 + FRAME + h, BW / 2 - FRAME - h), y: clamp(y, FRAME + h, BH - FRAME - h), r };
}

// Ordentlicher Platz i im Raster, mit einem Hauch Unordnung pro Zettel
export function slotPose(i, key) {
  const rnd = seeded(key);
  const j = () => rnd() - 0.5;
  return clampPose({
    x: -BW / 2 + MARGIN + GAP * ((i % COLS) + 0.5) + j() * 0.009,
    y: BH - MARGIN - GAP * (Math.floor(i / COLS) + 0.5) + j() * 0.009,
    r: j() * 0.15,
  });
}

/**
 * Lage für jede Notiz der Liste (neueste zuerst). saved = gespeicherte Lagen.
 * Hat jemand umgehängt, bleibt alles hängen, wo es war; neue Zettel nehmen den freiesten Platz und liegen obenauf.
 * @returns {{ poses: {x,y,r}[], order: number[], custom: boolean }} order: von hinten nach vorne
 */
export function arrange(notes, saved = {}) {
  const got = notes.map((n) => keysOf(n).map((k) => saved[k]).find(Boolean) ?? null);
  const custom = got.some(Boolean);
  const poses = got.map((p) => p && clampPose({ x: p[0], y: p[1], r: p[2] }));
  for (let i = notes.length - 1; i >= 0; i--) {
    if (poses[i]) continue;
    const key = keysOf(notes[i])[0] ?? i;
    if (!custom) { poses[i] = slotPose(i, key); continue; }
    let best = null;
    for (let s = 0; s < SLOTS; s++) {
      const p = slotPose(s, key);
      const cover = poses.reduce((a, q) => a + (q ? Math.max(0, WN - Math.abs(q.x - p.x)) * Math.max(0, WN - Math.abs(q.y - p.y)) : 0), 0);
      if (!best || cover < best.cover - 1e-9) best = { p, cover };
    }
    poses[i] = best.p;
  }
  const level = (i) => got[i]?.[3] ?? 1e6 - i;
  const order = notes.map((_, i) => i).sort((a, b) => level(a) - level(b) || b - a);
  return { poses, order, custom };
}

export function loadPoses() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || '{}');
    const ok = (p) => Array.isArray(p) && p.length === 4 && p.every(Number.isFinite);
    return Object.fromEntries(Object.entries(d?.p ?? {}).filter(([, p]) => ok(p)));
  } catch { return {}; }
}

// Lagen der hängenden Zettel dazuschreiben. Zettel, die gerade fehlen (Server weg), behalten ihren Eintrag.
export function savePoses(notes, poses, order) {
  const all = loadPoses();
  notes.forEach((n, i) => {
    const v = [...[poses[i].x, poses[i].y, poses[i].r].map((a) => Math.round(a * 1e4) / 1e4), order.indexOf(i)];
    for (const k of keysOf(n)) { delete all[k]; all[k] = v; } // löschen: zuletzt benutzte ans Ende
  });
  try { localStorage.setItem(KEY, JSON.stringify({ v: 1, p: Object.fromEntries(Object.entries(all).slice(-KEEP)) })); } catch { /* privat: nur bis zum Neuladen */ }
  return all;
}

export function clearPoses() {
  try { localStorage.removeItem(KEY); } catch { /* privat */ }
}
