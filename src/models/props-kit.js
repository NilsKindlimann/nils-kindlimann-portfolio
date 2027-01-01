// Kleinteile in Schrank, Schublade und Regal: ein einziges Material, das je Teil etwas anderes ist (Leinen, Leder, Wolle,
// Karton, Blech, Papier …). Das Attribut aSurf sagt pro Eckpunkt, welche Zeile aus SURF gilt; Struktur, Rauheit und Metall
// kommen aus den gescannten Schichten (surface-detail.js). So bleibt ein ganzes Fach ein einziger Zeichenaufruf.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Name: [Schicht, Kachel in m, Relief, Rauheit ±, Helligkeit ±, Rauheit, Metall, quer]
export const SURF = {
  cloth: ['linen', 0.13, 1.5, 0.3, 1.5, 0.86, 0, 0], // Buchleinen
  hide: ['leather', 0.1, 1.6, 0.9, 1.3, 0.5, 0, 0], // Einband aus Leder
  leaves: ['brushed', 0.07, 1.6, 0.2, 2.6, 0.92, 0, 1], // Buchschnitt, Blätter stehen
  leavesFlat: ['brushed', 0.07, 1.6, 0.2, 2.6, 0.92, 0, 0], // … und liegen
  board: ['paper', 0.16, 1.3, 0.35, 1.8, 0.84, 0, 0], // Karton, Überzugpapier
  kraft: ['paper', 0.2, 1.6, 0.35, 3, 0.9, 0, 0],
  print: ['paper', 0.3, 0.35, 0.2, 0.5, 0.58, 0, 0], // bedruckt, leicht gestrichen
  wool: ['linen', 0.34, 2.6, 0.1, 2.2, 0.96, 0, 0],
  tin: ['brushed', 0.1, 0.35, 0.6, 0.5, 0.34, 0.85, 0],
  enamel: ['speckle', 0.3, 0.25, 0.7, 0.3, 0.38, 0, 0],
  brass: ['brushed', 0.09, 0.3, 0.7, 0.6, 0.36, 0.85, 0],
  glaze: ['speckle', 0.2, 0.4, 0.5, 2, 0.24, 0, 0],
  leaf: ['leather', 0.07, 0.5, 0.5, 1.2, 0.48, 0, 0],
  timber: ['wood', 0.35, 0.5, 0.6, 1, 0.5, 0, 0],
};
const ID = Object.fromEntries(Object.keys(SURF).map((k, i) => [k, i]));

// ---------- Etiketten: ein kleines Blatt, graue und helle Drucke, die Eckpunktfarbe tönt sie ----------
// Felder in Pixeln von 512 [x, y, Breite, Höhe]. Ohne Worte: nur Linien und Zeichen.
const SHEET = { blank: [2, 2, 12, 12], band: [0, 32, 512, 74], carton: [0, 112, 200, 200], film: [208, 112, 220, 60], card: [208, 180, 150, 84], lid: [208, 272, 150, 150], tape: [370, 180, 60, 120] };
let sheet = null;
function labels() {
  if (sheet) return sheet;
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, 512, 512);
  const at = (k, f) => { const [x, y, w, h] = SHEET[k]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); f(w, h); g.restore(); };
  const rect = (col, ...a) => { g.fillStyle = col; g.fillRect(...a); };
  const fish = (x, y, s, col) => {
    g.fillStyle = col;
    g.beginPath(); g.ellipse(x, y, 13 * s, 6.5 * s, 0, 0, 7); g.fill();
    g.beginPath(); g.moveTo(x + 10 * s, y); g.lineTo(x + 20 * s, y - 7 * s); g.lineTo(x + 17 * s, y); g.lineTo(x + 20 * s, y + 7 * s); g.fill();
  };
  const cat = (x, y, s, col) => {
    g.fillStyle = col;
    g.beginPath(); g.ellipse(x, y, 20 * s, 17 * s, 0, 0, 7); g.fill();
    for (const d of [-1, 1]) { g.beginPath(); g.moveTo(x + d * 19 * s, y - 2 * s); g.lineTo(x + d * 17 * s, y - 26 * s); g.lineTo(x + d * 4 * s, y - 14 * s); g.fill(); }
  };
  const lines = (x, y, w, n, step, col, t = 2) => { for (let i = 0; i < n; i++) rect(col, x, y + i * step, w * (i === n - 1 ? 0.55 : 0.86 + 0.14 * ((i * 7) % 3) / 2), t); };
  at('band', (w, h) => { // um die Dose: heller Streifen, Zeichen, Kleingedrucktes
    rect('#f4efe2', 0, 0, w, h); rect('#8f9a90', 0, 0, w, 15); rect('#8f9a90', 0, h - 9, w, 9); rect('#c9a65a', 0, 17, w, 2);
    for (let i = 0; i < 2; i++) { const x = i * 256; cat(x + 46, 45, 0.85, '#4b544d'); fish(x + 98, 44, 1, '#b0793f'); lines(x + 136, 27, 84, 6, 6, '#8b8a80', 1.6); }
  });
  at('carton', (w, h) => {
    rect('#f1ebdc', 0, 0, w, h); rect('#8f9a90', 0, 0, w, 46); rect('#c9a65a', 0, 49, w, 3);
    cat(w / 2, 104, 1.7, '#4b544d'); fish(w / 2 - 6, 154, 1.5, '#b0793f'); lines(34, 176, 130, 3, 7, '#8b8a80');
  });
  at('film', (w, h) => { // Stirnseite einer Planfilm-Schachtel
    rect('#efe9da', 0, 0, w, h); rect('#3a3632', 0, 0, 52, h); for (let i = 0; i < 4; i++) rect('#efe9da', 9, 9 + i * 12, 34 - i * 6, 5);
    lines(64, 12, 92, 4, 11, '#5d574d', 3); for (let i = 0; i < 16; i++) rect('#2c2926', 168 + i * 2.8, 12, i % 3 ? 1.2 : 2.1, 34);
  });
  at('card', (w, h) => { // Schildchen, von Hand beschriftet
    rect('#f0e8d5', 0, 0, w, h); for (let i = 1; i < 5; i++) rect('#c7bda4', 8, 6 + i * 15, w - 16, 1);
    g.strokeStyle = '#3b4250'; g.lineWidth = 2.2;
    for (const [y, n] of [[32, 11], [62, 7]]) { g.beginPath(); g.moveTo(14, y); for (let i = 1; i <= n * 4; i++) g.lineTo(14 + i * 2.7, y - Math.abs(Math.sin(i * 1.9 + y)) * (i % 5 ? 6 : 13)); g.stroke(); }
  });
  at('lid', (w, h) => { // Deckel der runden Dose
    rect('#efe6d0', 0, 0, w, h); g.strokeStyle = '#9a8a68'; for (const [r, t] of [[66, 3], [60, 1], [40, 1]]) { g.lineWidth = t; g.beginPath(); g.arc(w / 2, h / 2, r, 0, 7); g.stroke(); } cat(w / 2, h / 2 + 4, 1.1, '#6a5d45');
  });
  at('tape', (w, h) => { rect('#e9d9b4', 0, 0, w, h); for (let i = 0; i < 40; i++) rect('rgba(140,110,60,.10)', 0, i * 3, w, 1); });
  sheet = new THREE.CanvasTexture(c);
  sheet.colorSpace = THREE.SRGBColorSpace;
  sheet.anisotropy = 4;
  return sheet;
}

/** Ein Material für alles aus diesem Baukasten. finish.js bzw. story-furniture.js hängen die Struktur an (addDetail, mixed) */
export function propsMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, map: labels(), roughness: 1, metalness: 1 });
  m.name = 'props-mixed';
  m.userData.mixed = true;
  return m;
}

/** Geometrie → ohne Index, Oberfläche und UV gesetzt. label = Feld auf dem Blatt: die vorhandenen UVs laufen darüber */
export function as(surf, geo, label = null) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const n = g.attributes.position.count;
  const [x, y, w, h] = SHEET[label ?? 'blank'];
  const uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const [u, v] = label ? [g.attributes.uv.getX(i), g.attributes.uv.getY(i)] : [0.5, 0.5];
    uv[i * 2] = (x + 1 + u * (w - 2)) / 512;
    uv[i * 2 + 1] = 1 - (y + 1 + (1 - v) * (h - 2)) / 512;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('aSurf', new THREE.BufferAttribute(new Float32Array(n).fill(ID[surf]), 1));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'aSurf'].includes(k)) g.deleteAttribute(k);
  return g;
}

// ---------- Formen (Ursprung: Mitte der Standfläche) ----------
/** Kiste mit gebrochenen Kanten */
export const block = (w, h, d, r = 0.0015) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)).translate(0, h / 2, 0);
export const face = (w, h) => new THREE.PlaneGeometry(w, h);
export const turned = (pts, seg = 32) => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), seg);

/** Weiche Lage Stoff: rundum gerollte Kante, oben leicht gewellt; stripe(u) färbt Streifen (u = 0…1 der Breite nach) */
export function layer(w, h, d, seed = 0) {
  const r = h * 0.48;
  const g = new THREE.BoxGeometry(w, h, d, 20, 4, 12);
  const p = g.attributes.position;
  const nn = g.attributes.normal;
  const v = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    c.set(THREE.MathUtils.clamp(v.x, -w / 2 + r, w / 2 - r), THREE.MathUtils.clamp(v.y, -h / 2 + r, h / 2 - r), THREE.MathUtils.clamp(v.z, -d / 2 + r, d / 2 - r));
    v.sub(c).normalize();
    nn.setXYZ(i, v.x, v.y, v.z);
    const wave = Math.sin(c.x * 31 + seed * 2.1) * Math.sin(c.z * 23 + seed) * 0.0013;
    p.setXYZ(i, c.x + v.x * (r + wave), c.y + v.y * r + wave, c.z + v.z * (r + Math.sin(c.x * 26 + seed * 3.3) * 0.0016));
  }
  return g.translate(0, h / 2, 0);
}

/** Konservendose mit gefalzten Rändern, Rillen im Deckel und Lasche: Liste von [Oberfläche, Geometrie, Farbe, Etikett] */
export function can(r, h, color) {
  const rim = (y) => [[r - 0.0022, y], [r + 0.0004, y + 0.0003], [r + 0.0011, y + 0.0013], [r + 0.0004, y + 0.0024], [r - 0.0009, y + 0.0027]];
  const lid = [[0, h - 0.0021], [r * 0.5, h - 0.0021], [r * 0.52, h - 0.0016], [r * 0.56, h - 0.0016], [r * 0.58, h - 0.0024], [r * 0.84, h - 0.0024], [r * 0.9, h - 0.0026], [r - 0.0022, h - 0.0003]];
  return [
    ['tin', turned([...rim(0)]), '#b9b5ab'],
    ['tin', turned([...rim(h - 0.0027), [r - 0.0019, h - 0.0006], ...lid.reverse()]), '#c4c0b6'],
    ['print', new THREE.CylinderGeometry(r - 0.0007, r - 0.0007, h - 0.0052, 32, 1, true).translate(0, h / 2, 0), color, 'band'],
    ['tin', new THREE.TorusGeometry(0.0062, 0.0011, 6, 16).rotateX(Math.PI / 2).scale(1, 0.8, 1.25).translate(0, h - 0.0008, r * 0.34), '#d0ccc2'],
  ];
}
/** Schachtel mit übergestülptem Deckel; front = Etikett vorn */
export function carton(w, h, d, color, { surf = 'board', lid = Math.min(h * 0.45, 0.034), front = null, tint = '#ffffff' } = {}) {
  const t = 0.0016;
  const out = [[surf, block(w - 2 * t, h - 0.001, d - 2 * t), color], [surf, block(w, lid, d).translate(0, h - lid, 0), color]];
  if (front) {
    const [fw, fh, field, y = (h - lid) / 2] = front;
    out.push(['print', face(fw, fh).translate(0, y, d / 2 + (y > h - lid ? 0.0004 : 0.0004 - t)), tint, field]);
  }
  return out;
}
