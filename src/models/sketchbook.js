// Skizzenbuch-Stapel. Das oberste Buch hebt sich beim Fokus, klappt auf und lässt sich durchblättern.
import * as THREE from 'three';
import { std, slab, rbox, canvasTex, damp } from './util.js';
import { SKETCH_SPREADS, SKETCH_COVER } from '../content.js';

// Doppelseiten → Seitenliste: Seite 0 rechts am Anfang, danach je links/rechts.
// Eine breite Skizze wird auf die linke und rechte Hälfte verteilt.
const VIEWS = [];
const SKETCHES = [{ src: SKETCH_SPREADS[0].right, fit: 'full' }];
for (const sp of SKETCH_SPREADS.slice(1)) {
  if (sp.wide) {
    SKETCHES.push({ wide: sp.wide, half: 0 }, { wide: sp.wide, half: 1 });
    VIEWS.push('double');
  } else {
    SKETCHES.push(sp.left ? { src: sp.left, fit: 'full' } : { blank: true }, sp.right ? { src: sp.right, fit: 'full' } : { blank: true });
    VIEWS.push(sp.view ?? 'single');
  }
}

const BW = 0.2; // Buchbreite
const BD = 0.28; // Buchtiefe
const PW = 512;
const PH = 716;
const EPS = 0.0006;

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
    const k = Math.min((SW * 2 - 70) / img.width, (SH - 70) / img.height);
    const w = img.width * k;
    const h = img.height * k;
    ctx.drawImage(img, SW - w / 2 - half * SW, (SH - h) / 2 - 10, w, h);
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

export function createSketchbook() {
  const g = new THREE.Group();
  // zwei geschlossene Bücher unten
  [['#2f4858', 0.25, 0.33, -0.1], ['#a23b2a', 0.23, 0.31, 0.08]].forEach(([c, w, d, r], i) => {
    const b = new THREE.Group();
    const cover = slab(w, d, 0.025, 0.006, std(c, { roughness: 0.85 }));
    const pages = rbox(w - 0.008, 0.019, d - 0.008, 0.002, std('#efe7d6'));
    pages.position.set(0.004, 0.0125, 0);
    b.add(cover, pages);
    b.position.y = i * 0.0252;
    b.rotation.y = r;
    g.add(b);
  });

  // oberstes Buch: yaw (Höhe, zur Kamera drehen) > tilt (aufrichten) > Buch
  const yaw = new THREE.Group();
  const tilt = new THREE.Group();
  const book = new THREE.Group();
  yaw.position.y = 0.0505;
  yaw.rotation.y = 0.14;
  g.add(yaw);
  yaw.add(tilt);
  tilt.add(book);

  const coverMat = std('#b8441f', { roughness: 0.85 }); // Rückseite und Kanten: Orange wie das echte Buch
  const back = slab(BW, BD, 0.004, 0.005, coverMat);
  const block = rbox(BW - 0.008, 0.011, BD - 0.01, 0.002, std('#efe7d6'));
  block.position.set(0.002, 0.0096, 0);
  book.add(back, block);

  const N = SKETCHES.length; // Seiten
  const L = Math.ceil(N / 2); // Blätter: Vorderseite = Seite 2i (rechts), Rückseite = Seite 2i+1 (links nach dem Umblättern)
  const pivotY = 0.0156;
  const { ctx: bctx, tex: blank } = canvasTex(64, 90);
  bctx.fillStyle = '#f3ecdd';
  bctx.fillRect(0, 0, 64, 90);
  const pw = BW - 0.012;
  const pd = BD - 0.014;
  const leaves = Array.from({ length: L }, (_, i) => {
    const pivot = new THREE.Group();
    pivot.position.set(-BW / 2 + 0.002, pivotY, 0);
    const y = (L - i) * EPS;
    const a = 2 * i;
    const b = 2 * i + 1;
    // Geometrie direkt im Drehpunkt-Raum (x = Abstand vom Rücken), damit sie sich biegen lässt
    const fg = new THREE.PlaneGeometry(pw, pd, 28, 1).rotateX(-Math.PI / 2).translate(pw / 2, y, 0);
    // Rückseite um 180° gedreht, damit sie nach dem Umblättern aufrecht steht
    const rg = new THREE.PlaneGeometry(pw, pd, 28, 1).rotateZ(Math.PI).rotateX(Math.PI / 2).translate(pw / 2, y - EPS * 0.3, 0);
    const front = new THREE.Mesh(fg, pageMat(pageTexture(SKETCHES[a], a + 1, N)));
    const rear = new THREE.Mesh(rg, pageMat(b < N ? pageTexture(SKETCHES[b], b + 1, N) : blank));
    for (const m of [front, rear]) {
      m.userData.noShadow = true;
      m.userData.flat = m.geometry.attributes.position.array.slice();
    }
    pivot.add(front, rear);
    book.add(pivot);
    return { pivot, a: 0, meshes: [front, rear], kappa: null };
  });

  const coverPivot = new THREE.Group();
  coverPivot.position.set(-BW / 2, pivotY, 0);
  const coverY = (L + 1) * EPS;
  const cover = slab(BW, BD, 0.004, 0.005, coverMat);
  cover.position.set(BW / 2, coverY, 0);
  // Deckel aussen: eingescanntes Titelbild; innen: die Innenseite (sieht man links, wenn das Buch offen ist)
  const cw = BW - 0.006;
  const cd = BD - 0.006;
  const frontArt = new THREE.Mesh(new THREE.PlaneGeometry(cw, cd).rotateX(-Math.PI / 2), pageMat(scanTexture(SKETCH_COVER.front)));
  frontArt.position.set(BW / 2, coverY + 0.0042, 0);
  const insideArt = new THREE.Mesh(new THREE.PlaneGeometry(cw, cd).rotateZ(Math.PI).rotateX(Math.PI / 2), pageMat(scanTexture(SKETCH_COVER.inside)));
  insideArt.position.set(BW / 2, coverY - 0.0002, 0);
  for (const m of [frontArt, insideArt]) m.userData.noShadow = true;
  coverPivot.add(cover, frontArt, insideArt);
  book.add(coverPivot);

  // Schritte durchs Buch: Doppelseite d zeigt links Seite 2d-1, rechts Seite 2d.
  // Start: Seite 1 allein; danach je nach SKETCH_VIEWS die ganze Doppelseite oder links, dann rechts.
  const STEPS = [{ spread: 0, side: 'right' }];
  const hasPage = (i) => i < N && !SKETCHES[i].blank;
  for (let d = 1; 2 * d - 1 < N; d++) {
    const hasLeft = hasPage(2 * d - 1);
    const hasRight = hasPage(2 * d);
    if (!hasLeft && !hasRight) continue;
    if (VIEWS[d - 1] === 'double' && hasLeft && hasRight) STEPS.push({ spread: d, side: 'both' });
    else {
      if (hasLeft) STEPS.push({ spread: d, side: 'left' });
      if (hasRight) STEPS.push({ spread: d, side: 'right' });
    }
  }
  // Seite biegen: Bogen mit Krümmung kappa ab dem Rücken (x = Bogenlänge, y = Abstand zur Mittelfläche)
  function bend(leaf, kappa) {
    if (leaf.kappa !== null && Math.abs(leaf.kappa - kappa) < 0.01) return;
    leaf.kappa = kappa;
    for (const m of leaf.meshes) {
      const src = m.userData.flat;
      const pos = m.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const u = src[i * 3];
        const h = src[i * 3 + 1];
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
  const CURL = 7.5; // Biegung mitten im Umblättern: Aussenkante hängt nach (~80°)
  const LIFT = 0.45; // in Ruhe: Aussenkante hebt sich leicht wie echtes Papier

  let step = 0;
  let k = 0;
  let coverA = 0;
  const cur = () => STEPS[step];
  g.userData.page = (dir) => {
    step = Math.min(STEPS.length - 1, Math.max(0, step + dir));
    return step;
  };
  g.userData.pageInfo = () => {
    const { spread, side } = cur();
    const left = 2 * spread; // Seitennummer links (Doppelseite d: links 2d, rechts 2d+1; am Anfang nur rechts Seite 1)
    const label = side === 'both' ? `Seiten ${left}–${left + 1}` : `Seite ${side === 'left' ? left : left + 1}`;
    const nxt = STEPS[step + 1];
    return { step, steps: STEPS.length, spread, side, n: N, label, next: !nxt ? null : nxt.spread === spread ? 'right' : 'spread' };
  };
  // Klick aufs offene Buch: rechte Hälfte des sichtbaren Bereichs = weiter, linke = zurück
  g.userData.hitPage = (raycaster) => {
    const hit = raycaster.intersectObject(book, true)[0];
    if (!hit) return 0;
    const mid = { both: -BW / 2, right: 0, left: -BW }[cur().side];
    return book.worldToLocal(hit.point.clone()).x > mid ? 1 : -1;
  };
  g.userData.tick = (dt, t, s) => {
    if (!s.focused) step = 0;
    k = damp(k, s.focused ? 1 : 0, 4.5, dt);
    const r = g.parent?.rotation.y ?? 0;
    yaw.position.y = 0.0505 + k * 0.3 + (s.hovered && !s.focused ? 0.01 : 0);
    yaw.rotation.y = 0.14 * (1 - k) - r * k;
    tilt.rotation.x = k * 1.05;
    book.position.x = k * (BW / 2);
    const open = s.focused && k > 0.7;
    coverA = damp(coverA, open ? Math.PI * 0.995 : 0, open ? 5 : 4, dt);
    coverPivot.rotation.z = coverA;
    leaves.forEach((l, i) => {
      const target = open && coverA > 2.6 && i < cur().spread ? Math.PI * 0.995 : 0;
      l.a = damp(l.a, target, 3.6, dt); // etwas langsamer, damit man die Biegung sieht
      l.pivot.rotation.z = l.a;
      // beim Drehen nachhängen (negativ), in Ruhe links und rechts leicht nach oben gewölbt
      bend(l, -CURL * Math.sin(l.a) + LIFT * Math.cos(l.a) * (coverA > 0.3 ? 1 : 0));
    });
  };
  g.userData.focusBox = (mobile) => {
    const p = g.parent;
    const s = p.scale.x;
    const center = new THREE.Vector3(p.position.x, p.position.y + 0.36 * s, p.position.z);
    // Die Kamera rahmt den aktuellen Schritt: ganze Doppelseite oder nur die linke/rechte Seite
    const side = cur().side;
    if (side === 'both') return { center, size: new THREE.Vector3(BW * 2 * s, BD * 0.9 * s, 0.05), fill: 0.78, wFill: 0.98 };
    center.x += (side === 'left' ? -BW / 2 : BW / 2) * s;
    return { center, size: new THREE.Vector3(BW * s, BD * 0.9 * s, 0.05), fill: mobile ? 0.78 : 0.82, wFill: 0.96 };
  };
  return g;
}
