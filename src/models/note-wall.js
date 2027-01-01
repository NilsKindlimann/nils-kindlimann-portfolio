// Objekt 'notewall': Korkbrett mit bis zu 24 Zetteln, die sich umhängen lassen (Bedienung: src/note-drag.js).
//
// Alle Zettel sind EIN Mesh mit einem Atlas (ein Zeichenaufruf). Pro Zettel stecken darin, von hinten nach vorne:
// Kontaktschatten, weicher Schatten, gebogenes Papier, Schatten der Nadel, Nadel oder Klebestreifen.
// Das Mesh schreibt keine Tiefe, die Reihenfolge der Dreiecke entscheidet: so liegt ein Zettel samt Wölbung und Schatten
// immer sauber auf dem darunter, ohne Durchstechen und ohne Flimmern.
import * as THREE from 'three';
import { PAPER, renderNote } from './notes.js';
import { tr } from '../i18n.js';
import { BH, BW, COLS, FRAME, ROWS, SLOTS, WN, arrange, clampPose, clearPoses, keysOf, loadPoses, savePoses, seeded } from '../note-layout.js';

const CORK = 0.011; // Vorderseite des Korks
const RIM = 0.021; // Vorderseite des Rahmens
const N = 7; // Unterteilung des Papiers
const PIN_Y = WN * 0.4; // Nadel sitzt oben auf dem Zettel; um sie pendelt er beim Tragen
const PIN_COLORS = ['#c8372d', '#f1ece2', '#2b5f9e', '#d9a441'];

// ---------- Texturen ----------
function corkTexture(lite) {
  const c = document.createElement('canvas');
  c.width = lite ? 512 : 1024;
  c.height = Math.round((c.width * BH) / BW);
  const x = c.getContext('2d');
  const k = c.width / 1024;
  const rnd = seeded('kork');
  x.fillStyle = '#b48756';
  x.fillRect(0, 0, c.width, c.height);
  // Körner: unregelmässige Vielecke in vielen Brauntönen, dazwischen dunkle Poren
  const grain = (n, rMin, rMax, colors, a) => {
    for (let i = 0; i < n; i++) {
      const r = (rMin + rnd() ** 2 * (rMax - rMin)) * k;
      const px = rnd() * c.width;
      const py = rnd() * c.height;
      const m = 5 + Math.floor(rnd() * 3);
      const turn = rnd() * 6.28;
      x.globalAlpha = a * (0.45 + rnd() * 0.55);
      x.fillStyle = colors[Math.floor(rnd() * colors.length)];
      x.beginPath();
      for (let j = 0; j < m; j++) {
        const w = turn + (j / m) * 6.28;
        const q = r * (0.65 + rnd() * 0.5);
        x.lineTo(px + Math.cos(w) * q, py + Math.sin(w) * q * 0.85);
      }
      x.fill();
    }
  };
  grain(lite ? 2600 : 5200, 4, 13, ['#c59a68', '#a97a4a', '#bd8f5c', '#cfa777', '#b0824f', '#9d7042'], 0.55);
  grain(lite ? 900 : 2600, 1.5, 4.5, ['#7a5029', '#8b5f36', '#dcb98c', '#6a4322'], 0.5);
  grain(lite ? 250 : 700, 1, 3, ['#4a2d16'], 0.6);
  x.globalAlpha = 1;
  // Der Rahmen steht vor: am Rand wird der Kork weich dunkler
  const f = (FRAME / BW) * c.width;
  for (const [x0, y0, x1, y1] of [[0, 0, 1, 0], [c.width, 0, -1, 0], [0, 0, 0, 1], [0, c.height, 0, -1]]) {
    const g = x.createLinearGradient(x0, y0, x0 + x1 * f * 2.1, y0 + y1 * f * 2.1);
    g.addColorStop(0.4, 'rgba(40,20,6,.55)');
    g.addColorStop(0.62, 'rgba(40,20,6,.16)');
    g.addColorStop(1, 'rgba(40,20,6,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, c.width, c.height);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Vier Leisten auf Gehrung, Maserung läuft überall der Länge nach
function frameMesh() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 64;
  const x = c.getContext('2d');
  const rnd = seeded('holz');
  x.fillStyle = '#6b4a30';
  x.fillRect(0, 0, 512, 64);
  for (let i = 0; i < 90; i++) {
    x.strokeStyle = rnd() < 0.6 ? `rgba(48,28,14,${0.08 + rnd() * 0.22})` : `rgba(168,120,78,${0.06 + rnd() * 0.14})`;
    x.lineWidth = 0.5 + rnd() * 1.6;
    const y = rnd() * 64;
    x.beginPath();
    x.moveTo(0, y);
    x.bezierCurveTo(170, y + rnd() * 6 - 3, 340, y + rnd() * 6 - 3, 512, y);
    x.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1 / 0.42, 1 / 0.05);
  // Querschnitt der Leiste von aussen nach innen: [Abstand vom Rand, Höhe], Kanten leicht gerundet, innen eine kleine Stufe
  const cut = [[0, 0], [0, RIM - 0.003], [0.0008, RIM - 0.0009], [0.003, RIM], [FRAME - 0.0062, RIM], [FRAME - 0.0045, RIM - 0.0008],
    [FRAME - 0.0038, RIM - 0.0032], [FRAME - 0.0012, RIM - 0.0036], [FRAME, RIM - 0.0048], [FRAME, CORK - 0.001]];
  const p = [];
  const uv = [];
  for (const [len, turn, px, py] of [[BW, 0, 0, 0], [BW, Math.PI, 0, BH], [BH, Math.PI / 2, BW / 2, BH / 2], [BH, -Math.PI / 2, -BW / 2, BH / 2]]) {
    const [ct, st] = [Math.cos(turn), Math.sin(turn)];
    const put = (side, i, run) => { // Enden auf Gehrung: je weiter innen, desto kürzer
      const [d, z] = cut[i];
      const x = side * (len / 2 - d);
      p.push(px + x * ct - d * st, py + x * st + d * ct, z);
      uv.push(x + turn, run);
    };
    let run = 0;
    for (let i = 0; i + 1 < cut.length; i++) {
      const next = run + Math.hypot(cut[i + 1][0] - cut[i][0], cut[i + 1][1] - cut[i][1]);
      put(-1, i, run); put(1, i, run); put(1, i + 1, next);
      put(-1, i, run); put(1, i + 1, next); put(-1, i + 1, next);
      run = next;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.62 }));
  m.name = 'frame';
  return m;
}

// ---------- Feder ----------
// Eine gedämpfte Feder, halb-implizit in kleinen Schritten (bleibt auch bei 20 fps stabil)
function spring(o, k, vk, goal, w, z, dt) {
  const n = Math.ceil(dt / 0.008);
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    o[vk] += (w * w * (goal - o[k]) - 2 * z * w * o[vk]) * h;
    o[k] += o[vk] * h;
  }
}

export function createNoteWall() {
  const lite = new URLSearchParams(location.search).has('lite') || matchMedia('(pointer: coarse)').matches;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const TILE = lite ? 160 : 256;
  const g = new THREE.Group();

  const corkTex = corkTexture(lite);
  const corkBump = corkTex.clone(); // dasselbe Bild als Höhe: Werte, keine Farbe
  corkBump.colorSpace = THREE.NoColorSpace;
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(BW - FRAME, BH - FRAME, CORK),
    new THREE.MeshStandardMaterial({ map: corkTex, roughness: 1, ...(lite ? {} : { bumpMap: corkBump, bumpScale: 1.4 }) }),
  );
  // Die Textur ist fürs ganze Brett gezeichnet, der Kork beginnt erst unter der Leiste
  corkTex.repeat.set((BW - FRAME) / BW, (BH - FRAME) / BH);
  corkTex.offset.set(FRAME / 2 / BW, FRAME / 2 / BH);
  corkBump.repeat.copy(corkTex.repeat);
  corkBump.offset.copy(corkTex.offset);
  board.position.set(0, BH / 2, CORK / 2);
  board.name = 'board';
  g.add(board, frameMesh());

  // ---------- Atlas: oben die Zettel, unterste Reihe Schatten, Klebestreifen und Nadelfarben ----------
  const atlas = document.createElement('canvas');
  atlas.width = COLS * TILE;
  atlas.height = (ROWS + 1) * TILE;
  const ac = atlas.getContext('2d');
  const atlasTex = new THREE.CanvasTexture(atlas);
  atlasTex.colorSpace = THREE.SRGBColorSpace;
  atlasTex.anisotropy = lite ? 4 : 8;
  const uvRect = (col, row, u, v, inset = 1.5) => { // u, v: 0…1 in der Kachel, v von oben
    const i = inset / TILE;
    return [(col + i + u * (1 - 2 * i)) / COLS, 1 - (row + i + v * (1 - 2 * i)) / (ROWS + 1)];
  };
  {
    const y = ROWS * TILE;
    // Schatten: weiches Quadrat, Rand der Kachel bleibt leer. shadowBlur statt filter (geht auch in Safari)
    [[0, 0.09], [1, 0.3]].forEach(([col, blur]) => {
      ac.save();
      ac.beginPath();
      ac.rect(col * TILE, y, TILE, TILE);
      ac.clip();
      ac.shadowColor = '#1a0d04';
      ac.shadowBlur = blur * TILE;
      ac.shadowOffsetX = 5000;
      const m = TILE * 0.19;
      ac.fillStyle = '#000';
      ac.fillRect(col * TILE + m - 5000, y + m, TILE - m * 2, TILE - m * 2);
      ac.restore();
    });
    // Klebestreifen: halb durchsichtig, gezackte Enden
    ac.fillStyle = 'rgba(244,232,200,.66)';
    ac.beginPath();
    const [tx, tw, th] = [2 * TILE + 6, TILE - 12, TILE * 0.36];
    for (let i = 0; i <= 8; i++) ac.lineTo(tx + (i % 2 ? 0 : 5), y + 4 + (th * i) / 8);
    for (let i = 8; i >= 0; i--) ac.lineTo(tx + tw - (i % 2 ? 0 : 5), y + 4 + (th * i) / 8);
    ac.fill();
    ac.fillStyle = 'rgba(255,255,255,.16)';
    ac.fillRect(tx + 8, y + 4 + th * 0.2, tw - 16, th * 0.12);
    PIN_COLORS.forEach((c, i) => { ac.fillStyle = c; ac.fillRect(3 * TILE + (i * TILE) / 4, y, TILE / 4, TILE); });
  }

  // ---------- Geometrie: gleicher Aufbau für jeden der 24 Zettel ----------
  const ball = new THREE.SphereGeometry(0.0046, lite ? 8 : 12, lite ? 6 : 9);
  ball.rotateX(Math.PI / 2);
  const bp = ball.attributes.position;
  const bn = ball.attributes.normal;
  const PV = (N + 1) ** 2;
  const OFF = { near: 0, far: 4, paper: 8, dot: 8 + PV, tape: 12 + PV, pin: 16 + PV };
  const VERTS = OFF.pin + bp.count;
  const pos = new Float32Array(SLOTS * VERTS * 3);
  const nor = new Float32Array(SLOTS * VERTS * 3);
  const uv = new Float32Array(SLOTS * VERTS * 2);
  const col = new Float32Array(SLOTS * VERTS * 4).fill(1);
  const one = []; // Dreiecke eines Zettels, in Zeichenreihenfolge
  const quad = (b) => one.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
  quad(OFF.near);
  quad(OFF.far);
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const a = OFF.paper + r * (N + 1) + c; // Reihe 0 = oben
    one.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2);
  }
  quad(OFF.dot);
  quad(OFF.tape);
  for (const i of ball.index.array) one.push(OFF.pin + i);
  const index = new Uint16Array(SLOTS * one.length);
  const geo = new THREE.BufferGeometry();
  const aPos = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
  const aNor = new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage);
  const aCol = new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage);
  const aUv = new THREE.BufferAttribute(uv, 2);
  const aIdx = new THREE.BufferAttribute(index, 1);
  geo.setAttribute('position', aPos);
  geo.setAttribute('normal', aNor);
  geo.setAttribute('uv', aUv);
  geo.setAttribute('color', aCol);
  geo.setIndex(aIdx);
  // feste Hülle: Zettel bewegen sich nur vor dem Brett
  geo.boundingBox = new THREE.Box3(new THREE.Vector3(-BW / 2, 0, 0), new THREE.Vector3(BW / 2, BH, RIM));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, BH / 2, 0), BW);
  const papers = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    map: atlasTex, roughness: 0.85, emissive: '#ffffff', emissiveMap: atlasTex, emissiveIntensity: 0.2,
    vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
  }));
  papers.name = 'papers';
  papers.userData.noShadow = true;
  papers.userData.fx = true; // kein Umriss um jeden Zettel, das Brett reicht
  papers.raycast = () => {}; // getroffen wird das Brett; welcher Zettel es ist, rechnet hit()
  g.add(papers);

  // ---------- Zustand pro Zettel ----------
  let items = [];
  let order = [];
  let custom = false;
  let empty = true;
  let saved = loadPoses();

  function make(note, i) {
    const key = keysOf(note)[0] ?? (note.text ? 'leer' : `x${i}`);
    const rnd = seeded(`${key}#`);
    return {
      key, note, i,
      x: 0, y: 0, r: 0, vx: 0, vy: 0, vr: 0, goal: null,
      s: 0, vs: 0, // Pendeln um die Nadel
      l: 0, vl: 0, lift: 0, // Abstand vom Brett (0 = klebt, 1 = in der Hand)
      c: 0, vc: 0, curl: 0.0045 + rnd() * 0.0055, // Wölbung unten
      bias: (rnd() < 0.5 ? -1 : 1) * (0.35 + rnd() * 0.5), // eine Ecke steht mehr ab
      p: 0, vp: 0, // Nadel: herausgezogen (> 0) oder nachgedrückt (< 0)
      pin: Math.floor(rnd() * PIN_COLORS.length), taped: rnd() < 0.36, tapeR: (rnd() - 0.5) * 0.14,
      tint: rnd(), warm: rnd(), wait: 0, held: false, hidden: false, live: true,
    };
  }

  function drawTile(o) {
    const { note, i } = o;
    ac.save();
    ac.beginPath();
    ac.rect((i % COLS) * TILE, Math.floor(i / COLS) * TILE, TILE, TILE);
    ac.clip();
    ac.translate((i % COLS) * TILE, Math.floor(i / COLS) * TILE);
    paintNote(ac, o, TILE);
    ac.restore();
  }

  const setUv = (v, a) => { uv[v * 2] = a[0]; uv[v * 2 + 1] = a[1]; };
  function writeUv(o) {
    const b = o.i * VERTS;
    const cx = o.i % COLS;
    const cy = Math.floor(o.i / COLS);
    const rect = (at, cc, rr, u1 = 1, v1 = 1) => [[0, v1], [u1, v1], [0, 0], [u1, 0]].forEach(([u, v], k) => setUv(b + at + k, uvRect(cc, rr, u, v)));
    rect(OFF.near, 0, ROWS);
    rect(OFF.far, 1, ROWS);
    rect(OFF.dot, 1, ROWS);
    rect(OFF.tape, 2, ROWS, 1, 0.38);
    for (let r = 0; r <= N; r++) for (let c = 0; c <= N; c++) setUv(b + OFF.paper + r * (N + 1) + c, uvRect(cx, cy, c / N, r / N));
    for (let k = 0; k < bp.count; k++) setUv(b + OFF.pin + k, uvRect(3, ROWS, (o.pin + 0.5) / 4, 0.5));
  }

  // Ecken, Wölbung und Schatten eines Zettels aus seinem Zustand
  function writeNote(o) {
    const b = o.i * VERTS;
    const put = (v, x, y, z) => { pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z; };
    const face = (v, x, y, z) => { nor[v * 3] = x; nor[v * 3 + 1] = y; nor[v * 3 + 2] = z; };
    if (o.hidden) { for (let v = 0; v < VERTS; v++) put(b + v, 0, BH / 2, CORK / 2); return; }
    const l = Math.max(0, o.l);
    const size = 1 + l * 0.035;
    const z0 = CORK + 0.0008 + l * 0.034;
    // Drehpunkt = Nadel: Ruhewinkel um die Mitte, das Pendeln um die Nadel
    const px = o.x - Math.sin(o.r) * PIN_Y;
    const py = o.y + Math.cos(o.r) * PIN_Y;
    const a = o.r + o.s;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const at = (v, x, y, z) => { // x, y relativ zur Zettelmitte
      const u = x * size;
      const w = (y - PIN_Y) * size;
      put(v, px + u * ca - w * sa, py + u * sa + w * ca, z);
    };
    const shade = (v0, k, dx, dy, alpha) => {
      const h = (WN / 2) * k;
      [[-h, -h], [h, -h], [-h, h], [h, h]].forEach(([x, y], n) => {
        at(b + v0 + n, x, y, CORK + 0.0004);
        pos[(b + v0 + n) * 3] += dx;
        pos[(b + v0 + n) * 3 + 1] += dy;
        face(b + v0 + n, 0, 0, 1);
        col[(b + v0 + n) * 4 + 3] = alpha;
      });
    };
    // Nah am Brett: schmaler, dunkler Kontaktschatten. Abgehoben: gross, weich und versetzt.
    const c = Math.max(0, o.c);
    shade(OFF.near, 1.62, 0.0012, -0.0016 - c * 0.12, 0.62 * Math.max(0, 1 - l * 1.6));
    shade(OFF.far, 1.72 + l * 0.34, 0.0022 + l * 0.011, -0.004 - c * 0.35 - l * 0.02, Math.min(0.62, 0.34 + l * 0.3));
    // Papier: oben fest, nach unten rollt es sich vom Brett weg, eine Ecke mehr als die andere
    for (let r = 0; r <= N; r++) {
      const t = r / N;
      const q = Math.max(0, (t - 0.28) / 0.72);
      for (let k = 0; k <= N; k++) {
        const u = (k / N) * 2 - 1;
        const v = b + OFF.paper + r * (N + 1) + k;
        const side = 1 + o.bias * u;
        const z = c * q * q * side;
        at(v, (u * WN) / 2, WN / 2 - t * WN + z * 0.35, z0 + z);
        // Normale aus den Ableitungen der Wölbung, für echtes Licht auf der Biegung
        const dy = -(c * 2 * q * side) / (0.72 * WN);
        const dx = (c * q * q * o.bias) / (WN / 2);
        const m = 1 / Math.hypot(dx, dy, 1);
        face(v, (-dx * ca + dy * sa) * m, (-dx * sa - dy * ca) * m, m);
      }
    }
    // Befestigung
    const dot = o.taped ? 0 : 0.011;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([x, y], n) => {
      at(b + OFF.dot + n, x * dot + (dot && 0.0022 + o.p * 0.4), PIN_Y + y * dot - (dot && 0.003 + o.p * 0.6), z0 + 0.0002);
      face(b + OFF.dot + n, 0, 0, 1);
      col[(b + OFF.dot + n) * 4 + 3] = 0.75;
      const cr = Math.cos(o.tapeR);
      const sr = Math.sin(o.tapeR);
      const tx = o.taped ? x * 0.02 : 0;
      const ty = o.taped ? y * 0.0072 : 0;
      at(b + OFF.tape + n, tx * cr - ty * sr, WN * 0.475 + tx * sr + ty * cr, z0 + 0.0004);
      face(b + OFF.tape + n, 0, 0, 1);
    });
    for (let k = 0; k < bp.count; k++) {
      const v = b + OFF.pin + k;
      const s = o.taped ? 0 : 1;
      at(v, bp.getX(k) * s, PIN_Y + bp.getY(k) * s, z0 + 0.0036 + o.p + bp.getZ(k) * s);
      face(v, bn.getX(k), bn.getY(k), bn.getZ(k));
      // Glanzpunkt der Kugel, oben links
      const shine = Math.max(0, bn.getX(k) * -0.42 + bn.getY(k) * 0.5 + bn.getZ(k) * 0.757) ** 14;
      const w = 0.72 + 0.28 * bn.getZ(k) + shine * 2.2;
      col[v * 4] = col[v * 4 + 1] = col[v * 4 + 2] = w;
    }
  }
  function flush() { aPos.needsUpdate = aNor.needsUpdate = aCol.needsUpdate = true; }
  function reorder() {
    let k = 0;
    for (const i of order) for (const v of one) index[k++] = i * VERTS + v;
    aIdx.needsUpdate = true;
    geo.setDrawRange(0, k);
  }

  const snap = (o, p) => { Object.assign(o, p); o.vx = o.vy = o.vr = 0; o.goal = { ...p }; };

  // Liste setzen (neueste zuerst). hideFirst: der neue Zettel fehlt, bis der fliegende ankommt.
  g.userData.setNotes = (list, { hideFirst = false } = {}) => {
    empty = !list.length;
    const shown = empty ? [{ text: tr('notes.emptyWall') }] : list.slice(0, SLOTS);
    const old = new Map(items.map((o) => [o.key, o]));
    const plan = arrange(shown, saved);
    if (empty) plan.poses[0] = { x: 0, y: BH * 0.53, r: -0.035 };
    custom = plan.custom && !empty;
    order = plan.order;
    ac.clearRect(0, 0, atlas.width, ROWS * TILE);
    items = shown.map((note, i) => {
      const o = make(note, i);
      const was = old.get(o.key);
      // schon da: weiter von dort, wo er gerade hängt
      if (was) for (const k of ['x', 'y', 'r', 'vx', 'vy', 'vr', 's', 'vs', 'l', 'vl', 'c', 'vc', 'p', 'vp']) o[k] = was[k];
      else { snap(o, plan.poses[i]); o.c = o.curl; }
      o.goal = plan.poses[i];
      o.hidden = hideFirst && i === 0;
      drawTile(o);
      writeUv(o);
      writeNote(o);
      return o;
    });
    atlasTex.needsUpdate = true;
    aUv.needsUpdate = true;
    reorder();
    flush();
  };
  // Der fliegende Zettel ist angekommen: Nadel hinein, Papier federt nach
  g.userData.land = () => {
    const o = items[0];
    if (!o || empty || calm.matches) return;
    Object.assign(o, { p: 0.012, vp: -0.25, c: o.curl * 2.2, vs: 0.9, live: true });
  };
  // Weltlage von Zettel i (Ziel für den Flug, Start beim Lesen)
  const _m = new THREE.Matrix4();
  g.userData.slotPose = (i) => {
    const o = items[i];
    const m = _m.compose(new THREE.Vector3(o.x, o.y, CORK + 0.003 + Math.max(0, o.l) * 0.034), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), o.r), new THREE.Vector3(1, 1, 1));
    papers.updateWorldMatrix(true, false);
    m.premultiply(papers.matrixWorld);
    const p = new THREE.Vector3();
    const q = new THREE.Quaternion();
    const sc = new THREE.Vector3();
    m.decompose(p, q, sc);
    return { p, q, size: sc.x * WN };
  };

  // ---------- Bedienung (src/note-drag.js) ----------
  const plane = new THREE.Plane();
  const _n = new THREE.Vector3();
  const _p = new THREE.Vector3();
  // Strahl → Brettkoordinaten, auf der Höhe l über dem Kork
  function at(ray, l = 0) {
    papers.updateWorldMatrix(true, false);
    _n.set(0, 0, 1).transformDirection(papers.matrixWorld);
    plane.setFromNormalAndCoplanarPoint(_n, _p.set(0, 0, CORK + l * 0.034).applyMatrix4(papers.matrixWorld));
    if (!ray.intersectPlane(plane, _p)) return null;
    papers.worldToLocal(_p);
    return { x: _p.x, y: _p.y };
  }
  g.userData.papers = {
    at,
    // oberster Zettel unter dem Strahl (-1 = keiner); pad: Toleranz für Finger
    hit(ray, pad = 0) {
      const p = at(ray);
      if (!p) return -1;
      for (let k = order.length - 1; k >= 0; k--) {
        const o = items[order[k]];
        if (o.hidden) continue;
        const dx = p.x - o.x;
        const dy = p.y - o.y;
        const h = WN / 2 + pad;
        if (Math.abs(dx * Math.cos(o.r) + dy * Math.sin(o.r)) < h && Math.abs(dy * Math.cos(o.r) - dx * Math.sin(o.r)) < h) return o.i;
      }
      return -1;
    },
    get list() { return items; },
    get empty() { return empty; },
    get custom() { return custom; },
    index: (key) => items.findIndex((o) => o.key === key),
    top(i) { order = [...order.filter((k) => k !== i), i]; reorder(); },
    raise(i, lift) { const o = items[i]; if (o && o.lift !== lift) { o.lift = lift; o.live = true; } },
    hide(i, on) { const o = items[i]; if (!o || o.hidden === on) return; o.hidden = on; o.live = true; },
    hold(i) { const o = items[i]; o.held = true; o.lift = 1; o.next = null; o.live = true; if (!calm.matches) { o.vc += 0.12; o.vp += 0.12; } },
    // Ziel beim Tragen bzw. mit den Pfeiltasten
    move(i, x, y) { const o = items[i]; o.goal = clampPose({ x, y, r: o.goal.r }); o.live = true; },
    // Loslassen: andrücken, ein Teil der Schräglage bleibt
    drop(i) {
      const o = items[i];
      if (!o) return;
      o.held = false;
      o.lift = 0;
      const r = clampPose({ ...o.goal, r: o.r + o.s * 0.4 }).r;
      o.s -= r - o.r;
      o.r = r;
      o.goal = clampPose({ ...o.goal, r });
      if (calm.matches) { o.s = 0; } else { o.vc -= 0.22; o.vp -= 0.3; }
      o.live = true;
    },
    // o.next: beim Aufräumen noch nicht losgeflogen, zählt schon am neuen Platz
    save() { saved = savePoses(items.map((o) => o.note), items.map((o) => o.next ?? o.goal), order); custom = true; },
    // Aufräumen: jeder Zettel springt zurück an seinen Platz im Raster, einer nach dem andern
    tidy() {
      clearPoses();
      saved = {};
      const plan = arrange(items.map((o) => o.note), saved);
      custom = false;
      items.forEach((o, i) => {
        const p = plan.poses[i];
        if (Math.hypot(p.x - o.x, p.y - o.y) < 0.002 && Math.abs(p.r - o.r) < 0.01) return;
        o.next = p;
        o.wait = calm.matches ? 0 : 0.02 + i * 0.022;
        o.live = true;
      });
      order = plan.order;
      reorder();
    },
    // Zettel gross (für die Leseansicht): neu aus den Strichen gezeichnet, darum scharf
    paint(i, ctx, size) { paintNote(ctx, items[i], size); },
    curl: (i) => items[i].bias,
  };

  // ---------- Bewegung ----------
  function step(o, dt) {
    if (o.next) {
      o.wait -= dt;
      if (o.wait > 0) return;
      o.goal = o.next;
      o.next = null;
      if (!calm.matches) o.vl += 9; // kurzer Hüpfer weg vom Brett
    }
    if (calm.matches) {
      Object.assign(o, { x: o.goal.x, y: o.goal.y, r: o.goal.r, vx: 0, vy: 0, vr: 0, s: 0, vs: 0, l: o.lift, vl: 0, c: o.curl, vc: 0, p: 0, vp: 0, live: false });
      return;
    }
    const w = o.held ? 48 : 12;
    const z = o.held ? 1 : 0.82;
    spring(o, 'x', 'vx', o.goal.x, w, z, dt);
    spring(o, 'y', 'vy', o.goal.y, w, z, dt);
    spring(o, 'r', 'vr', o.goal.r, 12, 0.8, dt);
    // Tempo kippt den Zettel (er hängt an der Nadel nach) und wölbt ihn auf
    const drift = o.held ? Math.max(-0.42, Math.min(0.42, -o.vx * 0.42)) : 0;
    spring(o, 's', 'vs', drift, o.held ? 15 : 17, o.held ? 0.36 : 0.42, dt);
    spring(o, 'l', 'vl', o.lift, o.lift > o.l ? 20 : 24, 0.62, dt);
    const flap = o.held ? Math.min(0.016, Math.hypot(o.vx, o.vy) * 0.011) + 0.003 : 0;
    spring(o, 'c', 'vc', o.curl + flap, 26, 0.3, dt);
    spring(o, 'p', 'vp', o.held ? 0.0016 : 0, 30, 0.4, dt);
    if (o.p < -0.003) { o.p = -0.003; o.vp *= -0.3; }
    const still = Math.abs(o.goal.x - o.x) + Math.abs(o.goal.y - o.y) < 2e-5 && Math.abs(o.vx) + Math.abs(o.vy) < 2e-4
      && Math.abs(o.s - drift) + Math.abs(o.goal.r - o.r) < 4e-4 && Math.abs(o.vs) < 3e-3 && Math.abs(o.l - o.lift) < 1e-3 && Math.abs(o.vl) < 1e-2
      && Math.abs(o.c - o.curl - flap) < 3e-5 && Math.abs(o.vc) < 1e-3;
    if (still && !o.held) {
      Object.assign(o, { x: o.goal.x, y: o.goal.y, r: o.goal.r, s: 0, vs: 0, vx: 0, vy: 0, l: o.lift, vl: 0, c: o.curl, vc: 0, p: 0, vp: 0 });
      o.live = false;
    }
  }
  g.userData.tick = (dt) => {
    let any = false;
    for (const o of items) {
      if (!o.live) continue;
      step(o, dt);
      writeNote(o);
      any = true;
    }
    if (any) flush();
  };

  // Nahansicht: gerade vor das Brett, unten bleibt Platz für die Knöpfe
  g.userData.focusBox = (mobile) => {
    board.updateWorldMatrix(true, false);
    papers.updateWorldMatrix(true, false);
    // Knöpfe und Fokus-Leiste brauchen unten 135 px: in niedrigen Fenstern wird das Brett kleiner und rückt höher
    const fill = mobile ? 0.76 : Math.min(0.76, 1 - 185 / innerHeight);
    const up = mobile ? 0 : Math.max(0.06, 0.5 - (innerHeight / 2 - 135) / (fill * innerHeight));
    const center = papers.localToWorld(new THREE.Vector3(0, BH * (0.5 - up), RIM));
    const k = board.getWorldScale(new THREE.Vector3()).x;
    const normal = new THREE.Vector3(0, 0, 1).transformDirection(board.matrixWorld);
    return { center, size: new THREE.Vector3(BW * k, BH * k, 0.02), fill, hFill: 0.5, wFill: 0.96, normal };
  };
  g.userData.setNotes([]);
  return g;
}

// Zettel mit Papierton, Leimkante und Vermerk. o: Zustand aus make()
function paintNote(c, o, size) {
  const { note } = o;
  const k = size / 160;
  if (note.text) {
    c.fillStyle = PAPER[0];
    c.fillRect(0, 0, size, size);
    c.fillStyle = '#5a4a1a';
    c.textAlign = 'center';
    c.font = `italic ${21 * k}px Georgia, serif`;
    note.text.forEach((line, i) => c.fillText(line, size / 2, (66 + i * 28) * k));
  } else renderNote(c, note, size);
  // Kein Zettel ist gleich: mal etwas ausgebleicht, mal wärmer
  c.fillStyle = `rgba(${o.warm < 0.5 ? '255,250,235' : '196,140,70'},${(o.warm < 0.5 ? 0.2 : 0.11) * o.tint})`;
  c.fillRect(0, 0, size, size);
  // Leimkante oben etwas dunkler, gebogenes Papier fängt unten Licht und dunkelt zur Kante ab
  const g = c.createLinearGradient(0, 0, 0, size);
  g.addColorStop(0, 'rgba(70,40,10,.10)');
  g.addColorStop(0.14, 'rgba(70,40,10,.045)');
  g.addColorStop(0.17, 'rgba(70,40,10,0)');
  g.addColorStop(0.62, 'rgba(255,255,255,0)');
  g.addColorStop(0.86, 'rgba(255,255,255,.17)');
  g.addColorStop(1, 'rgba(90,55,20,.13)');
  c.fillStyle = g;
  c.fillRect(0, 0, size, size);
  if (note.mark) {
    c.font = `600 ${13 * k}px -apple-system, system-ui, sans-serif`;
    c.textAlign = 'right';
    c.fillStyle = 'rgba(0,0,0,.45)';
    c.fillText(note.mark, size - 8 * k, size - 9 * k);
  }
}
