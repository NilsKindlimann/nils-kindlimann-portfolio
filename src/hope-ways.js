// Hopes Plätze und Wege in der Geschichte «Nach neun» als reine Rechnung (ohne Szene, darum testbar).
// Boden, Schwelle und Balkon haben verschiedene Höhen; der Türflügel ist ein Strich mit Dicke, der ihr ausweicht.
// Masse in Metern, Welt wie models/room-size.js. Hope ist an der Tür in jedem Layout gleich gross (k = 1).
import { ROOM } from './models/room-size.js';
import { buildMoves, clamp, place } from './hope-moves.js';

const { W, FLOOR, DOOR } = ROOM;
const SILL = { in: -W, out: -W - 0.26, y: FLOOR + 0.025 }; // steinerne Schwelle
const SLAB = FLOOR + 0.01; // Balkonplatte davor
/** Höhe des Bodens an einer Stelle */
export const ground = (x) => (x > SILL.in ? FLOOR : x >= SILL.out ? SILL.y : SLAB);

// Beweglicher Flügel: Angel, Länge und halbe Dicke. Winkel 0 = zu, positiv = in den Raum
export const LEAF = { x: -W - 0.13, z: DOOR.z + DOOR.w / 2, len: DOOR.w / 2, half: 0.03, rest: 10, give: 18, stop: 80 };
const RAD = Math.PI / 180;
// Platz, den Hope zur Seite braucht: Körper 4 cm und das Fell, das sich am Holz flach drückt
const SIDE = 0.058;

/** Haltungen, in denen sie an einem Ort bleibt (Animation der Blender-Katze) */
export const PLACES = {
  mat: { rest: 'sit' }, // Ort kommt vom Tisch (Layout)
  out: { p: [-5.36, SLAB, 0.45], yaw: Math.PI, hidden: true }, // hinter dem festen Flügel, dort beginnt die Leiter
  gap: { p: [-4.47, FLOOR, 0.98], yaw: 1.75, rest: 'sit' }, // innen neben dem Spalt, Blick in den Raum
  door: { p: [-4.56, FLOOR, 1.2], yaw: -Math.PI / 2, rest: 'sit' }, // vor dem lackierten Holz, genau vor der Fuge
  // quer über der Schwelle: Kopf und Vorderpfoten draussen auf dem Stein, Hinterpfoten auf dem Holz. Leicht zum festen Flügel
  // gedreht: so liegt der bewegliche an ihrer Hüfte, und Kopf und Schulter bleiben von innen und vom Stuhl aus sichtbar
  sill: { p: [-4.8, FLOOR, 1.5], yaw: -2.15, rest: 'lie' },
};
// Durch den Spalt geht es schräg: der offene Schlitz liegt zwischen der Kante des festen Flügels und der des beweglichen
const SLOT = { in: [-4.6, 0.93], mid: [-4.79, 1.225], out: [-5.03, 1.6] };

/** So tief (m) gerät sie beim Sprung in den Tisch. edge = linke Tischkante, die Platte liegt auf Höhe 0 */
export function inDesk(plan, edge) {
  const deep = ([x, y], r) => Math.max(0, Math.min(x + r - edge, r - y));
  let worst = 0;
  for (let t = 0; t <= plan.T; t += 1 / 60) {
    const s = plan.sample(t);
    for (const f of s.feet) worst = Math.max(worst, deep([f.p[0], f.p[1] + 0.004], 0));
    for (let i = -4; i <= 4; i++) worst = Math.max(worst, deep(place(s.m, s.yaw, s.k, [0, Math.sin(s.pitch) * i * 0.03, Math.cos(s.pitch) * i * 0.03]), 0.045 * s.k));
  }
  return worst;
}
/** Flachster Sprung über die Tischkante, bei dem sie den Tisch nicht streift. tos: mögliche Landeplätze, der erste ist der liebste */
function overEdge(from, tos, edge) {
  let best = null;
  for (const apex of [0.02, 0.05, 0.08, 0.11, 0.14, 0.18]) for (const to of tos) {
    const hop = { type: 'hop', to, apex };
    const deep = inDesk(buildMoves({ ...from, yaw: Math.atan2(to.p[0] - from.p[0], to.p[2] - from.p[2]) }, [hop]), edge);
    if (!best || deep < best.deep - 1e-4) best = { hop, deep };
    if (deep < 0.004) return hop;
  }
  return best.hop;
}

/**
 * Weg zu einem Platz als Schritte für buildMoves. from [x, z], wide: Tür ganz offen,
 * mat { p, k, yaw, edge }: Matte und linke Tischkante (nur für «desk»), speed in m/s.
 * Namen: out · in · sill · door · gap · desk · leap (vom Tisch aus dem Bild)
 */
export function route(name, { from, wide = false, mat, speed } = {}) {
  const walk = (pts, to, v) => ({ type: 'walk', via: pts, to: { p: to, k: 1 }, speed: speed ?? v, ground });
  const spot = (id) => PLACES[id];
  switch (name) {
    case 'out': return [walk(wide ? [[-4.78, 1.6], [-5.3, 1.62], [-5.38, 1.0]] : [SLOT.in, SLOT.mid, SLOT.out, [-5.36, 1.72], [-5.4, 1.2]], spot('out').p, 0.42)];
    case 'in': return [walk(wide ? [[-5.38, 1.0], [-5.3, 1.55], [-4.78, 1.5]] : [[-5.4, 1.2], [-5.36, 1.72], SLOT.out, SLOT.mid, SLOT.in], spot('gap').p, 0.42), { type: 'turn', yaw: spot('gap').yaw }];
    case 'gap': case 'door': return [walk([], spot(name).p, 0.3), { type: 'turn', yaw: spot(name).yaw }];
    case 'sill': return [{ ...walk([[-4.33, 1.3], [-4.5, 1.695]], spot(name).p, 0.36), stay: true }, { type: 'lie', wait: 0.7 }]; // kommt gerade in seine Richtung an, steht, legt sich hin
    case 'desk': {
      const x = mat.edge - 0.35;
      const run = { p: [x, FLOOR, mat.p[2] + 0.05], k: 1 };
      const far = from[0] < -4.7; // kommt von draussen: gleich weiter, ohne sich zu setzen
      const pts = far ? (wide ? [[-5.38, 1.0], [-5.3, 1.55], [-4.78, 1.5], [-4.1, 1.1]] : [[-5.4, 1.2], [-5.36, 1.72], SLOT.out, SLOT.mid, SLOT.in, [-4.1, 0.9]]) : [];
      return [walk([...pts, [x - 0.7, 0.62]], run.p, 0.6), overEdge(run, [{ p: mat.p, k: mat.k }], mat.edge), { type: 'turn', yaw: mat.yaw }];
    }
    case 'leap': return [overEdge(mat, [0.3, 0.38, 0.46].map((d) => ({ p: [mat.edge - d, FLOOR, mat.p[2] + 0.1], k: 1 })), mat.edge)];
    default: throw new Error(`Weg «${name}» gibt es nicht`);
  }
}

/**
 * So weit (Grad) muss der Flügel offen stehen, damit Hope in dieser Haltung neben ihm Platz hat. 0 = berührt ihn nicht.
 * pose: Sample aus hope-moves.js oder { m, yaw, k } · tail: false = der Schwanz liegt auf der anderen Seite
 */
export function leanFor({ m, yaw, k }, side = SIDE, tail = true) {
  let need = 0;
  for (let i = tail ? -4 : 0; i <= 10; i++) {
    const [x, , z] = place(m, yaw, k, [0, 0, -0.17 + i * 0.037]); // vom Schwanz (i < 0) über die Hüfte bis zur Nase
    const dx = x - LEAF.x;
    const dz = LEAF.z - z;
    const r = Math.hypot(dx, dz);
    const room = (side * k + LEAF.half) * (i > 7 ? 0.75 : i < 0 ? 0.6 : 1); // Kopf und Schwanz sind schmaler
    if (r > LEAF.len + 0.03 || r < 0.05 || dx < -0.16) continue;
    need = Math.max(need, Math.atan2(dx, dz) / RAD + Math.asin(clamp(room / r)) / RAD);
  }
  return clamp(need, 0, LEAF.stop);
}
/** Liegt der Weg frei? Abstand der Körpermitte zur Kante des festen Flügels */
export function clearOfFixed({ m, yaw, k }) {
  let d = Infinity;
  for (let i = 0; i <= 10; i++) {
    const [x, , z] = place(m, yaw, k, [0, 0, -0.17 + i * 0.037]);
    const cx = clamp(x, LEAF.x - 0.0225, LEAF.x + 0.0225);
    const cz = Math.min(z, DOOR.z + 0.002);
    d = Math.min(d, Math.hypot(x - cx, z - cz));
  }
  return d;
}
