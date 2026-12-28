// Stapel aus drei Skizzenbüchern. Das oberste hebt sich beim Fokus, klappt auf und lässt sich durchblättern.
// Ist ein Buch durchgesehen, legt es sich neben den Stapel und das nächste kommt hoch.
import * as THREE from 'three';
import { std, slab, rbox, canvasTex, damp, rng } from './util.js';
import { SKETCH_BOOKS } from '../content.js';
import { makeFold, spring, settles, rubber, smooth, travel, FLICK } from './page-fold.js';
import { shade, shadeUniforms } from './page-shade.js';
import { tr } from '../i18n.js';
import { sfx, rub } from '../audio/sound.js';

// Doppelseiten → Seitenliste: Seite 0 rechts am Anfang, danach je links/rechts.
// Eine breite Skizze wird auf die linke und rechte Hälfte verteilt.
const pageDef = (v) => (!v ? { blank: true } : typeof v === 'string' ? { src: v, fit: 'full' } : v);
function pagesOf(spreads) {
  if (!spreads.length) return [];
  const list = [pageDef(spreads[0].right)];
  for (const sp of spreads.slice(1)) {
    if (sp.wide) list.push({ wide: sp.wide, half: 0 }, { wide: sp.wide, half: 1 });
    else list.push(pageDef(sp.left), pageDef(sp.right));
  }
  return list;
}
// Zum Ausprobieren ohne Scans: ?buecher füllt leere Bücher mit gezeichneten Platzhaltern
const DEMO = typeof location !== 'undefined' && new URLSearchParams(location.search).has('buecher');
const DEMO_SPREADS = [
  { right: { doodle: 'cube', caption: tr('book.demo') } },
  { left: { doodle: 'phone', caption: tr('book.demoSoon') }, right: { doodle: 'cat', caption: tr('book.demoSoon') } },
  { left: { doodle: 'lamp', caption: tr('book.demoSoon') }, right: { doodle: 'cube', caption: tr('book.demoSoon') } },
];

const BW = 0.2; // Buchbreite
const BD = 0.28; // Buchtiefe
const PW = 512;
const PH = 716;
const EPS = 0.0003; // Abstand der Blätter im Stapel (100 Seiten ≈ 1.5 cm)
const GUTTER = 0.03; // so weit vom Rücken laufen die Seiten in die Bindung hinunter

// Platzhalter-Skizzen im Bleistift-Stil, bis echte Scans in public/sketches liegen
const DOODLES = {
  cube(c) {
    c.beginPath();
    for (const [a, b] of [[[156, 300], [256, 240]], [[256, 240], [356, 300]], [[356, 300], [256, 360]], [[256, 360], [156, 300]], [[156, 300], [156, 420]], [[256, 360], [256, 480]], [[356, 300], [356, 420]], [[156, 420], [256, 480]], [[256, 480], [356, 420]]]) {
      c.moveTo(...a);
      c.lineTo(...b);
    }
    c.stroke();
  },
  phone(c) {
    c.strokeRect(176, 170, 160, 330);
    c.strokeRect(190, 200, 132, 250);
    for (let i = 0; i < 8; i++) c.strokeRect(200 + (i % 4) * 30, 215 + Math.floor(i / 4) * 34, 22, 22);
    c.beginPath();
    c.arc(256, 474, 10, 0, 7);
    c.stroke();
  },
  cat(c) {
    c.beginPath();
    c.ellipse(256, 380, 130, 70, 0, 0, 7);
    c.moveTo(210, 330);
    c.arc(160, 330, 50, 0, 7);
    c.moveTo(125, 295);
    c.lineTo(120, 250);
    c.lineTo(150, 283);
    c.moveTo(175, 283);
    c.lineTo(200, 250);
    c.lineTo(197, 297);
    c.moveTo(380, 400);
    c.quadraticCurveTo(440, 470, 300, 452);
    c.stroke();
    c.font = '36px Georgia, serif';
    c.fillText('z z z', 250, 260);
  },
  lamp(c) {
    c.beginPath();
    c.arc(256, 330, 110, Math.PI, 0);
    c.lineTo(146, 330);
    c.moveTo(236, 330);
    c.lineTo(230, 470);
    c.lineTo(282, 470);
    c.lineTo(276, 330);
    c.moveTo(190, 470);
    c.lineTo(322, 470);
    for (let i = 0; i < 7; i++) {
      const a = Math.PI + (i + 0.5) * (Math.PI / 7);
      c.moveTo(256 + Math.cos(a) * 125, 330 + Math.sin(a) * 125);
      c.lineTo(256 + Math.cos(a) * 150, 330 + Math.sin(a) * 150);
    }
    c.stroke();
  },
};

// Feine Papierfasern, einmal gezeichnet und auf jede Seite multipliziert
let fibres = null;
function grain(ctx) {
  if (!fibres) {
    fibres = document.createElement('canvas');
    fibres.width = fibres.height = 256;
    const c = fibres.getContext('2d');
    const rand = rng(77);
    c.fillStyle = '#fff';
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 5200; i++) {
      c.fillStyle = `rgba(${rand() < 0.5 ? '96,84,62' : '70,72,78'},${0.03 + rand() * 0.06})`;
      const l = 1 + rand() * 3;
      if (rand() < 0.5) c.fillRect(rand() * 256, rand() * 256, l, 1);
      else c.fillRect(rand() * 256, rand() * 256, 1, l);
    }
  }
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = ctx.createPattern(fibres, 'repeat');
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.restore();
}

function paper(ctx) {
  ctx.fillStyle = '#f3ecdd';
  ctx.fillRect(0, 0, PW, PH);
  ctx.fillStyle = 'rgba(120,100,70,0.05)';
  for (let i = 0; i < 260; i++) ctx.fillRect((i * 193) % PW, (i * 331) % PH, 2, 2);
}

// Eingescannte Seite: 'full' füllt das Blatt, 'fit' setzt eine quer gezeichnete Skizze aufs Papier
const SW = 640;
const SH = 896;
function scanTexture(src, fit = 'full') {
  const { ctx, tex } = canvasTex(SW, SH);
  ctx.fillStyle = '#f9fbee';
  ctx.fillRect(0, 0, SW, SH);
  if (!src) { grain(ctx); return tex; } // leere Seite: nur Papier
  const img = new Image();
  img.onload = () => {
    if (fit === 'full') {
      const k = Math.max(SW / img.width, SH / img.height);
      ctx.drawImage(img, (SW - img.width * k) / 2, 0, img.width * k, img.height * k);
    } else {
      const k = Math.min((SW - 40) / img.width, (SH - 40) / img.height);
      const w = img.width * k;
      const h = img.height * k;
      ctx.drawImage(img, (SW - w) / 2, (SH - h) / 2 - 20, w, h);
    }
    grain(ctx);
    tex.needsUpdate = true;
  };
  img.src = import.meta.env.BASE_URL + src;
  return tex;
}

// Breite Skizze über beide Seiten: gleiches Bild auf zwei Leinwänden, je eine Hälfte
const wideImgs = {};
function wideTexture(src, half) {
  const { ctx, tex } = canvasTex(SW, SH);
  ctx.fillStyle = '#f9fbee';
  ctx.fillRect(0, 0, SW, SH);
  const draw = (img) => {
    // randlos über beide Seiten (die Scans sind schon sauber zugeschnitten)
    const k = Math.max((SW * 2) / img.width, SH / img.height);
    const w = img.width * k;
    const h = img.height * k;
    ctx.drawImage(img, SW - w / 2 - half * SW, (SH - h) / 2, w, h);
    grain(ctx);
    tex.needsUpdate = true;
  };
  let entry = wideImgs[src];
  if (!entry) {
    const img = new Image();
    entry = wideImgs[src] = { img, waiting: [] };
    img.onload = () => entry.waiting.forEach((fn) => fn(img));
    img.src = import.meta.env.BASE_URL + src;
  }
  if (entry.img.complete && entry.img.naturalWidth) draw(entry.img);
  else entry.waiting.push(draw);
  return tex;
}

function pageTexture(sk, n, total) {
  if (sk.wide) return wideTexture(sk.wide, sk.half);
  if (sk.blank) return scanTexture(null);
  if (sk.fit) return scanTexture(sk.src, sk.fit);
  const { ctx, tex } = canvasTex(PW, PH);
  const caption = () => {
    ctx.fillStyle = '#4a4238';
    ctx.font = 'italic 24px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(sk.caption ?? '', PW / 2, PH - 84, PW - 60);
    ctx.font = '16px Georgia, serif';
    ctx.fillText(`${n} / ${total}`, PW / 2, PH - 36);
    ctx.textAlign = 'left';
  };
  paper(ctx);
  if (sk.doodle && DOODLES[sk.doodle]) {
    ctx.strokeStyle = ctx.fillStyle = '#3d3832';
    ctx.lineWidth = 3;
    ctx.lineJoin = ctx.lineCap = 'round';
    DOODLES[sk.doodle](ctx);
  }
  if (!sk.src && !sk.doodle) {
    // leere Seite: dezenter Rahmen als Platzhalter
    ctx.strokeStyle = 'rgba(61,56,50,0.25)';
    ctx.setLineDash([12, 10]);
    ctx.lineWidth = 3;
    ctx.strokeRect(60, 70, PW - 120, PH - 240);
    ctx.setLineDash([]);
  }
  caption();
  if (sk.src) {
    const img = new Image();
    img.onload = () => {
      const maxW = PW - 70;
      const maxH = PH - 200;
      const k = Math.min(maxW / img.width, maxH / img.height);
      const w = img.width * k;
      const h = img.height * k;
      ctx.save();
      ctx.translate(PW / 2, 60 + maxH / 2);
      ctx.rotate(-0.015);
      ctx.fillStyle = '#fff';
      ctx.fillRect(-w / 2 - 8, -h / 2 - 8, w + 16, h + 16);
      ctx.drawImage(img, -w / 2, -h / 2, w, h);
      ctx.restore();
      tex.needsUpdate = true;
    };
    img.src = import.meta.env.BASE_URL + sk.src;
  }
  return tex;
}

// Papier leuchtet leicht selbst, damit die Skizzen auch nachts lesbar sind
const pageMat = (tex) => std('#ffffff', { map: tex, roughness: 0.95, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.4 });

// Einband ohne Scan: Farbe des Buchs mit dem Titel als Schrift
function titleTexture(title, color) {
  const { ctx, tex } = canvasTex(SW / 2, SH / 2);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, SW / 2, SH / 2);
  ctx.fillStyle = 'rgba(255,244,224,0.9)';
  ctx.textAlign = 'center';
  ctx.font = 'italic 34px Georgia, serif';
  ctx.fillText(title, SW / 4, SH / 4 - 10, SW / 2 - 40);
  ctx.fillRect(SW / 4 - 50, SH / 4 + 12, 100, 2);
  return tex;
}

const LIFT_Y = 0.3505; // Höhe des offenen Buchs über dem Tisch
const SWELL = 0.225; // Seiten wölben sich gegen aussen leicht hoch, je dicker der Stapel, desto mehr
const reduced = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

// Oberfläche eines Stapels aus n Blättern im Abstand x vom Rücken: steigt im Bund an und wölbt sich nach aussen
const top = (x, n, open) => 0.0005 + n * EPS * Math.sin((Math.min(1, x / GUTTER) * Math.PI) / 2) + ((SWELL * x * x * n) / (n + 6)) * open;

// Schnittkante eines Seitenstapels: viele feine Blätter
function edgeTexture() {
  const { ctx, tex } = canvasTex(64, 128);
  ctx.fillStyle = '#e9e1cf';
  ctx.fillRect(0, 0, 64, 128);
  const rand = rng(41);
  for (let y = 0; y < 128; y += 2 + Math.floor(rand() * 3)) {
    ctx.fillStyle = `rgba(92,76,54,${0.18 + rand() * 0.4})`;
    ctx.fillRect(0, y, 64, 1);
  }
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
// Bleistift zwischen den Seiten: sechskantig, Spitze nach -Z, Ursprung in der Mitte
const PENCIL = 0.172;
function makePencil() {
  const g = new THREE.Group();
  g.name = 'story-pencil';
  const part = (geo, m, z) => { const o = new THREE.Mesh(geo.rotateX(-Math.PI / 2), m); o.position.z = z; o.userData.fx = true; g.add(o); return o; };
  part(new THREE.CylinderGeometry(0.0034, 0.0034, 0.15, 6), std('#274a3c', { roughness: 0.42, flatShading: true }), 0.007);
  part(new THREE.CylinderGeometry(0.0011, 0.0034, 0.014, 12), std('#c79f6c', { roughness: 0.9 }), -0.075);
  part(new THREE.CylinderGeometry(0.0002, 0.0011, 0.0045, 8), std('#2f2d2b', { roughness: 0.6 }), -0.08425);
  part(new THREE.CylinderGeometry(0.0034, 0.0034, 0.004, 6), std('#c9c2b2', { roughness: 0.6, flatShading: true }), 0.084);
  g.traverse((m) => { if (m.isMesh) m.raycast = () => {}; });
  return g;
}
const PILE_ROT = [0.14, 0.08, -0.1];
// Ablage neben dem Stapel: erstes Buch links, zweites rechts [x, z, Drehung]
const ASIDE = [[-0.24, 0.012, 0.1], [0.228, -0.01, -0.08]];

// Ein Buch: root (Ruhelage → offene Lage) > tilt (aufrichten) > book
function makeBook(def, idx) {
  const spreads = def.spreads.length ? def.spreads : DEMO ? DEMO_SPREADS : [];
  const pages = pagesOf(spreads);
  const N = pages.length; // Seiten
  const L = Math.ceil(N / 2); // Blätter: Vorderseite = Seite 2i (rechts), Rückseite = Seite 2i+1 (links nach dem Umblättern)
  const thick = Math.max(L, 12) * EPS; // Dicke des Seitenstapels (leere Bücher: wie 12 Blätter)
  const root = new THREE.Group();
  const tilt = new THREE.Group();
  const book = new THREE.Group();
  root.add(tilt);
  tilt.add(book);

  const coverMat = std(def.color, { roughness: 0.85 });
  const back = slab(BW, BD, 0.004, 0.005, coverMat);
  const edgeMat = std('#ffffff', { map: edgeTexture(), roughness: 0.95, side: THREE.DoubleSide });
  const plain = std('#efe7d6');
  const block = rbox(BW - 0.008, 0.011, BD - 0.01, 0.002, [edgeMat, edgeMat, plain, plain, edgeMat, edgeMat]);
  block.position.set(0.002, 0.0096, 0);
  const pivotY = 0.0156;
  // geschlossen: ein Block statt der einzelnen Blätter (spart Zeichenaufrufe)
  const filler = rbox(BW - 0.008, thick, BD - 0.01, 0.001, std('#efe7d6'));
  filler.position.set(0.002, pivotY + thick / 2, 0);
  book.add(back, block, filler);

  const { ctx: bctx, tex: blank } = canvasTex(64, 90);
  bctx.fillStyle = '#f9fbee';
  bctx.fillRect(0, 0, 64, 90);
  const pw = BW - 0.012;
  const pd = BD - 0.014;
  const U = shadeUniforms();
  const fold = makeFold(pw, pd);
  const leaves = Array.from({ length: L }, (_, i) => {
    const pivot = new THREE.Group();
    pivot.position.set(-BW / 2 + 0.002, pivotY, 0);
    // Geometrie direkt im Drehpunkt-Raum (x = Abstand vom Rücken), damit sie sich biegen lässt
    const fg = new THREE.PlaneGeometry(pw, pd, 40, 12).rotateX(-Math.PI / 2).translate(pw / 2, 0, 0);
    // Rückseite um 180° gedreht, damit sie nach dem Umblättern aufrecht steht
    const rg = new THREE.PlaneGeometry(pw, pd, 40, 12).rotateZ(Math.PI).rotateX(Math.PI / 2).translate(pw / 2, 0, 0);
    const front = new THREE.Mesh(fg, pageMat(blank));
    const rear = new THREE.Mesh(rg, pageMat(blank));
    for (const m of [front, rear]) {
      m.userData.noShadow = true;
      m.userData.flat = m.geometry.attributes.position.array.slice();
      m.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 0.32); // deckt jede Lage ab
    }
    pivot.add(front, rear);
    pivot.visible = false;
    book.add(pivot);
    // from: von welcher Seite die Drehung startet (1 rechts, −1 links), q/v: Fortschritt und Tempo darin
    return { pivot, i, from: 1, q: 0, v: 0, lag: 0, zg: pd * 0.32, held: false, meshes: [front, rear], key: '' };
  });

  // Seitenstapel links und rechts: nur die Schnittkanten, oben liegt immer ein echtes Blatt
  const stacks = [1, -1].map((side) => {
    const line = []; // Umriss: oben entlang, Aussenkante, unten zurück
    for (let i = 0; i <= 12; i++) line.push([(pw * i) / 12, -pd / 2]);
    line.push([pw, -pd / 2], [pw, pd / 2]);
    for (let i = 12; i >= 0; i--) line.push([(pw * i) / 12, pd / 2]);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(line.length * 6), 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(line.length * 4), 2));
    const index = [];
    for (let i = 0; i < line.length - 1; i++) if (i !== 12 && i !== 14) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
    geo.setIndex(index);
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 0.32);
    const mesh = new THREE.Mesh(geo, edgeMat);
    mesh.position.set(-BW / 2 + 0.002, pivotY, 0);
    mesh.userData.noShadow = true;
    mesh.visible = false;
    book.add(mesh);
    return { mesh, side, line, key: '' };
  });
  function setStack(st, n, open) {
    const key = `${n}|${open.toFixed(3)}`;
    if (st.key === key) return;
    st.key = key;
    const { position, uv } = st.mesh.geometry.attributes;
    st.line.forEach(([x, z], i) => {
      const y = Math.max(0, top(x, n, open) - 0.0001);
      position.setXYZ(i * 2, st.side * x, 0, z);
      position.setXYZ(i * 2 + 1, st.side * x, y, z);
      uv.setXY(i * 2, (x + z) * 20, 0);
      uv.setXY(i * 2 + 1, (x + z) * 20, y / 0.024);
    });
    position.needsUpdate = uv.needsUpdate = true;
    st.mesh.geometry.computeVertexNormals();
  }

  const coverPivot = new THREE.Group();
  coverPivot.position.set(-BW / 2, pivotY, 0);
  const coverY = thick + EPS;
  const cover = slab(BW, BD, 0.004, 0.005, coverMat);
  cover.position.set(BW / 2, 0, 0);
  // Deckel aussen: Titelbild; innen: die Innenseite (sieht man links, wenn das Buch offen ist)
  const cw = BW - 0.006;
  const cd = BD - 0.006;
  const frontArt = new THREE.Mesh(new THREE.PlaneGeometry(cw, cd).rotateX(-Math.PI / 2), pageMat(def.cover?.front ? scanTexture(def.cover.front) : titleTexture(def.title, def.color)));
  frontArt.position.set(BW / 2, 0.0042, 0);
  const insideArt = new THREE.Mesh(new THREE.PlaneGeometry(cw, cd).rotateZ(Math.PI).rotateX(Math.PI / 2), pageMat(scanTexture(def.cover?.inside ?? null)));
  insideArt.position.set(BW / 2, -0.0002, 0);
  for (const m of [frontArt, insideArt]) m.userData.noShadow = true;
  // Offen liegt der Deckel auf Höhe des Rückens, damit die Innenseite nahtlos an die erste Seite stösst
  const coverBody = new THREE.Group();
  coverBody.add(cover, frontArt, insideArt);
  coverPivot.add(coverBody);
  book.add(coverPivot);

  // Seitentexturen erst laden, wenn das Buch gebraucht wird, und danach wieder freigeben (jede Seite ≈ 2 MB).
  // Die Materialien werden über das Mesh angesprochen: main.js klont sie beim Start für den Hover.
  let textures = null;
  const setMap = (mesh, tex) => {
    mesh.material.map = mesh.material.emissiveMap = tex;
    mesh.material.needsUpdate = true;
  };
  function load() {
    if (textures || !N) return;
    textures = [];
    leaves.forEach((l, i) => l.meshes.forEach((m, side) => {
      const n = 2 * i + side;
      if (n >= N) return;
      const tex = pageTexture(pages[n], n + 1, N);
      textures.push(tex);
      setMap(m, tex);
    }));
  }
  function unload() {
    if (!textures) return;
    leaves.forEach((l) => l.meshes.forEach((m) => setMap(m, blank)));
    textures.forEach((t) => t.dispose());
    textures = null;
  }

  // Ein Punkt des Blatts (s = Abstand vom Rücken, z) in seiner jetzigen Lage; fold muss auf das Blatt gestellt sein
  const pt = { x: 0, y: 0, z: 0 };
  function place(leaf, sx, z, open) {
    fold.at(sx, z, pt);
    pt.x *= leaf.from;
    pt.y += top(Math.abs(pt.x), pt.x >= 0 ? L - leaf.i : leaf.i + 1, open);
    return pt;
  }
  const setFold = (leaf, q) => fold.set(q, leaf.zg, leaf.lag, leaf.extra ?? 0);
  function pose(leaf, open) {
    const key = `${leaf.from}|${leaf.q.toFixed(5)}|${leaf.zg.toFixed(4)}|${leaf.lag.toFixed(3)}|${leaf.extra ?? 0}|${open.toFixed(3)}`;
    if (leaf.key === key) return;
    leaf.key = key;
    setFold(leaf, leaf.q);
    for (const m of leaf.meshes) {
      const src = m.userData.flat;
      const pos = m.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        place(leaf, src[i * 3], src[i * 3 + 2], open);
        pos.setXYZ(i, pt.x, pt.y, pt.z);
      }
      pos.needsUpdate = true;
      m.geometry.computeVertexNormals();
    }
  }
  // Schatten einer fliegenden Seite: wie weit sie oben und unten reicht und wie hoch sie steht
  function castFlap(k, leaf, open) {
    const s2 = U.uFlapS.value[k];
    if (!leaf) { s2.set(0, 0, -1); return; }
    setFold(leaf, leaf.q);
    const e = [];
    let high = 0;
    for (const z of [-pd / 2, pd / 2]) {
      let lo = 1;
      let hi = -1;
      for (let i = 0; i <= 24; i++) {
        const x = (pw * i) / 24;
        fold.at(x, z, pt);
        if (pt.y < 0.0015) continue;
        lo = Math.min(lo, pt.x * leaf.from);
        hi = Math.max(hi, pt.x * leaf.from);
        high = Math.max(high, pt.y);
      }
      if (lo > hi) lo = hi = pw * leaf.from; // diese Ecke liegt noch flach
      e.push(lo, hi);
    }
    U.uFlap.value[k].set(e[0], e[2], e[1], e[3]);
    s2.set(0.72 * smooth(high, 0, 0.022), high, leaf.i);
  }

  // ---------- «Von hinten»: Bleistift und Luftzug (Geschichte «Nach neun») ----------
  const mark = spreads.findIndex((s) => s.clue); // Doppelseite, an der der Bleistift steckt
  const pencil = mark >= 0 ? makePencil() : null;
  const gust = { t: -1, sheets: [] };
  if (pencil) {
    book.add(pencil);
    for (let i = 0; i < 3; i++) { // drei Blätter, die der Luftzug anhebt; sonst unsichtbar
      const m = new THREE.Mesh(new THREE.PlaneGeometry(pw - 0.002, pd - 0.004, 16, 1).rotateX(-Math.PI / 2).translate(pw / 2, 0, 0), std('#efe8d8', { side: THREE.DoubleSide, roughness: 0.95 }));
      m.position.set(-BW / 2 + 0.002, pivotY + thick, 0);
      m.userData.noShadow = m.userData.fx = true;
      m.userData.flat = m.geometry.attributes.position.array.slice();
      m.raycast = () => {};
      m.visible = false;
      gust.sheets.push(m);
      book.add(m);
    }
  }
  const PUFF = 2.1;
  /** Höhe über der Zeit: ein Zug hebt die Kanten, sie flattern einmal nach und fallen */
  const puff = (t) => (t <= 0 || t >= 1 ? 0 : reduced.matches ? smooth(t, 0, 0.12) * (1 - smooth(t, 0.8, 1)) * 0.6 : smooth(t, 0, 0.2) * (1 - smooth(t, 0.42, 1)) * (1 + 0.24 * Math.sin(t * 26) * (1 - t)));
  /** Ergebnis: so weit hebt sich der Deckel dabei (rad) */
  function blow(dt, shut) {
    if (gust.t < 0) return 0;
    gust.t += dt / PUFF;
    const on = shut && gust.t < 1.2;
    if (!on) gust.t = -1;
    gust.sheets.forEach((m, i) => {
      m.visible = on;
      if (!on) return;
      const h = puff(gust.t - i * 0.055);
      const src = m.userData.flat;
      const { position: p } = m.geometry.attributes;
      for (let n = 0; n < p.count; n++) {
        const x = src[n * 3] / pw;
        const z = src[n * 3 + 2];
        const near = 0.72 + 0.28 * (z / pd + 0.5); // vorne, wo der Stift herausschaut, hebt es sie am meisten
        const a = h * (0.26 - i * 0.05) * near;
        p.setY(n, Math.sin(a) * pw * x * x + 0.0004 * (3 - i));
        p.setX(n, src[n * 3] * (1 - a * a * 0.3));
      }
      p.needsUpdate = true;
      m.geometry.computeVertexNormals();
    });
    return on ? puff(gust.t + 0.02) * 0.3 : 0;
  }
  let away = 0; // Bleistift: 0 liegt in der Falz, 1 weggesteckt
  /** Zu: schaut vorne heraus. Offen: liegt in der Falz seiner Doppelseite; beim Weiterblättern rutscht er oben hinaus. */
  function stick(dt, k, lift) {
    const here = b.step === mark && !b.leaves.some(flying);
    const goal = k > 0.5 && !here ? 1 : 0;
    away = reduced.matches ? goal : damp(away, goal, goal ? 16 : 7, dt);
    const o = smooth(b.coverA, 0.5, 2.9);
    pencil.visible = away < 0.97;
    pencil.position.set(-BW / 2 + 0.002 + (1 - o) * 0.118 + o * 0.0015, pivotY + thick + 0.0018 + o * 0.0046 + Math.sin(lift * 0.5) * 0.1 * (1 - o), (1 - o) * (BD / 2 - PENCIL / 2 + 0.047) + o * 0.018 - away * 0.12);
    pencil.rotation.set(0, (1 - o) * -0.16 + o * 0.02, 0);
    pencil.scale.setScalar(Math.max(0.001, 1 - smooth(away, 0.45, 1)));
  }
  /** Beim nächsten Besuch stehen die Antworten in Nils' Seite: 0 keine, 1 «Waschmaschine.», 2 auch «Hof, …» */
  let answers = 0;
  function answer(n) {
    if (mark < 0 || n === answers) return;
    answers = n;
    pages[2 * mark] = pageDef(spreads[mark].right.replace(/\.webp$/, n ? `-${n}.webp` : '.webp'));
    if (textures) { unload(); load(); }
  }

  const vec = new THREE.Vector3();
  // Bildschirm-x (NDC) der Aussenkante auf Griffhöhe, wenn das Blatt beim Fortschritt q wäre
  function edgeX(leaf, q, camera) {
    setFold(leaf, q);
    place(leaf, pw, leaf.zg, 1);
    return leaf.pivot.parent.localToWorld(vec.set(pt.x - BW / 2 + 0.002, pt.y + pivotY, pt.z)).project(camera).x;
  }
  // Umgekehrt: welcher Fortschritt bringt die Kante genau unter den Finger?
  function solve(leaf, x, camera) {
    let lo = 0;
    let hi = 1;
    if ((edgeX(leaf, 0, camera) - x) * leaf.from <= 0) return 0;
    if ((edgeX(leaf, 1, camera) - x) * leaf.from >= 0) return 1;
    for (let i = 0; i < 15; i++) {
      const m = (lo + hi) / 2;
      if ((edgeX(leaf, m, camera) - x) * leaf.from > 0) lo = m;
      else hi = m;
    }
    return (lo + hi) / 2;
  }
  // Bildschirm-y (NDC) der Aussenkante der ruhenden Seite (dir 1 rechts, −1 links) auf Höhe z
  const screenY = (z, dir, camera) => book.localToWorld(vec.set(-BW / 2 + dir * pw, pivotY, z)).project(camera).y;
  const isLeft = (l) => (l.from > 0 ? l.q : 1 - l.q); // 0 = liegt rechts, 1 = liegt links
  const flying = (l) => l.held || (l.q > 0 && l.q < 1);

  const b = {
    idx, root, book, N,
    height: pivotY + thick + EPS + 0.0045, // Höhe des geschlossenen Buchs
    spreads: N ? Math.floor(N / 2) + 1 : 0, // Doppelseite d: links Seite 2d-1, rechts Seite 2d; Doppelseite 0: Deckel innen + Seite 0
    step: 0,
    k: 0,
    coverA: 0,
    slim: 0,
    leaves, edgeX, way: (l) => travel(fold, pw, l.q), solve, screenY, isLeft, flying, pw, pd,
    ready: false, // offen genug, um eine Seite anzufassen
    nudge: 0, // Widerstand am Anfang/Ende: das ganze Buch gibt ein wenig nach
    nudgeV: 0,
    nudgeTo: 0,
    mark, answer,
    draught() { if (pencil && b.k < 0.05) gust.t = 0; },
    rest: null, // Ruhelage {x, y, z, rot}, läuft dem Ziel nach
    update(dt, { isOpen, target, r, hover, preload }) {
      if (isOpen || preload) load();
      b.rest ??= { ...target };
      for (const key of ['x', 'y', 'z', 'rot']) b.rest[key] = damp(b.rest[key], target[key], 5, dt);
      const k = (b.k = damp(b.k, isOpen ? 1 : 0, 4.5, dt));
      root.position.set(b.rest.x * (1 - k), b.rest.y * (1 - k) + LIFT_Y * k + hover, b.rest.z * (1 - k));
      root.rotation.y = b.rest.rot * (1 - k) - r * k;
      tilt.rotation.x = k * 1.05;
      book.position.x = k * (BW / 2);
      const open = isOpen && k > 0.7;
      b.coverA = damp(b.coverA, open ? Math.PI : 0, open ? 5 : 4, dt);
      coverPivot.rotation.z = b.coverA;
      if (open && b.coverA > 3.139) b.coverA = Math.PI;
      const drop = ((thick + EPS) * (1 + Math.cos(b.coverA))) / 2;
      coverBody.position.y = drop;
      const shut = b.coverA < 0.004;
      filler.visible = shut;
      if (shut && !isOpen && !preload) unload();
      if (pencil) {
        if (shut && !isOpen && k < 0.02) b.step = marked ? mark : 0; // beim Bleistift geht das Buch erst auf, wenn die Geschichte es braucht
        const lift = blow(dt, shut);
        if (lift) coverPivot.rotation.z = b.coverA + lift;
        stick(dt, k, lift);
      }
      b.ready = open && b.coverA > 3.05;
      if (reduced.matches) b.nudge = b.nudgeTo;
      else {
        const n = { q: b.nudge, v: b.nudgeV };
        spring(n, b.nudgeTo, 16, dt);
        b.nudge = n.q;
        b.nudgeV = n.v;
      }
      tilt.position.x = b.nudge;
      tilt.rotation.z = -b.nudge * 0.5;

      // Blätter: gehaltene folgen dem Finger (createSketchbook), die übrigen federn auf ihre Seite
      let over = 0; // Blätter, die weiter unten im Stapel schon unterwegs sind
      let rightTop = L;
      let leftTop = -1;
      for (const l of leaves) {
        const goalLeft = l.i < b.step ? 1 : 0;
        if (shut || (!b.ready && !flying(l))) {
          Object.assign(l, { from: goalLeft ? -1 : 1, q: 0, v: 0, lag: 0 }); // zu oder am Aufklappen: Seiten gehen mit dem Deckel mit
        } else if (!l.held && !l.frozen) {
          if (!flying(l) && isLeft(l) !== goalLeft) Object.assign(l, { from: goalLeft ? 1 : -1, q: 0, v: 0 });
          const goal = l.from > 0 ? goalLeft : 1 - goalLeft;
          if (l.q !== goal || l.v) {
            spring(l, goal, reduced.matches ? 45 : l.stiff ?? 7, dt);
            // Papier landet weich und bleibt liegen
            if ((l.q - goal) * (goal ? 1 : -1) >= 0 || (Math.abs(l.q - goal) < 0.003 && Math.abs(l.v) < 0.05)) Object.assign(l, { q: goal, v: 0, zg: pd * 0.32, stiff: 7 });
          }
        }
        l.lag = damp(l.lag, l.held || l.frozen ? 0 : Math.min(1, Math.max(0, l.v * 0.35)), 9, dt);
        l.extra = flying(l) ? 0.005 * over++ : 0;
        if (!flying(l)) {
          l.lag = 0;
          if (isLeft(l) > 0.5) leftTop = l.i;
          else rightTop = Math.min(rightTop, l.i);
        }
      }
      const swell = smooth(b.coverA, 0.4, 2.8);
      // linke Seiten drehen beim Auf- und Zuklappen mit dem Deckel mit
      const turn = b.coverA - Math.PI;
      const pack = (o) => {
        o.rotation.z = turn;
        o.position.set(-BW / 2 + 0.002 - Math.sin(b.coverA) * drop, pivotY + Math.cos(b.coverA) * drop, 0);
      };
      for (const l of leaves) {
        const fly = flying(l);
        l.pivot.visible = !shut && (fly || l.i === rightTop || l.i === leftTop);
        if (!l.pivot.visible) continue;
        if (!fly && isLeft(l) > 0.5) pack(l.pivot);
        else { l.pivot.rotation.z = 0; l.pivot.position.set(-BW / 2 + 0.002, pivotY, 0); }
        pose(l, swell);
        l.meshes.forEach((m, side) => shade(m, U, { R: pw, H: pd, side, id: l.i }));
      }
      const [right, left] = stacks;
      // Seitenblock rechts wird beim Lesen dünner, der hintere Deckel rückt nach; zu ist das Buch immer gleich dick
      b.slim = damp(b.slim, (0.72 * b.step) / Math.max(1, L), 6, dt);
      const slim = 1 - b.slim * swell;
      block.scale.y = slim;
      block.position.y = pivotY - 0.0005 - 0.0055 * slim;
      back.position.y = 0.011 * (1 - slim);
      right.mesh.visible = !shut && rightTop < L;
      left.mesh.visible = !shut && leftTop >= 0;
      if (right.mesh.visible) setStack(right, L - rightTop, swell);
      if (left.mesh.visible) { setStack(left, leftTop + 1, swell); pack(left.mesh); }
      if (!shut) {
        const air = leaves.filter(flying);
        castFlap(0, air.at(-1), swell);
        castFlap(1, air.at(-2), swell);
        shade(insideArt, U, { R: pw, H: pd, side: 2 });
        insideArt.userData.shade.toBook.makeRotationZ(b.coverA).multiply(insideArt.matrix);
      }
    },
  };
  return b;
}

let marked = false; // steckt der Bleistift schon an der Seite, um die es in der Geschichte geht?
export function createSketchbook() {
  const g = new THREE.Group();
  const books = SKETCH_BOOKS.map(makeBook);
  for (const b of books) g.add(b.root);
  const readable = books.filter((b) => b.N);
  let active = books.indexOf(readable[0]); // dieses Buch liegt oben und öffnet sich

  // Ruhelage: Bücher vor dem aktiven liegen neben dem Stapel, die übrigen gestapelt (aktives zuoberst)
  function restOf(b) {
    if (b.idx < active) {
      const [x, z, rot] = ASIDE[b.idx % ASIDE.length];
      return { x, y: 0, z, rot };
    }
    let y = 0;
    for (const o of books) if (o.idx > b.idx) y += o.height;
    return { x: 0, y, z: 0, rot: PILE_ROT[b.idx % PILE_ROT.length] };
  }
  const cur = () => books[active];
  const red = books.find((b) => b.mark >= 0);
  /** Der Luftzug von der Balkontür hebt einmal die Kanten der Seiten, wo der Bleistift steckt */
  g.userData.draught = () => red?.draught();
  g.userData.setMarked = (on) => { marked = on; };
  g.userData.setPencil = ({ washing = false, yard = false } = {}) => red?.answer(yard ? 2 : washing ? 1 : 0);
  const neighbour = (dir) => readable[readable.indexOf(cur()) + dir];

  // Blättern: am Ende eines Buchs weiter zum nächsten, am Anfang zurück ins vorherige
  g.userData.page = (dir) => {
    const b = cur();
    const to = b.step + dir;
    if (to >= 0 && to < b.spreads) b.step = to;
    else {
      const nb = neighbour(dir);
      if (nb) {
        active = nb.idx;
        nb.step = dir > 0 ? 0 : nb.spreads - 1;
      }
    }
    return b.step;
  };
  // ---------- Ziehen (src/page-drag.js) ----------
  // Koordinaten in NDC (−1 … 1). press = Finger liegt auf, dragStart = waagrecht gezogen, release = loslassen
  let cam = null;
  let hold = null; // { b, x, y, x0, y0, near, leaf, dir, off, reach, zg }
  const REF = { i: 0, from: 1, zg: 0, lag: 0, pivot: null }; // Musterseite zum Messen
  const pageW = (b) => Math.abs(b.edgeX(REF, 0, cam) - b.edgeX(REF, 1, cam)) / 2; // Seitenbreite am Bildschirm
  const width = (b) => { REF.pivot = b.leaves[0].pivot; return pageW(b); };
  g.userData.setCamera = (c) => { cam = c; };
  g.userData.press = (x, y) => {
    g.userData.letGo();
    const b = cur();
    hold = { b, x, y, x0: x, y0: y, near: null, leaf: null, dir: 0 };
    if (!b.ready) return;
    // eine fliegende Seite unter dem Finger bleibt sofort stehen
    const w = width(b);
    let best = 0.35;
    for (const l of b.leaves) {
      if (l.q < 0.03 || l.q > 0.95) continue; // liegt schon fast
      const d = Math.abs(b.edgeX(l, l.q, cam) - x) / w;
      if (d < best) { best = d; hold.near = l; }
    }
    if (hold.near) Object.assign(hold.near, { frozen: true, v: 0 });
  };
  function take(dir) {
    const { b } = hold;
    hold.dir = dir;
    hold.w = b.ready ? width(b) : 0.5;
    // wohin geht es in dieser Richtung weiter? Sonst nur ein zäher Rest
    hold.end = b.step + dir < 0 || b.step + dir >= b.spreads;
    const l = hold.near ?? (b.ready ? b.leaves[dir > 0 ? b.step : b.step - 1] : null) ?? null;
    if (hold.near) hold.end = hold.near.i >= b.spreads - 1; // das letzte Blatt bleibt im Buch
    hold.leaf = l;
    if (!l) return;
    if (l.q < 0.03 || l.q > 0.95) {
      // liegt (fast): neu von dieser Seite her anheben
      const h = b.pd * 0.5; // Griffhöhe: Finger zwischen Ober- und Unterkante der Seite
      const [lo, hi] = [-h, h].map((z) => b.screenY(z, dir, cam));
      Object.assign(l, { from: dir > 0 ? 1 : -1, q: 0, v: 0, zg: h * Math.max(-1, Math.min(1, ((hold.y0 - lo) / (hi - lo)) * 2 - 1)) });
    }
    Object.assign(l, { held: true, frozen: false });
    // Greift man weiter innen, holt die Kante den Finger unterwegs ein
    hold.zg = l.zg;
    hold.off = b.edgeX(l, l.q, cam) - hold.x0;
    hold.reach = Math.max(0.001, Math.abs(hold.off) * 1.5);
    hold.air = l.q > 0;
  }
  g.userData.dragStart = (dir) => { if (hold) take(dir); };
  g.userData.dragMove = (x, y) => { if (hold) Object.assign(hold, { x, y }); };
  function follow() {
    const h = hold;
    if (!h?.dir) return;
    if (h.b !== cur()) { g.userData.letGo(); return; }
    // über den Start zurück in die andere Richtung: andere Seite nehmen
    if (!h.air && (h.x - h.x0) * h.dir > 0.02) {
      if (h.leaf) Object.assign(h.leaf, { held: false, v: 0 });
      h.b.nudgeTo = 0;
      Object.assign(h, { x0: h.x, y0: h.y, near: null });
      take(-h.dir);
    }
    const d = h.x - h.x0;
    if (h.end) h.b.nudgeTo = rubber((d / h.w) * h.b.pw, 0.02);
    if (!h.leaf) return;
    const l = h.leaf;
    l.zg = Math.max(-1, Math.min(1, h.zg / (h.b.pd / 2) + (h.y0 - h.y) * 0.5)) * (h.b.pd / 2);
    const to = h.end ? h.x0 + h.off + rubber(d, h.w * 0.3) : h.x + h.off * (1 - Math.min(1, Math.abs(d) / h.reach));
    l.q = h.b.solve(l, to, cam);
  }
  // vx = Tempo in NDC pro Sekunde. Gibt zurück, was am Buch zu ändern ist (oder null = Seite fällt zurück)
  g.userData.release = (vx) => {
    const h = hold;
    if (!h?.dir) { g.userData.letGo(); return null; }
    follow();
    const { b, leaf: l, dir, end } = h;
    const v = -vx / h.w; // Seitenbreiten pro Sekunde, + = nach links
    const moved = ((h.x0 - h.x) * dir) / h.w;
    let commit = null;
    if (l && !end) {
      const { way, pace } = b.way(l);
      const left = settles(way, v * l.from) === l.from > 0;
      const step = left ? Math.max(b.step, l.i + 1) : Math.min(b.step, l.i);
      Object.assign(l, { v: Math.max(-6, Math.min(6, (v * l.from) / 2 / Math.max(0.5, pace))), stiff: 8.5 });
      if (step !== b.step) commit = () => { b.step = step; };
    // Buch wechseln: gleicher Weg wie bei einer Seite (45 % der Doppelseite)
    } else if (v * dir > FLICK || (moved > 0.9 && v * dir > -FLICK)) commit = () => g.userData.page(dir);
    g.userData.letGo();
    return commit;
  };
  g.userData.letGo = () => {
    if (!hold) return null;
    for (const l of hold.b.leaves) l.held = l.frozen = false;
    hold.b.nudgeTo = 0;
    hold = null;
    return null;
  };
  g.userData.pageState = () => ({ step: cur().step, book: active, ready: cur().ready, nudge: cur().nudge, held: hold?.leaf?.i ?? null, left: cur().leaves.map((l) => cur().isLeft(l)) }); // nur zum Testen
  g.userData.pageInfo = () => {
    const b = cur();
    const left = 2 * b.step; // Seitennummern der Doppelseite d: links 2d, rechts 2d+1; am Anfang nur rechts Seite 1
    const pages = b.step === 0 ? '1' : left + 1 > b.N ? `${left}` : `${left}–${left + 1}`;
    const label = tr(pages.includes('–') ? 'book.pages' : 'book.page', { p: pages });
    const next = b.step < b.spreads - 1 ? 'spread' : neighbour(1) ? 'book' : null;
    return { book: readable.indexOf(b), books: readable.length, step: b.step, steps: b.spreads, n: b.N, label, short: tr('book.short', { p: pages }), next, key: `${b.idx}:${b.step}` };
  };
  // Klick aufs offene Buch: rechte Seite = weiter, linke = zurück
  g.userData.hitPage = (raycaster) => {
    const hit = raycaster.intersectObject(cur().book, true)[0];
    if (!hit) return 0;
    return cur().book.worldToLocal(hit.point.clone()).x > -BW / 2 ? 1 : -1;
  };
  // Übersicht: ein bestimmtes Buch antippen öffnet genau dieses
  g.userData.choose = (raycaster) => {
    const hit = raycaster.intersectObject(g, true)[0];
    const b = hit && readable.find((o) => { let m = hit.object; while (m && m !== o.root) m = m.parent; return !!m; });
    if (!b) return;
    if (b.idx !== active && b.step === b.spreads - 1 && b.mark < 0) b.step = 0; // ein fertig gelesenes Buch beginnt wieder vorn
    active = b.idx;
  };
  g.userData.tick = (dt, t, s) => {
    const r = g.parent?.rotation.y ?? 0;
    follow();
    // das nächste Buch hebt erst ab, wenn das vorige fast liegt
    const busy = books.some((b) => b.idx !== active && b.k > 0.45);
    for (const b of books) {
      const mine = b.idx === active;
      const was = b.leaves.map((l) => l.q);
      b.update(dt, { isOpen: s.focused && mine && !busy, target: restOf(b), r, hover: mine && s.hovered && !s.focused ? 0.01 : 0, preload: mine && (s.hovered || s.focused) });
      if (!mine || !s.focused || !b.ready) continue;
      // Papier hört man so schnell, wie es sich bewegt; beim Auflegen ein weicher Schlag
      b.leaves.forEach((l, i) => {
        const d = Math.abs(l.q - (l.heard ?? was[i]));
        const air = l.q > 0.001 && l.q < 0.999;
        if (d < 0.4 && air) rub('page', d / dt / 3.2);
        if (l.aloft && !air && d < 0.4) sfx('pageLand', { gap: 90 });
        l.aloft = air;
        l.heard = l.q;
      });
    }
  };
  g.userData.focusBox = () => {
    const p = g.parent;
    const sc = p.scale.x;
    const center = new THREE.Vector3(p.position.x, p.position.y + 0.36 * sc, p.position.z);
    return { center, size: new THREE.Vector3(BW * 2 * sc, BD * 0.9 * sc, 0.05), fill: 0.78, wFill: 0.98 };
  };
  return g;
}
