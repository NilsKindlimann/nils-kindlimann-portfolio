// Einrichtung der drei Seiten hinter und neben dem Tisch (man sieht sie am Handy beim Umschauen): das Zimmer eines
// Media Engineers aus Zürich. Links Sofa mit Bilderwand, Stehlampe, Gitarre und Verstärker. Hinten Garderobe, Tür,
// Sideboard mit Plattenspieler und Kameraregal. Rechts Zeichentisch mit Skizzen, Filmkamera und Softbox.
// Möbel aus Blender stehen in room-decor.js; hier ist alles gecodet und pro Wand zu wenigen Gittern verschmolzen.
// Alle Bilder sind Nils' eigene (public/wall/room-prints.webp, erzeugt mit scripts/room-prints.mjs).
import * as THREE from 'three';
import { createKit, box, soft, cyl, ball, lathe, tube, rod, sheet, cushion } from './room-kit.js';
import { ROOM_U, roomLit } from './room-light.js';
import { rng, canvasTex } from './util.js';

const FLOOR = -0.75;
const LEFT = -3.4;
const RIGHT = 3.4;
const BACK = 2.6;
const FRONT = -0.9;

const ATLAS = { w: 2048, h: 1024 };
const RECTS = {
  amore: [0, 0, 516, 320], office: [518, 0, 492, 320], film: [1012, 0, 508, 320], hermes: [1522, 0, 508, 320],
  zurich: [0, 322, 604, 352], michel: [606, 322, 198, 352], usm: [806, 322, 198, 352], club: [1006, 322, 198, 352],
  audrey: [1206, 322, 254, 352], robot: [1462, 322, 254, 352], logos: [1718, 322, 326, 352],
  astronaut: [0, 676, 240, 336], catbus: [242, 676, 240, 336], monsters: [484, 676, 240, 336], cats: [726, 676, 240, 336],
  face: [968, 676, 240, 336], bauhaus: [1210, 676, 240, 336], stairs: [1452, 676, 240, 336], dj: [1694, 676, 240, 336],
};
const WALNUT = '#6b4327';
const OAK = '#a9794c';
const BLACK = '#1d1b1a';
const BRASS = '#b8893f';
const CREAM = '#e6dac2';
const SLEEVES = ['#8c3b2a', '#22344a', '#d9cbb0', '#c48a35', '#2f4a3c', '#33302e', '#a4532f', '#5d6d72', '#7a3b46', '#e2d8c4'];

const calm = matchMedia('(prefers-reduced-motion: reduce)');

/** contacts: Liste [Matrix, halbeBreite, halbeTiefe, Weichheit, Deckkraft] für createContacts (contact-shadows.js) */
export function createRoomProps() {
  const g = new THREE.Group();
  g.name = 'room-props';
  const contacts = [];
  const r = rng(37);
  const halos = []; // [x, y, z, Grösse, Farbe]
  const texture = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}wall/room-prints.webp`);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const make = (fn, name) => {
    const kit = createKit(RECTS, ATLAS);
    fn(kit);
    const side = kit.build(name, texture, (mat, kind) => roomLit(mat, { glow: kind === 'glow' ? 1 : 0 }));
    g.add(side);
    return side;
  };
  const onFloor = (x, z, hw, hd, op = 0.6, soft_ = 0.1, y = FLOOR) => contacts.push([new THREE.Matrix4().setPosition(x, y + 0.006, z), hw, hd, soft_, op]);
  // Bilder an einer Wand: kit steht danach auf der Wand, x läuft (vom Zimmer aus gesehen) nach rechts
  const WALL = { left: [LEFT, 0, Math.PI / 2], right: [RIGHT, 0, -Math.PI / 2], back: [0, BACK, Math.PI], front: [0, FRONT, 0] };
  function gallery(kit, side, list) {
    const [x, z, ry] = WALL[side];
    const along = side === 'left' || side === 'back' ? -1 : 1; // Weltachse → Wandachse
    kit.at(x, 0, z, ry);
    for (const [name, at, y, w, o] of list) {
      const f = kit.frame(name, w, [at * along, y, 0.004], o);
      const m = new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(at * along, y - 0.012, 0.0022).premultiply(kit.base);
      contacts.push([m, f.w / 2, f.h / 2, 0.045, 0.5]);
    }
  }

  // ---------- Bausteine ----------
  // Schirm: innen hell, zum Rand hin wärmer und dunkler
  const shade = (kit, y, r0, r1, h) => {
    kit.add('glow', new THREE.CylinderGeometry(r1, r0, h, 24, 3, true), (p) => {
      const k = 1 - Math.abs(p.y / h) * 1.1;
      return new THREE.Color('#ffb35e').multiplyScalar(0.42 + 0.5 * k);
    }, [0, y, 0]);
    for (const s of [-1, 1]) kit.add('matte', new THREE.TorusGeometry(s < 0 ? r0 : r1, 0.003, 4, 24).rotateX(Math.PI / 2), '#8a6a45', [0, y + (s * h) / 2, 0]);
  };
  const pot = (kit, color, w, h, pos) => kit.add('matte', lathe([[0, 0], [w * 0.7, 0], [w * 0.78, 0.01], [w, h * 0.9], [w * 1.05, h], [w * 0.93, h], [w * 0.88, h * 0.9], [0, h * 0.9]], 20), (p) => (Math.hypot(p.x, p.z) < w * 0.9 && p.y > h * 0.85 ? '#2c2018' : color), pos, { shade: 0.6 });
  // Blatt: an der Mittelrippe geknickt, hängt nach vorn; wächst entlang +Z
  const leaf = (len, w, droop) => sheet(4, 5, (u, v) => {
    const x = u * 2 - 1;
    const out = Math.sin(Math.PI * Math.min(1, v * 0.96 + 0.04) ** 0.8) * w * 0.5;
    return [x * out, Math.abs(x) * out * 0.35 - droop * v * v * len, v * len];
  });
  function records(kit, x0, x1, y, z) {
    for (let x = x0; x < x1;) {
      const t = 0.004 + r() * 0.005;
      const h = 0.312 - r() * 0.004;
      kit.add('matte', box(t, h, 0.3), SLEEVES[Math.floor(r() * SLEEVES.length)], [x + t / 2, y + h / 2, z - r() * 0.012], { shade: 0.55, r: [0, 0, (r() - 0.5) * 0.02] });
      x += t + 0.0012;
    }
  }
  function lens(kit, x, y, z, R, L, ring = '#7a2b22') {
    kit.add('gloss', cyl(R, R * 0.94, L, 18), '#211f1e', [x, y + L / 2, z]);
    kit.add('gloss', cyl(R * 1.04, R * 1.04, L * 0.28, 18), '#34302d', [x, y + L * 0.45, z]);
    kit.add('gloss', cyl(R * 1.01, R * 1.01, 0.003, 18), ring, [x, y + L * 0.82, z]);
    kit.add('gloss', cyl(R * 0.8, R * 0.8, 0.002, 18), '#31425a', [x, y + L + 0.0005, z]);
  }
  // Kamera, Objektiv zeigt nach +Z
  function camera(kit, x, y, z, ry, s = 1) {
    const c = Math.cos(ry);
    const n = Math.sin(ry);
    const put = (kind, geo, col, [px, py, pz], rx = 0) => kit.add(kind, geo.rotateX(rx), col, [x + (px * c + pz * n) * s, y + py * s, z + (-px * n + pz * c) * s], { r: [0, ry, 0], s });
    put('matte', soft(0.135, 0.082, 0.05, 0.012), '#1f1d1c', [0, 0.041, 0]);
    put('gloss', box(0.137, 0.018, 0.051), '#a9a49a', [0, 0.078, 0]);
    put('matte', soft(0.05, 0.03, 0.045, 0.008), '#1f1d1c', [0, 0.098, 0]);
    put('gloss', cyl(0.033, 0.035, 0.055, 20), '#191817', [0, 0.044, 0.05], Math.PI / 2);
    put('gloss', cyl(0.027, 0.027, 0.002, 20), '#3b4f6b', [0, 0.044, 0.0785], Math.PI / 2);
    put('gloss', cyl(0.009, 0.009, 0.008, 12), '#c9c2b4', [0.047, 0.091, 0]);
    put('gloss', cyl(0.005, 0.005, 0.004, 8), '#c0392b', [-0.045, 0.06, 0.026], Math.PI / 2);
  }

  // ---------- Links: Sofa mit Bilderwand, Stehlampe, Beistelltisch ----------
  make((kit) => {
    gallery(kit, 'left', [
      ['michel', -0.12, 0.84, 0.35, { color: OAK }],
      ['office', 0.58, 1.0, 0.8, {}],
      ['hermes', 0.37, 0.42, 0.42, { color: OAK }],
      ['amore', 0.94, 0.42, 0.4, {}],
      ['audrey', 1.36, 0.92, 0.39, { color: '#8a6a45' }],
      ['astronaut', 2.0, 0.98, 0.3, {}],
    ]);
    // Kissen und Decke auf dem Sofa (Sitz −0.38, Lehne bis −0.08)
    const S = [LEFT + 0.34, -0.38];
    const pillow = (z, w, color, ry, lean, x = 0) => kit.at(S[0] + x, S[1], z, Math.PI / 2 + ry).add('matte', cushion(w, w, 0.15).rotateX(-lean), color, [0, 0, 0], { shade: 0.7 });
    const piping = (p) => (Math.max(Math.abs(p.x), Math.abs(p.y - 0.17)) > 0.155 ? '#b5512f' : '#e8dcc3'); // heller Bezug mit farbigem Rand
    pillow(0.02, 0.42, '#c98a2e', 0.12, 0.28);
    pillow(0.34, 0.36, piping, -0.2, 0.34, 0.09);
    pillow(1.44, 0.42, '#3f5b57', -0.12, 0.28);
    const plaid = (p) => {
      const a = Math.abs(((p.x * 11 + 20) % 1) - 0.5) < 0.17;
      const b = Math.abs((((p.y + p.z * 0.8) * 11 + 20) % 1) - 0.5) < 0.17;
      return a && b ? '#7c3423' : a || b ? '#b56a45' : '#e3d3b5';
    };
    const run = [[0.72, -0.365], [1.2, -0.36], [1.46, -0.355], [1.62, -0.33], [1.665, -0.2], [1.69, -0.075], [1.77, -0.052], [1.87, -0.062], [1.925, -0.13], [1.945, -0.3], [1.95, -0.5]].slice(2);
    const curve = new THREE.CatmullRomCurve3(run.map(([z, y]) => new THREE.Vector3(0, y, z)));
    kit.at(-2.76, 0, 0).add('matte', sheet(14, 30, (u, v) => {
      const p = curve.getPointAt(v);
      const wave = 0.007 * Math.sin(u * 17 + v * 3) * (0.4 + v);
      return [(u - 0.5) * (0.5 - 0.05 * Math.sin(v * 3)) + 0.012 * Math.sin(v * 9), p.y + 0.012 + wave, p.z + (v > 0.75 ? wave * 2 : 0)];
    }), plaid, [0, 0, 0]);
    // Stehlampe auf drei Beinen
    kit.at(-2.98, FLOOR, -0.6);
    for (let i = 0; i < 3; i++) {
      const a = 0.5 + (i * Math.PI * 2) / 3;
      kit.add('matte', rod([Math.sin(a) * 0.24, 0, Math.cos(a) * 0.24], [Math.sin(a) * 0.03, 1.38, Math.cos(a) * 0.03], 0.011, 0.014), OAK, [0, 0, 0], { shade: 0.6 });
    }
    kit.add('gloss', cyl(0.035, 0.045, 0.05), BRASS, [0, 1.38, 0]);
    shade(kit, 1.6, 0.21, 0.16, 0.3);
    halos.push([-2.98, FLOOR + 1.6, -0.6, 1.15, '#ffa552']);
    onFloor(-2.98, -0.6, 0.12, 0.12, 0.5, 0.18);
    // Beistelltisch: Lampe, Bücher, Tasse
    kit.at(-3.08, -0.07, 2.27);
    kit.add('gloss', lathe([[0, 0], [0.07, 0], [0.075, 0.01], [0.05, 0.03], [0.082, 0.1], [0.07, 0.17], [0.02, 0.2], [0.014, 0.24], [0, 0.24]], 24), '#2f5a52', [0, 0, 0], { shade: 0.6 });
    shade(kit, 0.33, 0.15, 0.1, 0.19);
    halos.push([-3.08, 0.26, 2.27, 0.8, '#ff9f4d']);
    kit.at(-2.83, -0.068, 2.1, 0.5);
    [['#8c3b2a', 0.2, 0.026, 0], ['#d9cbb0', 0.18, 0.02, 0.15], ['#22344a', 0.165, 0.024, -0.1]].reduce((y, [c, w, h, ry]) => {
      kit.add('matte', box(w, h, w * 0.72), c, [0, y + h / 2, 0], { r: [0, ry, 0] });
      kit.add('matte', box(w - 0.008, h - 0.007, w * 0.72), '#e6dcc6', [0.006, y + h / 2, 0.003], { r: [0, ry, 0] });
      return y + h;
    }, 0);
    kit.add('matte', lathe([[0, 0.004], [0.026, 0.004], [0.032, 0.03], [0.034, 0.075], [0.03, 0.075], [0.027, 0.02], [0, 0.02]], 18), '#cfc4ae', [0, 0.07, 0]);
    // Kleiner Fussschemel mit Magazin vor dem Sofa
    kit.at(-2.05, FLOOR, 0.62);
    kit.add('matte', soft(0.52, 0.2, 0.4, 0.05), '#9c5a36', [0, 0.27, 0], { shade: 0.65 });
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) kit.add('matte', rod([x * 0.21, 0, z * 0.15], [x * 0.18, 0.18, z * 0.13], 0.009, 0.014), WALNUT, [0, 0, 0]);
    kit.add('matte', box(0.2, 0.006, 0.27), '#e8e0d0', [-0.05, 0.375, 0.01], { r: [0, 0.35, 0] });
    kit.print('dj', 0.185, [-0.05, 0.3795, 0.01], { r: [-Math.PI / 2, 0, 0.35 + Math.PI / 2] });
    onFloor(-2.05, 0.62, 0.24, 0.18, 0.6);
  }, 'room-left');

  // ---------- Vorne links neben dem Fenster: Gitarre, Verstärker, zwei Drucke ----------
  make((kit) => {
    gallery(kit, 'front', [
      ['robot', -2.2, 0.98, 0.44, {}],
      ['monsters', -2.77, 0.84, 0.3, { color: OAK }],
    ]);
    // Akustikgitarre auf dem Ständer, leicht nach hinten gelehnt
    kit.at(-2.52, FLOOR + 0.12, -0.58, 0.18);
    const tilt = { r: [-0.16, 0, 0.03] };
    const outline = new THREE.Shape();
    outline.moveTo(0, 0);
    outline.bezierCurveTo(0.13, 0, 0.2, 0.06, 0.2, 0.15);
    outline.bezierCurveTo(0.2, 0.23, 0.125, 0.24, 0.125, 0.3);
    outline.bezierCurveTo(0.125, 0.35, 0.145, 0.36, 0.145, 0.41);
    outline.bezierCurveTo(0.145, 0.47, 0.08, 0.49, 0, 0.49);
    outline.bezierCurveTo(-0.08, 0.49, -0.145, 0.47, -0.145, 0.41);
    outline.bezierCurveTo(-0.145, 0.36, -0.125, 0.35, -0.125, 0.3);
    outline.bezierCurveTo(-0.125, 0.24, -0.2, 0.23, -0.2, 0.15);
    outline.bezierCurveTo(-0.2, 0.06, -0.13, 0, 0, 0);
    const lean = (geo) => geo.rotateX(tilt.r[0]).rotateZ(tilt.r[2]);
    kit.add('gloss', lean(new THREE.ExtrudeGeometry(outline, { depth: 0.09, bevelEnabled: false, curveSegments: 7 })), '#5c2f17', [0, 0, 0]);
    kit.add('gloss', lean(new THREE.ShapeGeometry(outline, 7).scale(0.97, 0.98, 1).translate(0, 0.005, 0.0915)), (p) => (Math.hypot(p.x, p.y - 0.22) > 0.21 ? '#b8692c' : '#d99a4e'), [0, 0, 0]);
    kit.add('matte', lean(new THREE.CircleGeometry(0.056, 24).translate(0, 0.325, 0.0922)), '#7a4a25', [0, 0, 0]);
    kit.add('matte', lean(new THREE.CircleGeometry(0.048, 24).translate(0, 0.325, 0.0927)), '#120c08', [0, 0, 0]);
    kit.add('matte', lean(box(0.13, 0.018, 0.01).translate(0, 0.13, 0.096)), '#2a1a12', [0, 0, 0]);
    kit.add('matte', lean(box(0.05, 0.62, 0.026).translate(0, 0.68, 0.09)), (p) => (p.z > 0.05 ? '#33211a' : '#6b4327'), [0, 0, 0]);
    kit.add('matte', lean(box(0.07, 0.16, 0.018).translate(0, 1.07, 0.086)), '#2b1b13', [0, 0, 0]);
    for (let i = 0; i < 6; i++) kit.add('gloss', lean(ball(0.009, 6).translate((i % 2 ? 1 : -1) * 0.043, 1.02 + Math.floor(i / 2) * 0.048, 0.086)), '#cfc7b6', [0, 0, 0]);
    for (let i = 0; i < 6; i++) kit.add('gloss', lean(box(0.0012, 0.87, 0.001).translate((i - 2.5) * 0.0075, 0.565, 0.1055)), '#d8cfbd', [0, 0, 0]);
    for (const s of [-1, 1]) {
      kit.add('matte', rod([s * 0.16, -0.12, 0.16], [s * 0.06, 0.02, 0.0], 0.007), BLACK, [0, 0, 0]);
      kit.add('matte', rod([s * 0.05, -0.02, 0.13], [s * 0.05, 0.0, -0.02], 0.007), BLACK, [0, 0, 0]);
    }
    kit.add('matte', rod([0, -0.12, -0.2], [0, 0.35, -0.03], 0.007), BLACK, [0, 0, 0]);
    onFloor(-2.52, -0.55, 0.16, 0.1, 0.55);
    // Verstärker mit Stoffbespannung, das Lämpchen glimmt
    kit.at(-2.06, FLOOR, -0.68, 0.12);
    kit.add('matte', soft(0.42, 0.4, 0.22, 0.02), '#2b2724', [0, 0.2, 0], { shade: 0.6 });
    kit.add('matte', box(0.375, 0.27, 0.006), (p, i) => (i % 2 ? '#a38a63' : '#8f7753'), [0, 0.165, 0.11]);
    kit.add('gloss', box(0.375, 0.05, 0.006), '#b9ae98', [0, 0.345, 0.11]);
    for (let i = 0; i < 5; i++) kit.add('gloss', cyl(0.011, 0.012, 0.014, 12).rotateX(Math.PI / 2), BLACK, [-0.13 + i * 0.055, 0.345, 0.12]);
    kit.add('glow', ball(0.007, 8), '#ff3b1f', [0.16, 0.345, 0.115]);
    kit.add('matte', tube([[-0.07, 0.4, 0], [-0.05, 0.43, 0], [0.05, 0.43, 0], [0.07, 0.4, 0]], 0.007, 10), '#15120f', [0, 0, 0]);
    onFloor(-2.06, -0.68, 0.21, 0.12, 0.65);
  }, 'room-front');

  // ---------- Hinten: Garderobe, Tür, Sideboard mit Plattenspieler, Kameraregal ----------
  make((kit) => {
    gallery(kit, 'back', [
      ['zurich', 0.13, 0.76, 0.42, {}],
      ['catbus', 0.56, 0.79, 0.23, { color: OAK }],
      ['club', -0.3, 0.8, 0.2, { color: OAK }],
      ['cats', 0.96, 0.84, 0.25, {}],
      ['film', 2.2, 1.28, 0.56, { color: '#8a6a45' }],
    ]);
    const Y = Math.PI; // Vorderseite zeigt ins Zimmer (−Z in der Welt)
    // Sideboard: Nussbaum, links und rechts Schiebetüren mit Lamellen, in der Mitte Platten
    const top = 0.62;
    kit.at(0.36, FLOOR, BACK - 0.23, Y);
    kit.add('matte', box(1.56, 0.03, 0.42), WALNUT, [0, top - 0.015, 0]);
    kit.add('matte', box(1.56, 0.03, 0.42), WALNUT, [0, 0.175, 0], { shade: 0.6 });
    kit.add('matte', box(1.54, 0.43, 0.012), '#3a2416', [0, 0.4, -0.2]);
    for (const x of [-0.765, -0.27, 0.27, 0.765]) kit.add('matte', box(0.03, 0.43, 0.41), WALNUT, [x, 0.39, 0], { shade: 0.65 });
    for (const s of [-1, 1]) for (let i = 0; i < 23; i++) kit.add('matte', box(0.013, 0.4, 0.014), i % 2 ? '#8a5a35' : '#7a4e2d', [s * (0.285 + i * 0.0205), 0.39, 0.19], { shade: 0.6 });
    for (const s of [-1, 1]) for (const z of [-0.15, 0.15]) kit.add('matte', rod([s * 0.68, 0, z * 1.1], [s * 0.64, 0.165, z], 0.01, 0.018), OAK, [0, 0, 0], { shade: 0.6 });
    records(kit, -0.25, 0.235, 0.19, 0.02);
    onFloor(0.36, BACK - 0.23, 0.78, 0.2, 0.75, 0.14);
    // Plattenspieler (die Platte dreht sich, siehe unten)
    kit.at(0.06, FLOOR + top, BACK - 0.24, Y);
    kit.add('gloss', soft(0.43, 0.055, 0.34, 0.01), '#8a5630', [0, 0.04, 0]);
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) kit.add('matte', cyl(0.018, 0.02, 0.016, 10), BLACK, [x * 0.17, 0.008, z * 0.13]);
    kit.add('gloss', cyl(0.148, 0.148, 0.012, 32), '#b7b0a3', [-0.045, 0.074, 0]);
    kit.add('gloss', cyl(0.024, 0.026, 0.02, 16), '#cfc7b6', [0.16, 0.077, -0.1]);
    kit.add('gloss', rod([0.16, 0.098, -0.13], [0.145, 0.095, 0.04], 0.0035), '#d8d1c2', [0, 0, 0]);
    kit.add('gloss', rod([0.145, 0.095, 0.04], [0.07, 0.088, 0.09], 0.0035), '#d8d1c2', [0, 0, 0]);
    kit.add('matte', box(0.016, 0.012, 0.026), BLACK, [0.065, 0.087, 0.094], { r: [0, -0.8, 0] });
    kit.add('gloss', cyl(0.011, 0.011, 0.01, 12), '#d8d1c2', [0.17, 0.072, 0.12]);
    contacts.push([new THREE.Matrix4().setPosition(0.06, FLOOR + top + 0.002, BACK - 0.24), 0.21, 0.165, 0.03, 0.6]);
    // Hülle der laufenden Platte, dahinter an die Wand gelehnt
    kit.at(0.45, FLOOR + top, BACK - 0.07, Y);
    kit.add('matte', box(0.305, 0.305, 0.005).rotateX(-0.13), '#15171d', [0, 0.152, 0.0]);
    kit.print('logos', 0.3, [0, 0.1525, 0.0045], { r: [-0.13, 0, 0], h: 0.3 });
    // Lautsprecher (rechts steht der Bonsai aus room-decor.js)
    {
      const x = -0.27;
      kit.at(x, FLOOR + top, BACK - 0.2, Y - 0.22);
      kit.add('matte', soft(0.17, 0.27, 0.18, 0.012), '#2a2522', [0, 0.135, 0], { shade: 0.7 });
      kit.add('gloss', cyl(0.06, 0.064, 0.008, 24).rotateX(Math.PI / 2), '#c79a55', [0, 0.095, 0.092]);
      kit.add('matte', cyl(0.022, 0.05, 0.014, 20).rotateX(-Math.PI / 2), '#191614', [0, 0.095, 0.095]);
      kit.add('gloss', cyl(0.024, 0.026, 0.006, 18).rotateX(Math.PI / 2), '#8d8577', [0, 0.205, 0.092]);
      contacts.push([new THREE.Matrix4().setPosition(x, FLOOR + top + 0.002, BACK - 0.2), 0.08, 0.085, 0.03, 0.6]);
    }
    // Kameraregal mit Lichtleiste an der Unterseite
    const sy = 0.27;
    kit.at(0.22, sy, BACK - 0.11, Y);
    kit.add('matte', box(1.16, 0.028, 0.21), WALNUT, [0, 0, 0]);
    kit.add('glow', box(1.04, 0.008, 0.016), '#ffbf78', [0, -0.018, -0.05]);
    const s0 = 0.014;
    camera(kit, 0.36, s0, 0.02, 0.35, 1.05);
    lens(kit, 0.215, s0, 0.0, 0.034, 0.085);
    lens(kit, 0.135, s0, 0.02, 0.029, 0.06, '#c9a659');
    camera(kit, -0.01, s0, 0.01, -0.3, 0.85);
    lens(kit, -0.13, s0, 0.0, 0.037, 0.12, '#d8d1c2');
    // Klappe
    kit.add('matte', box(0.19, 0.125, 0.008), '#1c1b1a', [-0.27, s0 + 0.0625, -0.03], { r: [-0.16, 0.12, 0] });
    for (let i = 0; i < 6; i++) kit.add('matte', box(0.033, 0.024, 0.0095), i % 2 ? '#1c1b1a' : '#e9e2d2', [-0.27 - 0.08 + i * 0.032, s0 + 0.134 - (i - 2.5) * 0.0025, -0.042], { r: [-0.16, 0.12, 0.08] });
    for (let i = 0; i < 3; i++) kit.add('matte', box(0.16, 0.002, 0.0092), '#b9b1a1', [-0.27, s0 + 0.03 + i * 0.03, -0.0295 - i * 0.005], { r: [-0.16, 0.12, 0] });
    // Filmspule
    const reel = [-0.455, s0 + 0.088, -0.035];
    kit.add('gloss', new THREE.TorusGeometry(0.082, 0.0055, 6, 32), '#a39c8e', reel, { r: [-0.12, 0, 0] });
    kit.add('gloss', cyl(0.024, 0.024, 0.014, 16).rotateX(Math.PI / 2), '#a39c8e', reel, { r: [-0.12, 0, 0] });
    kit.add('gloss', cyl(0.058, 0.058, 0.01, 28).rotateX(Math.PI / 2), '#33211a', reel, { r: [-0.12, 0, 0] });
    for (let i = 0; i < 3; i++) kit.add('gloss', box(0.014, 0.16, 0.013).rotateZ((i * Math.PI) / 3), '#a39c8e', reel, { r: [-0.12, 0, 0] });
    // Efeu am rechten Ende, hängt über die Kante
    pot(kit, '#b5673e', 0.05, 0.085, [0.5, s0, 0]);
    for (let i = 0; i < 26; i++) {
      const a = r() * Math.PI * 2;
      const t = r();
      const px = 0.5 + Math.cos(a) * (0.03 + 0.05 * t);
      const py = s0 + 0.1 + 0.05 * Math.sin(t * 3) - (i % 3 === 0 ? 0.22 * r() : 0);
      kit.add('matte', leaf(0.05 + r() * 0.02, 0.042, 0.4), new THREE.Color('#5d7f45').multiplyScalar(0.6 + r() * 0.7), [px, py, Math.sin(a) * 0.05 + 0.02 + (i % 3 === 0 ? 0.07 : 0)], { r: [0.2 + r() * 0.7, a, 0] });
    }
    contacts.push([new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(-0.22, sy - 0.05, 0.002).premultiply(new THREE.Matrix4().makeRotationY(Y).setPosition(0, 0, BACK)), 0.58, 0.03, 0.06, 0.35]);
    // Gummibaum zwischen Sideboard und Schrank
    kit.at(1.47, FLOOR, BACK - 0.34);
    pot(kit, '#d8ccb4', 0.16, 0.3, [0, 0, 0]);
    const leaves = '#46713f';
    for (let k = 0; k < 4; k++) {
      const a = k * 1.7 + 0.4;
      const tipX = Math.sin(a) * 0.17;
      const tipZ = Math.cos(a) * 0.1 - 0.05;
      const H = 1.45 - k * 0.2;
      kit.add('matte', rod([Math.sin(a) * 0.03, 0.26, Math.cos(a) * 0.03], [tipX, H, tipZ], 0.012, 0.006, 6), '#5a4028', [0, 0, 0]);
      for (let i = 0; i < 9; i++) {
        const t = 0.32 + (i / 9) * 0.7;
        const b = i * 2.4 + k;
        kit.add('matte', leaf(0.21 + r() * 0.05, 0.115, 0.35), new THREE.Color(leaves).multiplyScalar(0.6 + r() * 0.75), [tipX * t, 0.26 + (H - 0.26) * t, tipZ * t], { r: [-0.65 + r() * 0.5, b, 0] });
      }
    }
    onFloor(1.47, BACK - 0.34, 0.1, 0.1, 0.7);
    // Lämpchen neben der Orchidee auf dem grünen Schrank
    kit.at(1.96, 0.452, BACK - 0.22);
    kit.add('gloss', lathe([[0, 0], [0.05, 0], [0.052, 0.008], [0.012, 0.016], [0.008, 0.03], [0.008, 0.16], [0, 0.16]], 18), BRASS, [0, 0, 0]);
    shade(kit, 0.215, 0.1, 0.055, 0.13);
    halos.push([1.96, 0.667, BACK - 0.22, 0.6, '#ffa552']);
    // Garderobe links der Tür: Jacke, Beutel, Mütze, darunter Turnschuhe
    kit.at(-2.2, 0.98, BACK, Y);
    kit.add('matte', box(0.62, 0.075, 0.02), WALNUT, [0, 0, 0.01]);
    for (const x of [-0.24, -0.08, 0.08, 0.24]) kit.add('gloss', rod([x, -0.01, 0.02], [x, 0.02, 0.075], 0.007, 0.01), BRASS, [0, 0, 0]);
    const cloth = (w0, w1, h, d, folds) => sheet(16, 12, (u, v) => {
      const a = (u - 0.5) * Math.PI;
      const w = w1 + (w0 - w1) * v ** 1.6;
      return [Math.sin(a) * (w / 2), (v - 1) * h, 0.012 + Math.cos(a) * d * (0.55 + 0.45 * (1 - v)) + Math.sin(u * folds) * 0.008 * (1.2 - v)];
    });
    const denim = '#4f5a66';
    kit.add('matte', cloth(0.16, 0.44, 0.68, 0.1, 21), (p) => new THREE.Color(denim).multiplyScalar(0.7 + 0.45 * Math.abs(Math.sin(p.x * 19))), [-0.17, 0.015, 0.02]);
    for (const s of [-1, 1]) kit.add('matte', tube([[s * 0.09, -0.06, 0.06], [s * 0.17, -0.25, 0.085], [s * 0.185, -0.55, 0.09]], 0.044, 8, 8).scale(1, 1, 0.8), '#444e59', [-0.17, 0.0, 0.02]);
    kit.add('matte', tube([[-0.07, -0.03, 0.07], [0, -0.075, 0.115], [0.07, -0.03, 0.07]], 0.017, 8, 6), '#c9b48c', [-0.17, 0.015, 0.02]);
    kit.add('matte', cloth(0.26, 0.33, 0.4, 0.05, 9), '#e2d6bd', [0.19, -0.26, 0.02]);
    kit.add('matte', tube([[-0.09, -0.27, 0.05], [-0.05, -0.06, 0.05], [0.05, 0.0, 0.05], [0.09, -0.12, 0.05], [0.1, -0.27, 0.05]], 0.008, 14, 5), '#cfc09f', [0.17, 0.01, 0.02]);
    kit.at(-2.2, FLOOR, BACK - 0.2, Y);
    for (const s of [-1, 1]) {
      kit.add('matte', soft(0.095, 0.03, 0.27, 0.014), '#ece5d6', [0.12 + s * 0.065, 0.016, 0]);
      kit.add('matte', soft(0.085, 0.06, 0.15, 0.025), '#b5512f', [0.12 + s * 0.065, 0.055, -0.045]);
      kit.add('matte', soft(0.085, 0.035, 0.14, 0.017), '#c4603a', [0.12 + s * 0.065, 0.04, 0.055]);
    }
    onFloor(-2.32, BACK - 0.2, 0.12, 0.12, 0.6, 0.05);
  }, 'room-back');

  // ---------- Rechts: Zeichentisch, Poster, Filmkamera, Softbox ----------
  make((kit) => {
    gallery(kit, 'right', [
      ['usm', 0.3, 1.1, 0.35, { color: OAK }],
      ['bauhaus', 0.83, 1.12, 0.4, {}],
      ['face', 1.36, 1.1, 0.36, { color: OAK }],
    ]);
    // Skizzen auf dem Zeichenbrett (Neigung aus dem Blender-Modell gemessen)
    const n = new THREE.Vector3(-0.965, 0.262, 0);
    const up = new THREE.Vector3(0.262, 0.965, 0);
    kit.base.makeBasis(new THREE.Vector3(0, 0, 1), up, n).setPosition(new THREE.Vector3(2.945, 0.2, 0.9).addScaledVector(n, 0.012));
    const pin = (name, w, x, y, rz) => {
      const h = kit.print(name, w, [x, y, 0.003], { r: [0, 0, rz] });
      for (const s of [-1, 1]) kit.add('matte', box(0.045, 0.016, 0.001), '#d9b978', [x + s * w * 0.44 - Math.sin(rz) * h * 0.49, y + h * 0.49 + s * Math.sin(rz) * w * 0.44, 0.0045], { r: [0, 0, s * -0.7 + rz] });
    };
    kit.add('matte', new THREE.PlaneGeometry(0.66, 0.5), '#ddd0b6', [0, 0.02, 0.0015]);
    pin('stairs', 0.3, -0.12, 0.04, 0.02);
    pin('cats', 0.24, 0.2, 0.07, -0.07);
    pin('astronaut', 0.2, -0.44, 0.09, 0.08);
    pin('monsters', 0.19, 0.46, 0.0, -0.03);
    kit.add('gloss', box(0.5, 0.032, 0.002), '#c9a659', [0.02, -0.245, 0.004], { r: [0, 0, 0.04] });
    kit.add('matte', box(1.1, 0.02, 0.05), '#6b4327', [0, -0.335, 0.02]);
    ['#b5512f', '#2f5a52', '#c98a2e', '#22344a'].forEach((c, i) => kit.add('matte', rod([-0.3 + i * 0.11, -0.318, 0.03], [-0.17 + i * 0.12, -0.318, 0.034], 0.004), c, [0, 0, 0]));
    // Gelenklampe am Brett
    kit.at(2.98, 0.52, 0.42);
    kit.add('gloss', box(0.04, 0.06, 0.04), BLACK, [0, 0, 0]);
    kit.add('gloss', rod([0, 0.02, 0], [0.12, 0.42, -0.06], 0.007), BRASS, [0, 0, 0]);
    kit.add('gloss', rod([0.12, 0.42, -0.06], [-0.2, 0.56, 0.1], 0.007), BRASS, [0, 0, 0]);
    kit.add('gloss', ball(0.014, 8), BLACK, [0.12, 0.42, -0.06]);
    kit.add('gloss', lathe([[0.095, 0], [0.088, 0.035], [0.05, 0.085], [0.025, 0.12], [0, 0.12]], 22), '#2f5a52', [-0.2, 0.47, 0.1], { r: [0, 0, -0.35] });
    kit.add('glow', new THREE.CircleGeometry(0.086, 20).rotateX(Math.PI / 2), '#ffd9a0', [-0.197, 0.478, 0.1], { r: [0, 0, -0.35] });
    halos.push([2.76, 0.96, 0.52, 0.55, '#ffbe7a']);
    // Hocker
    kit.at(2.28, FLOOR, 0.98);
    kit.add('matte', cyl(0.17, 0.16, 0.035, 26), OAK, [0, 0.6, 0]);
    for (let i = 0; i < 4; i++) {
      const a = 0.6 + (i * Math.PI) / 2;
      kit.add('matte', rod([Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2], [Math.cos(a) * 0.1, 0.59, Math.sin(a) * 0.1], 0.011, 0.014), OAK, [0, 0, 0], { shade: 0.55 });
    }
    kit.add('matte', new THREE.TorusGeometry(0.165, 0.007, 5, 24).rotateX(Math.PI / 2), WALNUT, [0, 0.22, 0]);
    onFloor(2.28, 0.98, 0.14, 0.14, 0.5, 0.12);
    // Papierrollen im Korb
    kit.at(3.16, FLOOR, 1.76);
    kit.add('matte', new THREE.CylinderGeometry(0.13, 0.11, 0.34, 18, 6, true), (p) => (Math.sin(Math.atan2(p.z, p.x) * 18 + p.y * 90) > 0 ? '#a9814f' : '#8a6438'), [0, 0.17, 0]);
    [[0.02, 0.03, 0.62, 0.1], [-0.05, -0.02, 0.74, -0.14], [0.05, -0.05, 0.55, 0.18], [-0.01, 0.06, 0.68, -0.05]].forEach(([x, z, h, a]) => kit.add('matte', new THREE.CylinderGeometry(0.022, 0.022, h, 12, 1, true).rotateZ(a), '#e6dcc6', [x, h / 2 + 0.02, z]));
    onFloor(3.16, 1.76, 0.11, 0.11, 0.6);
    // Filmkamera auf dem Stativ
    kit.at(2.72, FLOOR, 1.86, -2.2);
    const H = 1.12;
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      kit.add('matte', rod([Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3], [Math.sin(a) * 0.17, 0.52, Math.cos(a) * 0.17], 0.011), BLACK, [0, 0, 0]);
      kit.add('gloss', rod([Math.sin(a) * 0.18, 0.48, Math.cos(a) * 0.18], [Math.sin(a) * 0.035, H, Math.cos(a) * 0.035], 0.016), '#5b5650', [0, 0, 0]);
    }
    kit.add('gloss', cyl(0.05, 0.04, 0.06), BLACK, [0, H + 0.02, 0]);
    kit.add('matte', rod([0, H + 0.03, -0.03], [0.05, H - 0.06, -0.34], 0.007), BLACK, [0, 0, 0]);
    kit.add('matte', soft(0.12, 0.15, 0.26, 0.012), '#2c2927', [0, H + 0.13, 0]);
    kit.add('matte', cyl(0.085, 0.085, 0.05, 24).rotateZ(Math.PI / 2), '#23201e', [0, H + 0.28, -0.05]);
    kit.add('matte', cyl(0.07, 0.07, 0.05, 24).rotateZ(Math.PI / 2), '#23201e', [0, H + 0.265, 0.09]);
    kit.add('gloss', cyl(0.04, 0.045, 0.12, 20).rotateX(Math.PI / 2), '#1a1918', [0, H + 0.13, 0.18]);
    kit.add('matte', box(0.15, 0.11, 0.06), '#1a1918', [0, H + 0.13, 0.26]);
    kit.add('gloss', cyl(0.036, 0.036, 0.002, 20).rotateX(Math.PI / 2), '#3b4f6b', [0, H + 0.13, 0.291]);
    kit.add('gloss', box(0.1, 0.07, 0.012), '#1a1918', [0.12, H + 0.2, -0.02], { r: [0, 0.4, 0] });
    onFloor(2.72, 1.86, 0.2, 0.2, 0.35, 0.16);
    // Softbox in der Ecke neben dem Regal: grosse, weiche Fläche
    kit.at(2.92, FLOOR, -0.36, -0.95);
    for (let i = 0; i < 3; i++) {
      const a = 0.5 + (i * Math.PI * 2) / 3;
      kit.add('matte', rod([Math.sin(a) * 0.3, 0.01, Math.cos(a) * 0.3], [0, 0.34, 0], 0.008), BLACK, [0, 0, 0]);
    }
    kit.add('gloss', cyl(0.011, 0.014, 1.3), '#55504a', [0, 0.72, 0]);
    const head = [0, 1.44, 0.02];
    const back = new THREE.CylinderGeometry(0.42, 0.08, 0.26, 4, 1, true).rotateY(Math.PI / 4).rotateX(Math.PI / 2).scale(0.82, 1.12, 1);
    kit.add('matte', back, '#1b1a19', [0, head[1], 0.13], { r: [0.1, 0, 0] });
    kit.add('matte', box(0.1, 0.12, 0.18), BLACK, [0, head[1], -0.06], { r: [0.1, 0, 0] });
    kit.add('glow', sheet(8, 8, (u, v) => [(u - 0.5) * 0.48, (v - 0.5) * 0.66, 0.012 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI)]), (p) => new THREE.Color('#ffd7a6').multiplyScalar(1.02 - 1.7 * (p.x * p.x + p.y * p.y * 0.7)), [0, head[1] - 0.027, 0.272], { r: [0.1, 0, 0] });
    halos.push([2.5, 0.68, -0.06, 1.2, '#ffd0a0']); // vor der Fläche, sonst schneidet sie den Schein ab
    onFloor(2.92, -0.36, 0.2, 0.2, 0.35, 0.16);
  }, 'room-right');

  // ---------- Lichterkette: läuft unter der Decke der Rückwand und um die Ecke zum Zeichentisch ----------
  make((kit) => {
    const path = [[-0.55, 1.62, BACK - 0.03], [0.55, 1.6, BACK - 0.03], [1.6, 1.66, BACK - 0.03], [2.6, 1.64, BACK - 0.03], [RIGHT - 0.03, 1.66, BACK - 0.08], [RIGHT - 0.03, 1.62, 1.6], [RIGHT - 0.03, 1.66, 0.6], [RIGHT - 0.03, 1.62, -0.3]];
    for (let i = 0; i < path.length - 1; i++) {
      const a = new THREE.Vector3(...path[i]);
      const b = new THREE.Vector3(...path[i + 1]);
      const sag = 0.1 + r() * 0.05;
      const q = (t) => a.clone().lerp(b, t).setY(a.y + (b.y - a.y) * t - 4 * sag * t * (1 - t));
      kit.add('matte', tube(Array.from({ length: 7 }, (_, k) => q(k / 6).toArray()), 0.0025, 14, 4), '#2a2019', [0, 0, 0]);
      const n = Math.round(a.distanceTo(b) / 0.17);
      for (let k = 0; k < n; k++) {
        const p = q((k + 0.5) / n);
        kit.add('matte', cyl(0.007, 0.007, 0.018, 6), '#2a2019', [p.x, p.y - 0.01, p.z]);
        kit.add('glow', new THREE.SphereGeometry(0.0135, 8, 6).scale(1, 1.35, 1), '#ffc67a', [p.x, p.y - 0.034, p.z]);
        halos.push([p.x, p.y - 0.034, p.z, 0.13, '#ff9c45']);
      }
    }
  }, 'room-string');

  // ---------- Hopes Kratzbaum: nur am Handy, dort steht rechts vom Tisch eine Lücke (Hopes Versteck in der Quest) ----------
  const tree = make((kit) => {
    kit.at(0.94, FLOOR, 0.02);
    const plush = '#b9a184';
    const sisal = (p) => (Math.sin(p.y * 330) > 0 ? '#c9ab78' : '#a5865a');
    kit.add('matte', soft(0.46, 0.05, 0.4, 0.02), plush, [0, 0.025, 0], { shade: 0.7 });
    kit.add('matte', new THREE.CylinderGeometry(0.042, 0.042, 0.6, 12, 60), sisal, [0.06, 0.34, 0.05], { shade: 0.6 });
    kit.add('matte', new THREE.CylinderGeometry(0.042, 0.042, 0.78, 12, 74), sisal, [0.12, 0.43, -0.11], { shade: 0.6 });
    kit.add('matte', soft(0.36, 0.045, 0.32, 0.02), plush, [-0.03, 0.645, 0.05]);
    // Körbchen oben
    kit.add('matte', lathe([[0, 0], [0.15, 0], [0.19, 0.03], [0.2, 0.085], [0.18, 0.1], [0.165, 0.085], [0.15, 0.035], [0, 0.03]], 24), (p) => (p.y > 0.028 && Math.hypot(p.x, p.z) < 0.17 ? '#e6dac2' : plush), [0.12, 0.81, -0.11]);
    kit.add('matte', rod([0.02, 0.62, 0.18], [0.02, 0.45, 0.19], 0.0015), CREAM, [0, 0, 0]);
    kit.add('matte', ball(0.026, 12), '#b5512f', [0.02, 0.43, 0.19]);
    onFloor(0.94, 0.02, 0.23, 0.2, 0.7, 0.1);
  }, 'room-cattree');

  // ---------- Schallplatte: eigenes kleines Gitter, weil sie sich dreht ----------
  const disc = createKit(RECTS, ATLAS);
  disc.add('matte', cyl(0.142, 0.142, 0.003, 40), '#141211', [0, 0, 0]);
  for (const R of [0.128, 0.105, 0.082]) disc.add('matte', new THREE.RingGeometry(R, R + 0.0016, 40).rotateX(-Math.PI / 2), '#3a3532', [0, 0.0018, 0]);
  disc.add('matte', cyl(0.047, 0.047, 0.0034, 24), (p) => (p.x > 0 ? '#c4603a' : '#e6b04e'), [0, 0, 0]);
  disc.add('gloss', cyl(0.004, 0.004, 0.014, 8), '#d8d1c2', [0, 0.006, 0]);
  const record = disc.build('room-record', texture, (mat) => roomLit(mat));
  record.position.set(0.105, FLOOR + 0.62 + 0.082, BACK - 0.24);
  g.add(record);

  // ---------- Leuchtkasten «REC» auf dem Sideboard ----------
  const { ctx, tex } = canvasTex(256, 96);
  ctx.fillStyle = '#2a0a06';
  ctx.fillRect(0, 0, 256, 96);
  ctx.fillStyle = '#ff5a3c';
  ctx.beginPath();
  ctx.arc(52, 48, 21, 0, 7);
  ctx.fill();
  ctx.font = '800 62px -apple-system, "Helvetica Neue", Arial, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('REC', 92, 52);
  const rec = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.075, 0.03), new THREE.MeshStandardMaterial({ color: '#241a17', emissive: '#ffffff', emissiveMap: tex, roughness: 0.6 }));
  rec.position.set(0.71, FLOOR + 0.62 + 0.0375, BACK - 0.2);
  rec.rotation.y = Math.PI + 0.12;
  g.add(rec);

  // ---------- Lichtspalt unter der Tür: im Flur brennt immer Licht ----------
  const hall = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.8).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vP; void main() { vP = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `varying vec2 vP; void main() {
      float x = smoothstep(0.0, 0.16, vP.x) * smoothstep(1.0, 0.84, vP.x);
      gl_FragColor = vec4(vec3(1.0, 0.66, 0.34) * x * (exp(-(1.0 - vP.y) * 60.0) * 0.9 + exp(-(1.0 - vP.y) * 7.0) * 0.12), 1.0); }`,
  }));
  hall.rotation.y = Math.PI;
  hall.position.set(-1.2, FLOOR + 0.0075, BACK - 0.06 - 0.4);
  g.add(hall);

  // ---------- Lichtschein um alle Lampen: ein Gitter aus Flächen, die immer zur Kamera schauen ----------
  // (keine Punkte: die verschwinden auf manchen Handys, sobald ihre Mitte aus dem Bild ist)
  const quad = new THREE.PlaneGeometry(1, 1);
  const hg = new THREE.InstancedBufferGeometry();
  hg.index = quad.index;
  hg.setAttribute('position', quad.attributes.position);
  hg.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(halos.flatMap((h) => h.slice(0, 4))), 4)); // Ort, Grösse
  hg.setAttribute('aCol', new THREE.InstancedBufferAttribute(new Float32Array(halos.flatMap((h) => new THREE.Color(h[4]).toArray())), 3));
  hg.instanceCount = halos.length;
  const glowDots = new THREE.Mesh(hg, new THREE.ShaderMaterial({
    uniforms: { uRoomK: ROOM_U.uRoomK },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `attribute vec4 aAt; attribute vec3 aCol; varying vec3 vC; varying vec2 vP;
      void main() { vC = aCol; vP = position.xy * 2.0; vec4 mv = modelViewMatrix * vec4(aAt.xyz, 1.0);
        mv.xy += position.xy * aAt.w; mv.z += 0.03; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `uniform float uRoomK; varying vec3 vC; varying vec2 vP;
      void main() { float d = length(vP); float a = max(0.0, exp(-d * d * 5.0) - 0.0067);
        gl_FragColor = vec4(vC * a * uRoomK * 0.2, 1.0); }`,
  }));
  glowDots.frustumCulled = false;
  glowDots.userData.fx = true;
  glowDots.renderOrder = 3;
  g.add(glowDots);

  g.traverse((m) => { if (m.isMesh) { m.raycast = () => {}; m.castShadow = m.receiveShadow = false; } });
  return {
    group: g,
    contacts,
    /** level: 0 = Lampen aus … 1 = Abend; mobile: Handy-Layout */
    update(dt, level, mobile) {
      ROOM_U.uRoomK.value = level;
      glowDots.visible = level > 0.02;
      tree.visible = mobile;
      rec.material.emissiveIntensity = 0.12 + 0.8 * level;
      if (!calm.matches) record.rotation.y -= dt * 3.49; // 33⅓ Umdrehungen pro Minute
    },
  };
}
