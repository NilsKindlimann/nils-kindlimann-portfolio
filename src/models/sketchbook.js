// Skizzenbuch-Stapel. Das oberste Buch hebt sich beim Fokus, klappt auf und lässt sich durchblättern.
import * as THREE from 'three';
import { std, slab, rbox, canvasTex, damp } from './util.js';
import { SKETCHES } from '../content.js';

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

function pageTexture(sk, n, total) {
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
const pageMat = (tex) => std('#ddd6c9', { map: tex, roughness: 0.95, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.22 });

export function createSketchbook() {
  const g = new THREE.Group();
  // Das Buch liegt aufgeschlagen auf dem Tisch. yaw (Höhe, zur Kamera drehen) > tilt (aufrichten) > Buch
  const yaw = new THREE.Group();
  const tilt = new THREE.Group();
  const book = new THREE.Group();
  book.position.x = BW / 2; // Bund in der Mitte
  g.add(yaw);
  yaw.add(tilt);
  tilt.add(book);

  const leather = std('#5a2f26', { roughness: 0.7 });
  const base = slab(BW * 2 + 0.012, BD + 0.008, 0.004, 0.006, leather);
  base.position.x = -BW / 2;
  const rightBlock = rbox(BW - 0.008, 0.011, BD - 0.01, 0.002, std('#efe7d6'));
  rightBlock.position.set(0.002, 0.0096, 0);
  const leftBlock = rbox(BW - 0.008, 0.007, BD - 0.01, 0.002, std('#efe7d6'));
  leftBlock.position.set(-BW - 0.002, 0.0076, 0);
  book.add(base, rightBlock, leftBlock);

  // linke Seite: Notizen
  const left = canvasTex(PW, PH);
  paper(left.ctx);
  left.ctx.fillStyle = '#3d3832';
  left.ctx.font = 'italic 34px Georgia, serif';
  ['☐ UI-Ideen', '☐ Level-Flow', '☐ 3D Polish', '☑ Katze streicheln'].forEach((t, i) => left.ctx.fillText(t, 70, 140 + i * 62));
  const pw = BW - 0.012;
  const pd = BD - 0.014;
  const leftPage = new THREE.Mesh(new THREE.PlaneGeometry(pw, pd), pageMat(left.tex));
  leftPage.rotation.x = -Math.PI / 2;
  leftPage.position.set(-BW - 0.002, 0.0113, 0);
  leftPage.userData.noShadow = true;
  // Stift und Lesebändchen
  const pen = new THREE.Group();
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.12, 10), std('#16161a', { roughness: 0.3, metalness: 0.4 }));
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.0045, 0.016, 10), std('#c9a45a', { metalness: 0.9, roughness: 0.25 }));
  tip.position.y = 0.068;
  const clip = new THREE.Mesh(new THREE.CylinderGeometry(0.0048, 0.0048, 0.012, 10), std('#c9a45a', { metalness: 0.9, roughness: 0.25 }));
  clip.position.y = -0.03;
  pen.add(barrel, tip, clip);
  pen.rotation.set(Math.PI / 2, 0, 0.9);
  pen.position.set(-BW - 0.01, 0.017, 0.06);
  const ribbon = new THREE.Mesh(new THREE.PlaneGeometry(0.012, 0.07), std('#b5432f', { roughness: 0.8, side: THREE.DoubleSide }));
  ribbon.rotation.x = -Math.PI / 2;
  ribbon.position.set(-BW / 2 + 0.004, 0.0045, BD / 2 + 0.03);
  book.add(leftPage, pen, ribbon);

  const N = SKETCHES.length;
  const pivotY = 0.0156;
  const { ctx: bctx, tex: blank } = canvasTex(64, 90);
  bctx.fillStyle = '#f3ecdd';
  bctx.fillRect(0, 0, 64, 90);
  const leaves = SKETCHES.map((sk, i) => {
    const pivot = new THREE.Group();
    pivot.position.set(-BW / 2 + 0.002, pivotY, 0);
    const y = (N - i) * EPS;
    const front = new THREE.Mesh(new THREE.PlaneGeometry(pw, pd), pageMat(pageTexture(sk, i + 1, N)));
    front.rotation.x = -Math.PI / 2;
    front.position.set(pw / 2, y, 0);
    const rear = new THREE.Mesh(new THREE.PlaneGeometry(pw, pd), pageMat(blank));
    rear.rotation.x = Math.PI / 2;
    rear.position.set(pw / 2, y - EPS * 0.3, 0);
    for (const m of [front, rear]) m.userData.noShadow = true;
    pivot.add(front, rear);
    book.add(pivot);
    return { pivot, a: 0 };
  });

  let page = 0;
  let k = 0;
  g.userData.page = (dir) => {
    page = Math.min(N - 1, Math.max(0, page + dir));
    return page;
  };
  g.userData.pageInfo = () => ({ i: page, n: N, caption: SKETCHES[page]?.caption ?? '' });
  // Klick aufs Buch: rechte Seite = weiter, linke = zurück
  g.userData.hitPage = (raycaster) => {
    const hit = raycaster.intersectObject(book, true)[0];
    if (!hit) return 0;
    return book.worldToLocal(hit.point.clone()).x > -BW / 2 ? 1 : -1;
  };
  g.userData.tick = (dt, t, s) => {
    if (!s.focused) page = 0;
    k = damp(k, s.focused ? 1 : 0, 4.5, dt);
    const r = g.parent?.rotation.y ?? 0;
    yaw.position.y = k * 0.3 + (s.hovered && !s.focused ? 0.01 : 0);
    yaw.rotation.y = -r * k;
    tilt.rotation.x = k * 1.05;
    pen.visible = k < 0.2; // Stift bleibt auf dem Tisch-Zustand, verschwindet beim Aufheben
    leaves.forEach((l, i) => {
      l.a = damp(l.a, s.focused && i < page ? Math.PI * 0.995 : 0, 9, dt);
      l.pivot.rotation.z = l.a;
    });
  };
  g.userData.focusBox = () => {
    const p = g.parent;
    const s = p.scale.x;
    return { center: new THREE.Vector3(p.position.x, p.position.y + 0.31 * s, p.position.z), size: new THREE.Vector3(BW * 2 * s, BD * 0.9 * s, 0.05), fill: 0.78 };
  };
  return g;
}
