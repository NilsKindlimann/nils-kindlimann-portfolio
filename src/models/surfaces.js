// Oberflächen aus dem Code (keine Downloads): Fischgrät-Parkett für den Boden, feiner Putz für die Wände, Sockelleiste.
// ?room=0 schaltet alle Raum-Details aus (zum Vergleichen und Messen).
import * as THREE from 'three';
import { rng } from './util.js';

export const DETAIL = new URLSearchParams(location.search).get('room') !== '0';

const canvas = (s) => {
  const c = document.createElement('canvas');
  c.width = c.height = s;
  return c;
};
const texture = (src, srgb) => {
  const t = new THREE.CanvasTexture(src);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};

// Höhenbild → Normalen (kachelt an den Rändern)
function normalsOf(h, s, strength) {
  const c = canvas(s);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(s, s);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const i = y * s + x;
    const dx = (h[y * s + ((x + 1) % s)] - h[y * s + ((x + s - 1) % s)]) * strength;
    const dy = (h[((y + 1) % s) * s + x] - h[((y + s - 1) % s) * s + x]) * strength;
    const l = 127 / Math.hypot(dx, dy, 1);
    img.data[i * 4] = 128 - dx * l;
    img.data[i * 4 + 1] = 128 + dy * l;
    img.data[i * 4 + 2] = 128 + l;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

// UV in Metern statt 0…1: so passt dieselbe Textur auf jede Wand, egal wie gross
export function metricUV(geo, w, h, tile, turn = 0) {
  const uv = geo.attributes.uv;
  const c = Math.cos(turn) / tile;
  const s = Math.sin(turn) / tile;
  for (let i = 0; i < uv.count; i++) {
    const x = (uv.getX(i) - 0.5) * w;
    const y = (uv.getY(i) - 0.5) * h;
    uv.setXY(i, x * c - y * s, x * s + y * c);
  }
  return geo;
}

// ---------- Wand: gerollter Putz, kaum sichtbar, fängt aber das Streiflicht der Lampe ----------
export const WALL_TILE = 0.7;
let wall = null;
export function wallMaterial(color) {
  if (!DETAIL) return new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
  if (wall) return wall;
  const S = 256;
  const h = new Float32Array(S * S);
  const r = rng(11);
  // kachelndes Rauschen in drei Grössen
  for (const [n, a] of [[6, 0.5], [48, 0.45], [110, 0.5]]) {
    const g = Float32Array.from({ length: n * n }, () => r());
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = (x / S) * n;
      const v = (y / S) * n;
      const x0 = Math.floor(u);
      const y0 = Math.floor(v);
      let fx = u - x0;
      let fy = v - y0;
      fx = fx * fx * (3 - 2 * fx);
      fy = fy * fy * (3 - 2 * fy);
      const x1 = (x0 + 1) % n;
      const y1 = (y0 + 1) % n;
      h[y * S + x] += a * ((g[y0 * n + x0] * (1 - fx) + g[y0 * n + x1] * fx) * (1 - fy) + (g[y1 * n + x0] * (1 - fx) + g[y1 * n + x1] * fx) * fy);
    }
  }
  wall = new THREE.MeshStandardMaterial({ color, roughness: 0.92, normalMap: texture(normalsOf(h, S, 1.1)), normalScale: new THREE.Vector2(0.15, 0.15), dithering: true });
  return wall;
}

// ---------- Boden: Fischgrät-Parkett ----------
// Stäbe 7 × 49 cm. Das Muster wiederholt sich nach 2 Stablängen; die Textur trägt zwei Wiederholungen je Richtung.
export const FLOOR_TILE = 1.96;
export function floorMaterial(color, lite) {
  if (!DETAIL) return new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
  const S = lite ? 512 : 1024;
  const N = 7;
  const M = 4 * N; // Raster: 28 × 28 Stabbreiten
  const w = S / M;
  const c = canvas(S);
  const ctx = c.getContext('2d');
  const r = rng(23);
  const base = new THREE.Color(color).convertLinearToSRGB();
  const height = canvas(S);
  const hx = height.getContext('2d', { willReadFrequently: true });
  const stave = (x, y, len, vertical) => {
    // gleiche Zufallswerte für alle Kopien über den Rand
    const l = 0.82 + r() * 0.4;
    const warm = (r() - 0.5) * 0.06;
    const grain = Array.from({ length: 7 }, () => [r(), r(), r()]);
    const tone = 0.86 + r() * 0.14;
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      const px = x + ox;
      const py = y + oy;
      if (px > S || py > S || px + (vertical ? w : len) < 0 || py + (vertical ? len : w) < 0) continue;
      for (const k of [ctx, hx]) {
        k.save();
        k.translate(px, py);
        if (vertical) k.transform(0, 1, 1, 0, 0, 0); // Stab hochkant: Achsen tauschen
        k.beginPath();
        k.rect(0, 0, len, w);
        k.clip();
      }
      ctx.fillStyle = `rgb(${[base.r + warm, base.g, base.b - warm].map((v) => Math.round(255 * Math.min(1, Math.max(0, v * l)))).join(',')})`;
      ctx.fillRect(0, 0, len, w);
      for (const [a, b, d] of grain) { // Maserung längs
        ctx.strokeStyle = d > 0.35 ? `rgba(30,14,6,${0.1 + d * 0.16})` : 'rgba(255,205,150,.09)';
        ctx.lineWidth = (0.02 + a * 0.05) * w;
        ctx.beginPath();
        ctx.moveTo(-2, b * w);
        ctx.bezierCurveTo(len * 0.3, (b + (a - 0.5) * 0.3) * w, len * 0.7, (b - (d - 0.5) * 0.3) * w, len + 2, (b + (d - 0.5) * 0.12) * w);
        ctx.stroke();
      }
      const e = Math.max(1, w * 0.035); // Fuge
      ctx.strokeStyle = 'rgba(18,8,3,.6)';
      ctx.lineWidth = e;
      ctx.strokeRect(0, 0, len, w);
      hx.fillStyle = `rgb(0,${Math.round(255 * tone)},0)`; // Grün = Höhe des Stabs
      hx.fillRect(0, 0, len, w);
      hx.strokeStyle = '#000';
      hx.lineWidth = e;
      hx.strokeRect(0, 0, len, w);
      ctx.restore();
      hx.restore();
    }
  };
  for (let col = 0; col < 2; col++) for (let j = 0; j < M; j++) {
    stave(((j + col * 2 * N) % M) * w, j * w, N * w, false);
    stave(((j + col * 2 * N) % M) * w, ((j - 2 * N + 1 + M) % M) * w, N * w, true);
  }
  const map = texture(c, true);
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.62 });
  if (!lite) {
    const px = hx.getImageData(0, 0, S, S).data;
    const h = new Float32Array(S * S);
    for (let i = 0; i < h.length; i++) h[i] = px[i * 4 + 1] / 255;
    m.normalMap = texture(normalsOf(h, S, 0.8));
    m.normalScale.setScalar(0.5);
  }
  return m;
}

// ---------- Sockelleiste mit gerundeter Oberkante; Länge entlang X, Rückseite an z = 0 ----------
export function skirting(len, material) {
  const H = 0.095;
  const D = 0.016;
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(D, 0);
  s.lineTo(D, H - 0.022);
  s.quadraticCurveTo(D, H - 0.014, D * 0.62, H - 0.012);
  s.quadraticCurveTo(D * 0.6, H, 0, H);
  const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false, curveSegments: 5 });
  g.translate(0, 0, -len / 2).rotateY(-Math.PI / 2); // Profil-x zeigt danach nach +z
  return new THREE.Mesh(g, material);
}
