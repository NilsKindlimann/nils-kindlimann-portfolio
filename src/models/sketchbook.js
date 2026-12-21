// Stapel aus drei Skizzenbüchern. Das oberste hebt sich beim Fokus, klappt auf und lässt sich durchblättern.
// Ist ein Buch durchgesehen, legt es sich neben den Stapel und das nächste kommt hoch.
import * as THREE from 'three';
import { std, slab, rbox, canvasTex, damp } from './util.js';
import { SKETCH_BOOKS } from '../content.js';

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
  { right: { doodle: 'cube', caption: 'Platzhalter' } },
  { left: { doodle: 'phone', caption: 'Scans folgen' }, right: { doodle: 'cat', caption: 'Scans folgen' } },
  { left: { doodle: 'lamp', caption: 'Scans folgen' }, right: { doodle: 'cube', caption: 'Scans folgen' } },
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
  if (!src) return tex; // leere Seite: nur Papier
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
const CURL = 7.5; // Biegung mitten im Umblättern: Aussenkante hängt nach (~80°)
const LIFT = 0.45; // in Ruhe: Aussenkante hebt sich leicht wie echtes Papier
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
  const turnG = new THREE.Group(); // dreht das offene Buch, wenn quer gezeichnet wurde (wie ein echtes Buch drehen)
  root.add(tilt);
  tilt.add(turnG);
  turnG.add(book);
  const turns = spreads.map((sp) => THREE.MathUtils.degToRad(sp.turn ?? 0));

  const coverMat = std(def.color, { roughness: 0.85 });
  const back = slab(BW, BD, 0.004, 0.005, coverMat);
  const block = rbox(BW - 0.008, 0.011, BD - 0.01, 0.002, std('#efe7d6'));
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
  const leaves = Array.from({ length: L }, (_, i) => {
    const pivot = new THREE.Group();
    pivot.position.set(-BW / 2 + 0.002, pivotY, 0);
    // Geometrie direkt im Drehpunkt-Raum (x = Abstand vom Rücken), damit sie sich biegen lässt
    const fg = new THREE.PlaneGeometry(pw, pd, 28, 1).rotateX(-Math.PI / 2).translate(pw / 2, 0, 0);
    // Rückseite um 180° gedreht, damit sie nach dem Umblättern aufrecht steht
    const rg = new THREE.PlaneGeometry(pw, pd, 28, 1).rotateZ(Math.PI).rotateX(Math.PI / 2).translate(pw / 2, -EPS * 0.3, 0);
    const front = new THREE.Mesh(fg, pageMat(blank));
    const rear = new THREE.Mesh(rg, pageMat(blank));
    for (const m of [front, rear]) {
      m.userData.noShadow = true;
      m.userData.flat = m.geometry.attributes.position.array.slice();
    }
    pivot.add(front, rear);
    pivot.visible = false;
    book.add(pivot);
    return { pivot, i, a: 0, meshes: [front, rear], kappa: null, h: null };
  });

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

  // Seite biegen: Bogen mit Krümmung kappa ab dem Rücken (x = Bogenlänge, y = Abstand zur Mittelfläche)
  // h = Höhe der Seite über dem Rücken (Stapel); die Seite steigt im Bund vom Rücken auf diese Höhe an
  function bend(leaf, kappa, hgt) {
    if (leaf.kappa !== null && Math.abs(leaf.kappa - kappa) < 0.01 && Math.abs(leaf.h - hgt) < 0.00005) return;
    leaf.kappa = kappa;
    leaf.h = hgt;
    for (const m of leaf.meshes) {
      const src = m.userData.flat;
      const pos = m.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const u = src[i * 3];
        const g = Math.min(1, u / GUTTER);
        const h = src[i * 3 + 1] + hgt * Math.sin((g * Math.PI) / 2);
        let x = u;
        let yy = h;
        if (Math.abs(kappa) > 1e-3) {
          const t = kappa * u;
          x = Math.sin(t) / kappa - h * Math.sin(t);
          yy = (1 - Math.cos(t)) / kappa + h * Math.cos(t);
        }
        pos.setXYZ(i, x, yy, src[i * 3 + 2]);
      }
      pos.needsUpdate = true;
      m.geometry.computeVertexNormals();
      m.geometry.computeBoundingSphere();
    }
  }

  const b = {
    idx, root, book, N,
    height: pivotY + thick + EPS + 0.0045, // Höhe des geschlossenen Buchs
    spreads: N ? Math.floor(N / 2) + 1 : 0, // Doppelseite d: links Seite 2d-1, rechts Seite 2d; Doppelseite 0: Deckel innen + Seite 0
    step: 0,
    k: 0,
    coverA: 0,
    turn: 0,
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
      // quer gezeichnete Doppelseite: Buch drehen und etwas kleiner, damit es ins Bild passt
      b.turn = damp(b.turn, open ? turns[b.step] ?? 0 : 0, 4, dt);
      turnG.rotation.y = b.turn;
      turnG.scale.setScalar(1 - 0.36 * Math.abs(Math.sin(b.turn)));
      coverPivot.rotation.z = b.coverA;
      coverBody.position.y = (thick + EPS) * (1 + Math.cos(b.coverA)) / 2;
      const shut = b.coverA < 0.004;
      filler.visible = shut;
      if (shut && !isOpen && !preload) unload();
      leaves.forEach((l, i) => {
        l.pivot.visible = !shut;
        if (shut) { l.a = 0; return; }
        const target2 = open && b.coverA > 2.6 && i < b.step ? Math.PI : 0;
        l.a = damp(l.a, target2, 3.6, dt); // etwas langsamer, damit man die Biegung sieht
        l.pivot.rotation.z = l.a;
        // beim Drehen nachhängen (negativ), in Ruhe links und rechts leicht nach oben gewölbt
        // Stapelhöhe rechts (ungeblättert) bzw. links (geblättert); links zeigt die Seite nach unten (gedreht)
        const w = (1 - Math.cos(l.a)) / 2;
        const hgt = (L - i) * EPS * (1 - w) - (i + 1) * EPS * w;
        bend(l, -CURL * Math.sin(l.a) + LIFT * Math.cos(l.a) * (b.coverA > 0.3 ? 1 : 0), hgt);
      });
    },
  };
  return b;
}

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
  g.userData.pageInfo = () => {
    const b = cur();
    const left = 2 * b.step; // Seitennummern der Doppelseite d: links 2d, rechts 2d+1; am Anfang nur rechts Seite 1
    const label = b.step === 0 ? 'Seite 1' : left + 1 > b.N ? `Seite ${left}` : `Seiten ${left}–${left + 1}`;
    const next = b.step < b.spreads - 1 ? 'spread' : neighbour(1) ? 'book' : null;
    return { book: readable.indexOf(b), books: readable.length, step: b.step, steps: b.spreads, n: b.N, label, next, key: `${b.idx}:${b.step}` };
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
    if (b.idx !== active && b.step === b.spreads - 1) b.step = 0; // ein fertig gelesenes Buch beginnt wieder vorn
    active = b.idx;
  };
  g.userData.tick = (dt, t, s) => {
    const r = g.parent?.rotation.y ?? 0;
    // das nächste Buch hebt erst ab, wenn das vorige fast liegt
    const busy = books.some((b) => b.idx !== active && b.k > 0.45);
    for (const b of books) {
      const mine = b.idx === active;
      b.update(dt, { isOpen: s.focused && mine && !busy, target: restOf(b), r, hover: mine && s.hovered && !s.focused ? 0.01 : 0, preload: mine && (s.hovered || s.focused) });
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
