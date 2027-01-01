// Einrichtung des Raums: eine ruhige Zürcher Altbauwohnung. Links die Fenstertür, davor Sessel und Leselampe,
// hinten Sofa mit Couchtisch und das Sideboard mit dem Plattenspieler, rechts drei Zeichnungen mit Bilderleuchten.
// Läuft nur beim Bauen (build.mjs); auf der Website kommt alles fertig gebacken aus room-decor.glb.
import * as THREE from 'three';
import { ROOM } from '../../src/models/room-size.js';
import { createKit, box, soft, cyl, pipe, ball, lathe, tube, rod, sheet, cushion, seat, piping, moulding, strip } from './kit.mjs';
import { ATLAS, RECTS } from './prints.mjs';

const { W, FRONT, BACK, FLOOR: F, CEIL, DOOR, RUG } = ROOM;
const LEFT = [-W, 0, Math.PI / 2];
const RIGHT = [W, 0, -Math.PI / 2];
const REAR = [0, BACK, Math.PI];
const FACE = [0, FRONT, 0];

const PLASTER = '#dcc9af';
const PAINT = '#e6d9c4'; // Leisten, Türen: gebrochenes Weiss
const WALNUT = '#664934';
const DARK = '#432d20';
const BRASS = '#b08a4a';
const LINEN = '#cdc0ab';
const SEAM = '#b3a58d'; // Keder: einen Ton dunkler
const CURTAIN = '#d8ccb7';
const STONE = '#cbbb9f';
const COGNAC = '#7f5033';
const IRON = '#1c1b1a';

// fester Zufall: jeder Bau ergibt dieselbe Datei
const rng = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

export function furnish() {
  const kit = createKit(RECTS, ATLAS);
  const r = rng(37);
  const on = ([x, z, ry], y = 0) => kit.at(x, y, z, ry);
  // Weltachse → Laufrichtung auf der Wand (vom Zimmer aus gesehen nach rechts)
  const dir = (wall) => (wall === LEFT || wall === REAR ? -1 : 1);

  // ---------- Hülle: Leisten, Felder, Gesims ----------
  const FRAME = [[0, 0], [0.004, 0.018], [0.02, 0.018], [0.032, 0.007], [0.05, 0]];
  /** Wandfeld: oben hoch, unten niedrig. a, b = von/bis auf der Weltachse */
  const panel = (wall, a, b, { lower = true } = {}) => {
    on(wall);
    const at = ((a + b) / 2) * dir(wall);
    const field = (y0, y1) => kit.add('plaster-mouldings', moulding(b - a, y1 - y0, FRAME), PLASTER, [at, (y0 + y1) / 2, 0], { edge: 0 });
    field(F + 0.95, CEIL - 0.42);
    if (lower) field(F + 0.24, F + 0.8);
  };
  const SKIRT = [[0.018, 0], [0.018, 0.122], [0.01, 0.13], [0.008, 0.148], [0, 0.15]];
  const skirt = (wall, a, b) => { on(wall); kit.add('lacquer-skirting', strip(b - a, SKIRT), PAINT, [((a + b) / 2) * dir(wall), F, 0], { edge: 0 }); };
  const gap = DOOR.w / 2 + 0.11;
  skirt(LEFT, FRONT, DOOR.z - gap); skirt(LEFT, DOOR.z + gap, BACK); skirt(RIGHT, FRONT, BACK);
  skirt(REAR, -W, 1.85); skirt(REAR, 3.25, W); skirt(FACE, -W, W);
  // Gesims rundum
  const depth = BACK - FRONT;
  kit.base.makeRotationX(Math.PI / 2).setPosition(0, CEIL, (BACK + FRONT) / 2);
  kit.add('plaster-mouldings', moulding(W * 2, depth, [[0, 0.17], [0.016, 0.165], [0.018, 0.145], [0.03, 0.14], [0.05, 0.09], [0.09, 0.045], [0.12, 0.034], [0.124, 0.016], [0.15, 0]], 0.7), PLASTER, [0, 0, 0], { edge: 0 });
  // Rosette über dem Tisch
  kit.at(0, CEIL, 1.5);
  kit.add('plaster-mouldings', lathe([[0, -0.03], [0.05, -0.028], [0.07, -0.012], [0.16, -0.01], [0.18, -0.026], [0.21, -0.026], [0.23, -0.01], [0.33, -0.008], [0.35, -0.022], [0.38, -0.018], [0.4, 0]], 32), PLASTER, [0, 0, 0], { edge: 0 });
  panel(LEFT, 2.85, 4.02);
  for (const [a, b] of [[-0.74, -0.19], [-0.02, 0.98], [1.15, 2.15], [2.32, 3.32], [3.49, 4.02]]) panel(RIGHT, a, b);
  for (const [a, b] of [[-4.62, -4.18], [-4.0, -1.5], [-1.32, 1.68], [3.42, 4.62]]) panel(REAR, a, b);
  for (const [a, b] of [[-4.62, -4.18], [-4.0, -2.34], [2.78, 4.62]]) panel(FACE, a, b);

  // ---------- Links: Fenstertür mit Balkon ----------
  // Der linke Flügel (zum Sofa hin) bewegt sich in der Geschichte: eigene Gruppe, siehe src/models/room-leaf.js
  const wing = createKit(RECTS, ATLAS);
  {
    kit.at(-W, F, DOOR.z, Math.PI / 2);
    wing.at(-W, F, DOOR.z, Math.PI / 2);
    const { w, h } = DOOR;
    const P = 'lacquer-joinery';
    // Laibung, Zarge, Verdachung
    for (const s of [-1, 1]) {
      kit.add(P, box(0.012, h, 0.22), PAINT, [s * (w / 2 + 0.004), h / 2, -0.11]);
      kit.add(P, box(0.1, h + 0.1, 0.03), PAINT, [s * (w / 2 + 0.05), (h + 0.1) / 2, 0.015], { edge: 0.7 });
      kit.add(P, box(0.028, h + 0.1, 0.045), PAINT, [s * (w / 2 + 0.09), (h + 0.1) / 2, 0.0225], { edge: 0.7 });
    }
    kit.add(P, box(w + 0.02, 0.012, 0.22), PAINT, [0, h + 0.004, -0.11]);
    kit.add(P, box(w + 0.2, 0.1, 0.03), PAINT, [0, h + 0.05, 0.015]);
    kit.add(P, box(w + 0.26, 0.03, 0.07), PAINT, [0, h + 0.115, 0.035]);
    kit.add('stone-sill', box(w, 0.025, 0.26), STONE, [0, 0.0125, -0.13]);
    // zwei Flügel: unten Füllung, oben Glas mit schlanken Sprossen
    const leaf = w / 2 - 0.004;
    for (const s of [-1, 1]) {
      const own = s < 0 ? wing : kit;
      const cx = s * (leaf / 2 + 0.002);
      const z = -0.13;
      for (const e of [-1, 1]) own.add(P, box(0.075, h - 0.03, 0.045), PAINT, [cx + (e * (leaf - 0.075)) / 2, 0.025 + (h - 0.03) / 2, z], { edge: 0.7 });
      for (const [y, t] of [[0.09, 0.13], [0.62, 0.09], [h - 0.05, 0.09]]) own.add(P, box(leaf - 0.15, t, 0.043), PAINT, [cx, y, z]);
      own.add(P, box(leaf - 0.14, 0.43, 0.02), PAINT, [cx, 0.365, z], { edge: 0.085 }); // fein geteilt: sonst zieht das Licht pro Eckpunkt Dreiecke
      own.add(P, moulding(leaf - 0.2, 0.36, [[0, 0], [0, 0.008], [0.012, 0.012], [0.024, 0]], 0.09), PAINT, [cx, 0.365, z + 0.01], { edge: 0 });
      own.add(P, box(0.02, h - 0.76, 0.032), PAINT, [cx, 0.665 + (h - 0.76) / 2, z], { edge: 0.7 });
      for (let i = 1; i < 4; i++) own.add(P, box(leaf - 0.15, 0.02, 0.032), PAINT, [cx, 0.665 + (i * (h - 0.76)) / 4, z]);
    }
    wing.add(P, box(0.05, h - 0.03, 0.02), PAINT, [0, 0.025 + (h - 0.03) / 2, -0.1], { edge: 0.7 }); // Schlagleiste
    // Drehstange und Griff
    wing.add('brass-fittings', cyl(0.006, 0.006, h - 0.4, 8), BRASS, [0, h / 2 + 0.05, -0.082]);
    wing.add('brass-fittings', soft(0.03, 0.1, 0.012, 0.005), BRASS, [0, 1.06, -0.084]);
    wing.add('brass-fittings', tube([[0, 1.06, -0.075], [0.005, 1.06, -0.04], [0.045, 1.058, -0.032], [0.105, 1.05, -0.034]], 0.0075, 10, 8), BRASS, [0, 0, 0], { edge: 0 });
    // Balkon: Steinplatte und schmiedeeisernes Geländer
    kit.add('stone-sill', box(2.6, 0.08, 0.7), '#8d8578', [0, -0.03, -0.62], { edge: 0.5 });
    const rail = -0.86;
    for (const y of [0.14, 0.86, 1.02]) kit.add('iron-railing', box(2.6, 0.022, 0.03), IRON, [0, y, rail], { edge: 0 });
    for (let i = -9; i <= 9; i++) {
      kit.add('iron-railing', cyl(0.007, 0.007, 0.74, 5), IRON, [i * 0.13, 0.5, rail], { edge: 0 });
      if (i < 9) kit.add('iron-railing', new THREE.TorusGeometry(0.052, 0.0055, 3, 12), IRON, [(i + 0.5) * 0.13, 0.94, rail], { edge: 0 });
    }
    // Vorhang: Messingstange, zwei zur Seite gezogene Leinenbahnen
    const top = h + 0.24;
    kit.add('brass-fittings', cyl(0.013, 0.013, 2.86, 10).rotateZ(Math.PI / 2), BRASS, [0, top, 0.12]);
    for (const s of [-1, 1]) {
      kit.add('brass-fittings', ball(0.026, 12), BRASS, [s * 1.45, top, 0.12]);
      kit.add('brass-fittings', rod([s * 1.36, top, 0], [s * 1.36, top, 0.12], 0.008), BRASS, [0, 0, 0]);
      for (let i = 0; i < 7; i++) kit.add('brass-fittings', new THREE.TorusGeometry(0.019, 0.0024, 5, 16).rotateY(Math.PI / 2 + Math.sin(i * 2.3) * 0.25), BRASS, [s * (0.9 + i * 0.0745), top - 0.0045, 0.12], { edge: 0 }); // Ringe
      const n = 6.5;
      kit.add('linen-curtains', sheet(56, 6, (u, v) => {
        const low = 1 - v;
        const a = u * Math.PI * 2 * n + 0.5 * Math.sin(v * 3 + u * 5);
        const amp = 0.034 + 0.02 * low;
        return [s * (1.12 + (u - 0.5) * (0.5 + 0.07 * low) + 0.012 * Math.sin(a * 0.5 + low * 2)), 0.015 + v * (top - 0.03), 0.125 + Math.sin(a) * amp];
      }, 1.4, top), CURTAIN, [0, 0, 0], { edge: 0 });
    }
  }

  // ---------- Sessel, Stehlampe, Zeichnung (links neben dem Fenster) ----------
  {
    kit.at(-3.2, F, -0.06, 0.72);
    // Schale: Rücken und Armlehnen aus einem Bogen, innen und aussen gepolstert
    const arc = 2.25;
    const shell = (r, h0, dh, top) => sheet(24, 5, (u, v) => {
      const rad = Math.abs(r);
      const a = (u - 0.5) * 2 * arc * Math.sign(r); // Vorzeichen: Leder schaut nach innen (+) oder aussen (−)
      const k = Math.cos(Math.min(Math.PI, Math.abs(a) * 1.25)) * 0.5 + 0.5; // hinten hoch, vorn niedrig
      const y = h0 + v * (dh + top * k ** 1.3);
      const lean = v * 0.05 * k;
      return [Math.sin(a) * (rad + 0.02 * v), y, -Math.cos(a) * (rad * 0.95 + lean)];
    }, 1.6, 0.5);
    kit.add('leather-chair', shell(-0.4, 0.17, 0.36, 0.23), COGNAC, [0, 0, 0], { edge: 0 });
    kit.add('leather-chair', shell(0.325, 0.3, 0.235, 0.225), COGNAC, [0, 0, 0], { edge: 0 });
    // runder Wulst als oberer Abschluss, vorn herumgezogen
    const rim = Array.from({ length: 27 }, (_, i) => {
      const a = (i / 26 - 0.5) * 2 * arc;
      const k = Math.cos(Math.min(Math.PI, Math.abs(a) * 1.25)) * 0.5 + 0.5;
      return [Math.sin(a) * 0.372, 0.53 + 0.23 * k ** 1.3, -Math.cos(a) * (0.356 + 0.05 * k)];
    });
    const end = (p, s) => [[p[0] * 0.985, p[1] - 0.16, p[2] + 0.012 * s], [p[0] * 0.985, 0.2, p[2] + 0.012]];
    kit.add('leather-chair', tube([...end(rim[0], 1).reverse(), ...rim, ...end(rim[26], 1)], 0.041, 46, 8), COGNAC, [0, 0, 0], { edge: 0 });
    kit.add('leather-chair', seat(0.6, 0.15, 0.6, 0.055, { crown: 0.016, dent: 0.014, seed: 2 }), COGNAC, [0, 0.35, 0.03], { edge: 0 });
    for (const s of [-1, 1]) kit.add('leather-chair', piping(0.57, 0.57, 0.05, 0.0042).rotateX(Math.PI / 2), '#6f4429', [0, 0.35 + s * 0.0605, 0.03], { edge: 0 });
    kit.add('leather-chair', piping(0.622, 0.122, 0.006, 0.003), '#6f4429', [0, 0.225, 0.281], { edge: 0 }); // Naht rund um die Front
    kit.add('leather-chair', box(0.62, 0.12, 0.56), COGNAC, [0, 0.225, 0.0], { edge: 0.3 });
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      kit.add('walnut-furniture', rod([x * 0.27, 0, z * 0.25], [x * 0.24, 0.18, z * 0.21], 0.011, 0.018), DARK, [0, 0, 0]);
      kit.add('brass-fittings', cyl(0.0125, 0.0115, 0.028, 10), BRASS, [x * 0.2675, 0.014, z * 0.247]);
    }
    kit.at(-3.23, F + 0.44, -0.14, 0.95).add('linen-upholstery', cushion(0.4, 0.4, 0.13).rotateX(-0.3), '#b9ab92', [0, 0, 0], { edge: 0 });
    // Stehlampe
    kit.at(-2.42, F, -0.55);
    kit.add('brass-fittings', lathe([[0, 0], [0.135, 0], [0.138, 0.008], [0.13, 0.016], [0.02, 0.024], [0.0095, 0.05], [0.0095, 1.5], [0, 1.5]], 26), BRASS, [0, 0, 0], { edge: 0.4 });
    lampshade(kit, 1.6, 0.2, 0.17, 0.27);
    // Beistelltisch aus Stein mit einer Schale
    kit.at(-4.02, F, 0.3);
    kit.add('stone-tables', lathe([[0, 0.5], [0.19, 0.5], [0.196, 0.494], [0.196, 0.472], [0.19, 0.466], [0.075, 0.46], [0.06, 0.42], [0.055, 0.1], [0.075, 0.03], [0.13, 0.012], [0.13, 0], [0, 0]].reverse(), 26), STONE, [0, 0, 0], { edge: 0 });
    books(kit, [0.03, 0.501, 0.02], 0.4, [['#7a6a55', 0.2, 0.024], ['#d8ccb6', 0.175, 0.02]]);
    on(FACE);
    kit.frame('audrey', 0.62, [-3.17, 0.98, 0.001], { mount: 0.12 });
  }

  // ---------- Hinten links: Sofa, Teppich, Couchtisch, Kugelleuchte ----------
  {
    kit.at(-2.75, F, BACK - 0.56, Math.PI);
    const w = 2.36;
    const U = 'linen-upholstery';
    kit.add('walnut-furniture', box(w - 0.1, 0.05, 0.82), DARK, [0, 0.13, 0], { edge: 0.3 });
    for (const x of [-1, 1]) for (const z of [-1, 1]) kit.add('walnut-furniture', box(0.05, 0.11, 0.05), DARK, [x * (w / 2 - 0.16), 0.055, z * 0.33]);
    kit.add(U, soft(w - 0.02, 0.15, 0.9, 0.03, 1), LINEN, [0, 0.23, 0], { edge: 0.34 });
    for (const s of [-1, 1]) {
      kit.add(U, soft(0.17, 0.42, 0.92, 0.04, 3), LINEN, [s * (w / 2 - 0.085), 0.36, 0], { edge: 0.3 });
      kit.add(U, piping(0.1475, 0.3975, 0.03), SEAM, [s * (w / 2 - 0.085), 0.36, 0.449], { edge: 0 });
      // Sitz- und Rückenkissen
      const cw = (w - 0.36) / 2;
      kit.add(U, seat(cw - 0.008, 0.16, 0.7, 0.045, { seed: s * 3 }), LINEN, [s * (cw / 2 + 0.002), 0.375, 0.1], { edge: 0 });
      for (const e of [-1, 1]) kit.add(U, piping(cw - 0.034, 0.674, 0.04).rotateX(Math.PI / 2), SEAM, [s * (cw / 2 + 0.002), 0.375 + e * 0.068, 0.1], { edge: 0 });
      kit.add(U, puffy(cw - 0.02, 0.44, 0.2), LINEN, [s * (cw / 2 + 0.002), 0.44, -0.2], { r: [-0.16, 0, 0], edge: 0 });
    }
    kit.add(U, soft(w - 0.3, 0.52, 0.16, 0.05, 2), LINEN, [0, 0.45, -0.37], { edge: 0.34 });
    kit.add(U, cushion(0.46, 0.46, 0.15).rotateX(-0.3), '#a99a82', [-0.76, 0.45, 0.0], { r: [0, 0.25, 0], edge: 0 });
    kit.add(U, cushion(0.42, 0.42, 0.14).rotateX(-0.34), '#7c5a42', [-0.5, 0.45, 0.07], { r: [0, 0.12, 0], edge: 0 });
    kit.add(U, cushion(0.46, 0.46, 0.15).rotateX(-0.3), '#a99a82', [0.8, 0.45, 0.0], { r: [0, -0.25, 0], edge: 0 });
    on(REAR);
    kit.frame('prowl', 0.62, [2.75 - 0.56, 1.02, 0.001], { mount: 0.12 });
    kit.frame('stairs', 0.62, [2.75 + 0.56, 1.02, 0.001], { mount: 0.12 });
    // Teppich: nur die Kante; die Fläche selbst liegt in room-shell.js, damit sie die feine Lichtkarte bekommt
    kit.at(RUG.x, F, RUG.z).add('wool-rug', moulding(RUG.w + 0.008, RUG.d + 0.008, [[0, 0], [0.004, RUG.h]], 0.4).rotateX(-Math.PI / 2), '#9b8c75', [0, 0, 0], { edge: 0 });
    // Couchtisch: Travertinplatte auf drei Säulen, Bücher und Schale
    kit.at(-2.66, F + 0.012, 2.4);
    kit.add('stone-tables', lathe([[0, 0.3], [0.45, 0.3], [0.462, 0.308], [0.465, 0.325], [0.462, 0.342], [0.45, 0.35], [0.3, 0.35], [0.15, 0.35], [0, 0.35]], 36), STONE, [0, 0, 0], { edge: 0 });
    for (let i = 0; i < 3; i++) { const a = 0.4 + (i * Math.PI * 2) / 3; kit.add('stone-tables', pipe(0.09, 0.09, 0.3, 16, 3), STONE, [Math.cos(a) * 0.24, 0.15, Math.sin(a) * 0.24], { edge: 0 }); }
    books(kit, [-0.12, 0.351, 0.1], -0.3, [['#3b3d3a', 0.3, 0.028], ['#cfc2aa', 0.27, 0.022], ['#8a5433', 0.22, 0.018]]);
    kit.add('ceramic-vessels', lathe([[0, 0.004], [0.05, 0.004], [0.055, 0.0], [0.06, 0.006], [0.12, 0.05], [0.135, 0.075], [0.13, 0.077], [0.112, 0.053], [0.08, 0.03], [0.05, 0.0175], [0.025, 0.0145], [0, 0.014]], 40), '#e4dbc9', [0.17, 0.351, -0.12], { edge: 0 });
    // Kugelleuchte aus Opalglas an der Messingstange
    kit.at(-2.7, 0, 2.5);
    kit.add('brass-fittings', cyl(0.006, 0.006, CEIL - 1.27, 8), BRASS, [0, (CEIL + 1.27) / 2, 0]);
    kit.add('brass-fittings', lathe([[0, 0], [0.055, 0], [0.055, -0.02], [0.02, -0.032], [0, -0.032]], 20), BRASS, [0, CEIL, 0]);
    kit.add('brass-fittings', lathe([[0, 1.292], [0.03, 1.29], [0.05, 1.262], [0.052, 1.245], [0, 1.245]], 20), BRASS, [0, 0, 0]);
    kit.add('opal-lights', ball(0.14, 22), (p) => new THREE.Color('#ffc887').multiplyScalar(0.72 + 0.2 * (p.y / 0.14) * -1), [0, 1.12, 0], { edge: 0 });
  }

  // ---------- Hinten Mitte: Sideboard mit Plattenspieler ----------
  {
    const X = 0.2;
    const len = 2.1;
    const top = 0.7;
    kit.at(X, F, BACK - 0.25, Math.PI);
    const N = 'walnut-furniture';
    kit.add(N, box(len, 0.028, 0.44), WALNUT, [0, top - 0.014, 0], { edge: 0.2 });
    kit.add(N, box(len, 0.028, 0.44), WALNUT, [0, 0.194, 0], { edge: 0.2 });
    for (const s of [-1, 1]) kit.add(N, box(0.028, 0.478, 0.44), WALNUT, [s * (len / 2 - 0.014), 0.447, 0], { grain: 'y', edge: 0.3 });
    kit.add(N, box(len - 0.05, 0.478, 0.012), DARK, [0, 0.447, -0.2]);
    for (const s of [-1, 1]) kit.add(N, box(0.022, 0.478, 0.42), WALNUT, [s * 0.36, 0.447, 0], { grain: 'y', edge: 0.3 });
    // vier Türen mit durchlaufender Maserung, feine Fugen, Messingknöpfe
    const dw = (len / 2 - 0.36 - 0.028) / 2;
    for (const s of [-1, 1]) for (const k of [0, 1]) {
      const x = s * (0.371 + dw * (k + 0.5) - 0.004);
      kit.add(N, soft(dw - 0.006, 0.468, 0.02, 0.003, 1), new THREE.Color(WALNUT).multiplyScalar(0.94 + 0.12 * r()), [x, 0.447, 0.2], { grain: 'y', edge: 0.3 });
      kit.add('brass-fittings', lathe([[0, 0.022], [0.009, 0.021], [0.011, 0.014], [0.006, 0.006], [0.007, 0], [0, 0]].reverse(), 14).rotateX(Math.PI / 2), BRASS, [x + s * (k ? -1 : 1) * (dw / 2 - 0.035), 0.47, 0.21], { edge: 0 });
    }
    // Messinggestell
    for (const s of [-1, 1]) {
      for (const z of [-0.17, 0.17]) kit.add('brass-fittings', box(0.022, 0.18, 0.022), BRASS, [s * 0.86, 0.09, z]);
      kit.add('brass-fittings', box(0.018, 0.018, 0.34), BRASS, [s * 0.86, 0.03, 0]);
    }
    // Schallplatten im offenen Fach, ruhig sortiert
    const SLEEVES = ['#d9cfbd', '#c9bca4', '#b3a288', '#8a7a64', '#5d5145', '#3b352f', '#77503a', '#a9855c', '#e4dccb', '#494f4c'];
    for (let x = -0.335; x < 0.32;) {
      const t = 0.004 + r() * 0.005;
      kit.add('paper-sleeves', box(t, 0.312 - r() * 0.004, 0.31), SLEEVES[Math.floor((x + 0.335) / 0.066 + r() * 1.4) % SLEEVES.length], [x + t / 2, 0.364, 0.02 - r() * 0.008], { edge: 0.4 });
      x += t + 0.0012;
    }
    // Plattenspieler (die Platte selbst dreht sich: room-props.js)
    kit.at(X - 0.12, F + top, BACK - 0.26, Math.PI);
    kit.add(N, soft(0.44, 0.052, 0.35, 0.007, 1), WALNUT, [0, 0.04, 0], { edge: 0.2 });
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) kit.add('brass-fittings', cyl(0.018, 0.02, 0.016, 14), BRASS, [x * 0.17, 0.008, z * 0.13]);
    kit.add('steel-turntable', cyl(0.15, 0.15, 0.012, 44), '#b9b4aa', [-0.045, 0.072, 0]);
    kit.add('steel-turntable', cyl(0.024, 0.026, 0.02, 18), '#c9c4b8', [0.165, 0.075, -0.11]);
    // Tonarm: S-Rohr aus Aluminium, Lagerbock, Gegengewicht längs zum Arm, Tonkopf mit Griff
    kit.add('steel-turntable', tube([[0.165, 0.0985, -0.15], [0.165, 0.098, -0.11], [0.164, 0.097, -0.045], [0.155, 0.095, 0.015], [0.128, 0.092, 0.056], [0.098, 0.0895, 0.079]], 0.0043, 26, 10), '#cfcbc2', [0, 0, 0], { edge: 0 });
    kit.add('steel-turntable', soft(0.03, 0.022, 0.016, 0.003, 2), '#8f8b83', [0.165, 0.096, -0.11], { edge: 0 });
    kit.add('steel-turntable', cyl(0.0135, 0.0135, 0.026, 24).rotateX(Math.PI / 2), '#3a3835', [0.165, 0.0985, -0.158], { edge: 0 });
    kit.add('steel-turntable', cyl(0.0138, 0.0138, 0.005, 24).rotateX(Math.PI / 2), '#cfcbc2', [0.165, 0.0985, -0.143], { edge: 0 });
    kit.add('steel-turntable', soft(0.017, 0.005, 0.036, 0.002, 2), '#2a2826', [0.083, 0.088, 0.09], { r: [0, -0.93, 0], edge: 0 });
    kit.add('steel-turntable', box(0.011, 0.007, 0.016), '#1c1b1a', [0.079, 0.083, 0.093], { r: [0, -0.93, 0], edge: 0 });
    kit.add('steel-turntable', rod([0.09, 0.0885, 0.1], [0.097, 0.0905, 0.111], 0.0011), '#cfcbc2', [0, 0, 0], { edge: 0 });
    kit.add('steel-turntable', cyl(0.011, 0.011, 0.012, 14), '#c9c4b8', [0.175, 0.07, 0.13]);
    // Tischlampe: Keramikfuss, Leinenschirm
    kit.at(0.86, F + top, BACK - 0.25);
    kit.add('ceramic-vessels', lathe([[0, 0], [0.06, 0], [0.064, 0.008], [0.09, 0.06], [0.096, 0.11], [0.08, 0.17], [0.035, 0.215], [0.02, 0.235], [0, 0.235]], 30), '#d8cdb8', [0, 0, 0], { edge: 0 });
    kit.add('brass-fittings', cyl(0.008, 0.008, 0.08, 10), BRASS, [0, 0.265, 0]);
    lampshade(kit, 0.4, 0.16, 0.115, 0.2);
    // Bild darüber
    on(REAR);
    kit.frame('zurich', 1.12, [-0.2, 0.93, 0.001], { mount: 0.12 });
    pictureLight(kit, -0.2, 0.93 + 0.315 + 0.142 + 0.2);
  }

  // ---------- Rechts: drei Zeichnungen, Bank ----------
  {
    on(RIGHT);
    [['face', 0.48], ['astronaut', 1.65], ['dj', 2.82]].forEach(([name, z]) => {
      kit.frame(name, 0.6, [z, 0.96, 0.001], { mount: 0.12 });
      pictureLight(kit, z, 1.72);
    });
    kit.at(W - 0.42, F, 1.32, -Math.PI / 2);
    const N = 'walnut-furniture';
    kit.add('leather-chair', soft(1.5, 0.085, 0.42, 0.03, 2), COGNAC, [0, 0.415, 0], { edge: 0.25 });
    kit.add(N, box(1.46, 0.035, 0.38), WALNUT, [0, 0.355, 0], { edge: 0.2 });
    for (const s of [-1, 1]) {
      for (const z of [-0.15, 0.15]) kit.add(N, rod([s * 0.66, 0, z * 1.12], [s * 0.62, 0.34, z], 0.012, 0.019, 10), WALNUT, [0, 0, 0], { edge: 0 });
      kit.add(N, rod([s * 0.645, 0.13, -0.16], [s * 0.645, 0.13, 0.16], 0.008), WALNUT, [0, 0, 0]);
    }
    books(kit, [0.5, 0.458, 0.0], 0.25, [['#d8ccb6', 0.28, 0.024], ['#5d5145', 0.24, 0.02]]);
  }

  // ---------- Rechts vorn: Plattenkamera auf Holzstativ ----------
  {
    kit.at(3.55, F, -0.12, -0.75);
    const N = 'walnut-furniture';
    const H = 1.12;
    for (let i = 0; i < 3; i++) {
      const a = Math.PI / 3 + (i * Math.PI * 2) / 3;
      const [sx, sz] = [Math.sin(a), Math.cos(a)];
      for (const e of [-1, 1]) kit.add(N, rod([sx * 0.3 + sz * e * 0.004, 0.03, sz * 0.3 - sx * e * 0.004], [sx * 0.045 + sz * e * 0.028, H, sz * 0.045 - sx * e * 0.028], 0.0085, 0.0105, 6), WALNUT, [0, 0, 0], { edge: 0.5 });
      kit.add('brass-fittings', rod([sx * 0.305, 0, sz * 0.305], [sx * 0.294, 0.05, sz * 0.294], 0.006, 0.012, 10), BRASS, [0, 0, 0]);
      kit.add('brass-fittings', box(0.05, 0.018, 0.02), BRASS, [sx * 0.17, 0.57, sz * 0.17], { r: [0, a, 0] });
    }
    kit.add('brass-fittings', cyl(0.07, 0.06, 0.028, 22), BRASS, [0, H + 0.01, 0]);
    kit.add(N, soft(0.17, 0.018, 0.34, 0.004, 1), WALNUT, [0, H + 0.036, 0.02], { edge: 0.15 });
    kit.add(N, moulding(0.25, 0.25, [[0, 0], [0, 0.035], [0.028, 0.035], [0.034, 0]]), WALNUT, [0, H + 0.17, -0.13]);
    kit.add('iron-railing', box(0.2, 0.2, 0.02), IRON, [0, H + 0.17, -0.12]);
    kit.add('brass-fittings', moulding(0.252, 0.252, [[0, 0], [0, 0.003], [0.007, 0.003], [0.007, 0]]), BRASS, [0, H + 0.17, -0.0955]);
    // Balgen
    const R = [];
    for (let i = 0; i <= 14; i++) { const t = i / 14; R.push([(0.142 - 0.05 * t) * (i % 2 ? 0.91 : 1) , t * 0.2]); }
    kit.add('leather-bellows', new THREE.LatheGeometry(R.map(([x, y]) => new THREE.Vector2(x, y)), 4, Math.PI / 4).rotateX(Math.PI / 2), '#231d1a', [0, H + 0.17, -0.09], { edge: 0 });
    kit.add(N, soft(0.17, 0.17, 0.022, 0.004, 1), WALNUT, [0, H + 0.165, 0.12]);
    kit.add('brass-fittings', lathe([[0.03, 0], [0.047, 0], [0.047, 0.012], [0.036, 0.016], [0.036, 0.06], [0.042, 0.064], [0.042, 0.082], [0.033, 0.082], [0.03, 0.05]], 26).rotateX(Math.PI / 2), BRASS, [0, H + 0.17, 0.13], { edge: 0 });
    kit.add('glass-lens', new THREE.CircleGeometry(0.033, 24), '#2c3c52', [0, H + 0.17, 0.19], { edge: 0 });
    for (const s of [-1, 1]) kit.add('brass-fittings', box(0.006, 0.17, 0.014), BRASS, [s * 0.094, H + 0.13, 0.12]);
  }

  // ---------- Ecke hinten rechts: Baum im Steintopf ----------
  tree(kit, 4.12, 3.5, r);

  // Bodenleuchte dahinter: wirft Blattschatten an Wand und Decke
  kit.at(4.45, F, 3.86);
  kit.add('brass-fittings', lathe([[0, 0], [0.055, 0], [0.055, 0.11], [0.05, 0.11], [0.047, 0.09]], 20), BRASS, [0, 0, 0]);
  kit.add('opal-lights', new THREE.CircleGeometry(0.048, 18).rotateX(-Math.PI / 2), '#ffdcae', [0, 0.098, 0], { edge: 0 });

  // ---------- Hopes Kratzbaum (eigene Gruppe, nur am Handy). Lage und Ablagehöhen braucht hope-trail.js ----------
  const cat = createKit(RECTS, ATLAS);
  {
    cat.at(0.94, F, 0.02);
    const N = 'walnut-furniture';
    const post = (h, x, y, z) => {
      cat.add('sisal-posts', pipe(0.04, 0.04, h, 16, Math.round(h / 0.07)), '#b79a6c', [x, y, z], { edge: 0 });
      for (const s of [-1, 1]) cat.add('brass-fittings', cyl(0.044, 0.044, 0.022, 20), BRASS, [x, y + s * (h / 2 - 0.011), z]);
    };
    cat.add(N, soft(0.46, 0.05, 0.4, 0.012, 2), WALNUT, [0, 0.025, 0], { edge: 0.16 });
    post(0.572, 0.06, 0.336, 0.05);
    post(0.76, 0.12, 0.43, -0.11);
    cat.add(N, soft(0.36, 0.024, 0.32, 0.01, 1), WALNUT, [-0.03, 0.634, 0.05], { edge: 0.14 });
    cat.add('linen-upholstery', soft(0.33, 0.026, 0.29, 0.012, 2), LINEN, [-0.03, 0.6545, 0.05], { edge: 0.12 });
    // oben eine gedrechselte Schale mit Leinenkissen
    cat.add(N, lathe([[0, 0], [0.13, 0], [0.175, 0.02], [0.198, 0.06], [0.2, 0.09], [0.194, 0.096], [0.186, 0.09], [0.18, 0.055], [0.15, 0.03], [0, 0.028]], 30), WALNUT, [0.12, 0.81, -0.11], { edge: 0 });
    cat.add('linen-upholstery', lathe([[0, 0.055], [0.1, 0.053], [0.15, 0.045], [0.172, 0.03], [0.15, 0.028]].reverse(), 26), LINEN, [0.12, 0.812, -0.11], { edge: 0 });
  }

  // ---------- Schallplatte (dreht sich) ----------
  const disc = createKit(RECTS, ATLAS);
  disc.add('vinyl-record', cyl(0.146, 0.146, 0.003, 52), '#141312', [0, 0, 0], { edge: 0 });
  for (const R of [0.13, 0.107, 0.084]) disc.add('vinyl-record', new THREE.RingGeometry(R, R + 0.0014, 52).rotateX(-Math.PI / 2), '#34302d', [0, 0.0018, 0], { edge: 0 });
  disc.add('vinyl-record', cyl(0.048, 0.048, 0.0034, 26), (p) => (p.x > 0 ? '#b5653c' : '#d8b46a'), [0, 0, 0], { edge: 0 });
  disc.add('vinyl-record', cyl(0.004, 0.004, 0.014, 8), '#d3cec2', [0, 0.006, 0], { edge: 0 });

  return {
    groups: [
      { name: 'room-static', parts: kit.build() },
      { name: 'room-leaf', parts: wing.build() },
      { name: 'room-cattree', parts: cat.build() },
      { name: 'room-record', parts: disc.build(), at: [0.2 - 0.12 + 0.045, F + 0.7 + 0.08, BACK - 0.26] },
    ],
  };
}

// Schirm aus Leinen: leuchtet in der Mitte am hellsten; Ring oben und unten aus Messing
function lampshade(kit, y, r0, r1, h) {
  kit.add('opal-shades', pipe(r1, r0, h, 30, 5), (p) => new THREE.Color('#ffba6e').multiplyScalar(0.36 + 0.42 * (1 - Math.abs(p.y / h) * 1.15)), [0, y, 0], { edge: 0 });
  for (const [r, s] of [[r0, -1], [r1, 1]]) kit.add('brass-fittings', new THREE.TorusGeometry(r, 0.0028, 3, 30).rotateX(Math.PI / 2), BRASS, [0, y + (s * h) / 2, 0], { edge: 0 });
}
// Bilderleuchte: Messingröhre an zwei Bügeln über dem Rahmen
function pictureLight(kit, x, y) {
  kit.add('brass-fittings', cyl(0.017, 0.017, 0.34, 14).rotateZ(Math.PI / 2), BRASS, [x, y, 0.2]);
  kit.add('opal-lights', box(0.31, 0.004, 0.018), '#ffdcae', [x, y - 0.0165, 0.197], { edge: 0 });
  kit.add('brass-fittings', tube([[x, y - 0.07, 0], [x, y - 0.07, 0.03], [x, y + 0.04, 0.1], [x, y + 0.012, 0.2]], 0.006, 10, 6), BRASS, [0, 0, 0]);
  kit.add('brass-fittings', cyl(0.028, 0.03, 0.01, 18).rotateX(Math.PI / 2), BRASS, [x, y - 0.07, 0.005]);
}
// Rückenkissen: flacher Quader mit gewölbter Vorderseite. Steht auf der Unterkante
function puffy(w, h, t) {
  const g = new THREE.SphereGeometry(1, 20, 12);
  const p = g.attributes.position;
  const sq = (v, e) => Math.sign(v) * Math.abs(v) ** e;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    p.setXYZ(i, sq(x, 0.42) * (w / 2) * 0.97, h / 2 + sq(y, 0.42) * (h / 2), sq(z, 0.75) * (t / 2));
  }
  g.computeVertexNormals();
  return g;
}
function books(kit, [x, y, z], ry, list) {
  let h = 0;
  list.forEach(([c, w, t], i) => {
    const a = ry + (i ? (i % 2 ? 0.16 : -0.1) : 0);
    // zwei Deckel, runder Rücken, der Block steht 3 mm zurück
    const d = w * 0.74;
    const at = (dx, dy) => [x + dx * Math.cos(a), y + h + dy, z - dx * Math.sin(a)];
    for (const dy of [0.00135, t - 0.00135]) kit.add('paper-books', soft(w, 0.0027, d, 0.0008, 1), c, at(0, dy), { r: [0, a, 0], edge: 0.2 });
    kit.add('paper-books', pipe(t / 2, t / 2, d, 12).rotateX(Math.PI / 2).scale(0.45, 0.995, 1), c, at(-w / 2 + 0.004, t / 2), { r: [0, a, 0], edge: 0 });
    kit.add('paper-books', box(w - 0.008, t - 0.0054, d - 0.007), '#dccfb4', at(0.001, t / 2), { r: [0, a, 0], edge: 0.1 });
    h += t;
  });
}
// Geigenfeige: drei schlanke Stämme, grosse gewellte Blätter
function tree(kit, x, z, r) {
  kit.at(x, F, z);
  kit.add('stone-tables', lathe([[0, 0], [0.17, 0], [0.18, 0.01], [0.215, 0.36], [0.22, 0.4], [0.2, 0.4], [0.19, 0.35], [0, 0.35]], 28), '#b9ab93', [0, 0, 0], { edge: 0 });
  kit.add('soil-pot', new THREE.CircleGeometry(0.192, 24).rotateX(-Math.PI / 2), '#2b2018', [0, 0.352, 0], { edge: 0 });
  const leaf = (len, w, droop) => sheet(6, 10, (u, v) => {
    const a = u * 2 - 1;
    const out = Math.sin(Math.PI * Math.min(1, v * 0.95 + 0.05) ** 1.25) * w * 0.5;
    return [a * out, a * a * out * 0.28 - droop * v * v * len + 0.008 * Math.sin(v * 11 + a * 2) * Math.abs(a) - (Math.abs(a) < 0.01 ? 0.0022 : 0), 0.03 + v * len]; // Mittelrippe liegt tiefer
  }, w, len);
  const veins = (c) => { const rib = c.clone().lerp(new THREE.Color('#a9b27a'), 0.55); return (p) => (Math.abs(p.x) < 0.0015 ? rib : c); };
  [[0.0, 2.05, 0.02], [2.2, 1.7, 0.09], [4.3, 1.36, 0.12]].forEach(([a, H, off], k) => {
    const tip = [Math.sin(a) * (off + 0.14), H, Math.cos(a) * (off + 0.14)];
    const foot = [Math.sin(a) * 0.05, 0.34, Math.cos(a) * 0.05];
    kit.add('bark-tree', tube([foot, [Math.sin(a) * (0.05 + off * 0.3), 0.34 + (H - 0.34) * 0.5, Math.cos(a) * (0.05 + off * 0.3)], tip], 0.012, 8, 7), '#5b4634', [0, 0, 0], { edge: 0 });
    const n = 13;
    for (let i = 0; i < n; i++) {
      const t = 0.36 + (i / (n - 1)) * 0.64;
      const b = i * 2.4 + k * 1.1;
      const q = [foot[0] + (tip[0] - foot[0]) * t ** 1.5, 0.34 + (H - 0.34) * t, foot[2] + (tip[2] - foot[2]) * t ** 1.5];
      kit.add('plant-leaves', leaf(0.24 + r() * 0.07, 0.15 + r() * 0.03, 0.3), veins(new THREE.Color('#4a6a3c').multiplyScalar(0.7 + r() * 0.55)), q, { r: [-0.75 + r() * 0.55 + (i === n - 1 ? -0.5 : 0), b, 0], edge: 0 });
      kit.add('bark-tree', tube([[0, 0, 0], [0, 0.004, 0.02], [0, 0, 0.045]], 0.0028, 3, 4), '#6b7a45', q, { r: [-0.5, b, 0], edge: 0 }); // Stiel
    }
  });
}
