// Modelle der Tisch-Gegenstände (prozedural). Konvention siehe objects.js.
// Jedes Modell kann userData.tick(dt, t, { focused, hovered }) für Animationen anbieten.
import * as THREE from 'three';
import { std, rbox, slab, lathe, canvasTex, screenMat, damp, rr } from './util.js';
import { WORKS } from '../content.js';

const alu = (c = '#c9cbd0') => std(c, { metalness: 0.7, roughness: 0.28 });

// Tastatur-Textur (MacBook und externe Tastatur)
let keyTex = null;
function keysTexture() {
  if (keyTex) return keyTex;
  const { ctx, tex } = canvasTex(560, 220);
  ctx.fillStyle = '#b9bcc2';
  ctx.fillRect(0, 0, 560, 220);
  const rows = [14, 14, 13, 12, 9];
  rows.forEach((n, r) => {
    const w = (560 - 16) / n;
    for (let i = 0; i < n; i++) {
      const wide = r === 4 && i === 4 ? w * 1 : w;
      ctx.fillStyle = '#1f1f23';
      rr(ctx, 8 + i * w + 3, 8 + r * 41 + 3, wide - 6, 35, 5);
      ctx.fill();
    }
  });
  keyTex = tex;
  return tex;
}

export function monitor() {
  const g = new THREE.Group();
  const body = rbox(1.0, 0.63, 0.03, 0.014, std('#dcdde1', { roughness: 0.3, metalness: 0.7 }));
  body.position.y = 0.495;
  const bezel = new THREE.Mesh(new THREE.PlaneGeometry(0.985, 0.565), std('#0d0d0f', { roughness: 0.25 }));
  bezel.position.set(0, 0.52, 0.0156);
  // Haftnotiz am Bildschirmrand
  const note = canvasTex(128, 128);
  note.ctx.fillStyle = '#f3d98a';
  note.ctx.fillRect(0, 0, 128, 128);
  note.ctx.fillStyle = '#4a4238';
  note.ctx.font = '17px Georgia, serif';
  ['☐ Build', '☐ Assets', '☐ Render', '☑ Kaffee'].forEach((t, i) => note.ctx.fillText(t, 14, 30 + i * 26));
  const sticky = new THREE.Mesh(new THREE.PlaneGeometry(0.085, 0.085), std('#ffffff', { map: note.tex, roughness: 0.9 }));
  sticky.position.set(0.4, 0.2, 0.02);
  sticky.rotation.set(0.12, 0, -0.04);
  const W = 768;
  const H = 424;
  const { ctx, tex } = canvasTex(W, H);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.965, 0.545), screenMat(tex));
  screen.position.set(0, 0.52, 0.0162);
  screen.name = 'screen';
  const neck = rbox(0.09, 0.32, 0.018, 0.006, alu());
  neck.position.set(0, 0.17, -0.035);
  neck.rotation.x = -0.1;
  const foot = slab(0.3, 0.2, 0.012, 0.03, alu());
  g.add(body, bezel, screen, sticky, neck, foot);

  function draw(active) {
    ctx.fillStyle = '#f4efe6';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#e2dbcf';
    ctx.fillRect(0, 0, W, 38);
    ['#e0685a', '#e5b84a', '#6cba6a'].forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(22 + i * 20, 19, 6, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = '#f4efe6';
    rr(ctx, 230, 8, 308, 22, 11);
    ctx.fill();
    ctx.fillStyle = '#6b635a';
    ctx.font = '14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('nkstudios.ch/arbeiten', W / 2, 24);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#1d1a17';
    ctx.font = '700 44px system-ui, sans-serif';
    ctx.fillText('Arbeiten', 40, 104);
    ctx.fillStyle = '#6b635a';
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillText('Web · 3D · Games', 40, 134);
    WORKS.slice(0, 3).forEach((w, i) => {
      const x = 40 + i * 236;
      const y = i === active ? 160 : 170;
      ctx.fillStyle = w.color;
      rr(ctx, x, y, 216, 150, 14);
      ctx.fill();
      if (i === active) {
        ctx.strokeStyle = '#1d1a17';
        ctx.lineWidth = 4;
        ctx.stroke();
      }
      ctx.fillStyle = '#1d1a17';
      ctx.font = '600 20px system-ui, sans-serif';
      ctx.fillText(w.title, x, y + 182);
      ctx.fillStyle = '#6b635a';
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillText(w.sub, x, y + 204);
    });
    tex.needsUpdate = true;
  }
  let last = -1;
  g.userData.tick = (dt, t) => {
    const a = Math.floor(t / 3) % 3;
    if (a !== last) draw((last = a));
  };
  draw(0);
  return g;
}

export function macbook() {
  const g = new THREE.Group();
  const base = slab(0.34, 0.24, 0.013, 0.014, alu('#8b8d93'));
  const keys = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.115), std('#ffffff', { map: keysTexture(), roughness: 0.6 }));
  keys.rotation.x = -Math.PI / 2;
  keys.position.set(0, 0.0134, -0.04);
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.07), std('#a9acb2', { roughness: 0.25, metalness: 0.4 }));
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(0, 0.0134, 0.07);

  const lid = new THREE.Group();
  const lidBox = slab(0.34, 0.24, 0.007, 0.014, alu('#8b8d93'));
  lidBox.position.z = -0.12;
  const W = 640;
  const H = 420;
  const { ctx, tex } = canvasTex(W, H);
  const bezel = new THREE.Mesh(new THREE.PlaneGeometry(0.33, 0.228), std('#0c0c0e', { roughness: 0.3 }));
  bezel.rotation.x = -Math.PI / 2;
  bezel.position.set(0, 0.0072, -0.12);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.316, 0.207), screenMat(tex));
  screen.rotation.x = -Math.PI / 2;
  screen.position.set(0, 0.0075, -0.122);
  screen.name = 'screen';
  lid.add(lidBox, bezel, screen);
  lid.position.set(0, 0.013, -0.12);
  g.add(base, keys, pad, lid);

  const CODE = [
    ['// skills.js', '#6b7280'],
    ['const nils = {', '#e5e7eb'],
    ["  role: 'Media Engineer',", '#7dd3fc'],
    ["  based: 'Zürich',", '#7dd3fc'],
    ['  skills: [', '#e5e7eb'],
    ["    'JavaScript', 'three.js',", '#fca5a5'],
    ["    'Node.js', 'PostgreSQL',", '#fca5a5'],
    ["    'Blender', 'UX/UI',", '#fca5a5'],
    ['  ],', '#e5e7eb'],
    ['};', '#e5e7eb'],
    ['export default nils;', '#c4b5fd'],
  ];
  const total = CODE.reduce((n, l) => n + l[0].length, 0);
  function draw(chars) {
    ctx.fillStyle = '#1e1e24';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#15151a';
    ctx.fillRect(0, 0, W, 34);
    ctx.fillStyle = '#9ca3af';
    ctx.font = '15px ui-monospace, Menlo, monospace';
    ctx.fillText('skills.js', 18, 22);
    ctx.font = '21px ui-monospace, Menlo, monospace';
    let left = chars;
    CODE.forEach(([line, color], i) => {
      ctx.fillStyle = '#4b5563';
      ctx.fillText(String(i + 1).padStart(2, ' '), 14, 70 + i * 30);
      if (left <= 0) return;
      const part = line.slice(0, left);
      ctx.fillStyle = color;
      ctx.fillText(part, 58, 70 + i * 30);
      if (left < line.length) {
        ctx.fillStyle = '#e5e7eb';
        ctx.fillRect(58 + ctx.measureText(part).width + 2, 52 + i * 30, 10, 22);
      }
      left -= line.length;
    });
    tex.needsUpdate = true;
  }
  let lastChars = -1;
  let angle = 1.75;
  g.userData.tick = (dt, t, s) => {
    // Deckel klappt beim Hover/Fokus weiter auf
    angle = damp(angle, s.focused || s.hovered ? 1.3 : 1.68, 6, dt);
    lid.rotation.x = angle;
    const chars = Math.min(total, Math.floor((t * 16) % (total + 80)));
    if (chars !== lastChars) draw((lastChars = chars));
  };
  lid.rotation.x = angle;
  draw(0);
  return g;
}

export function card() {
  const g = new THREE.Group();
  const c = new THREE.Group();
  c.name = 'card';
  const paper = slab(0.085, 0.055, 0.0014, 0.004, std('#f4efe6', { roughness: 0.9 }));
  const { ctx, tex } = canvasTex(340, 220);
  ctx.fillStyle = '#f4efe6';
  ctx.fillRect(0, 0, 340, 220);
  ctx.fillStyle = '#e0a23e';
  ctx.fillRect(24, 28, 46, 8);
  ctx.fillStyle = '#1d1a17';
  ctx.font = '700 30px system-ui, sans-serif';
  ctx.fillText('Nils Kindlimann', 24, 84);
  ctx.fillStyle = '#6b635a';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Media Engineer', 24, 114);
  ctx.fillText('nkstudios.ch', 24, 190);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.083, 0.0537), std('#ffffff', { map: tex, roughness: 0.9 }));
  face.rotation.x = -Math.PI / 2;
  face.position.y = 0.0016;
  c.add(paper, face);
  g.add(c);
  return g;
}

export function lamp() {
  const g = new THREE.Group();
  const white = new THREE.MeshPhysicalMaterial({ color: '#f6efe4', roughness: 0.25, clearcoat: 0.6, clearcoatRoughness: 0.2 });
  const ring = lathe([[0, 0], [0.062, 0], [0.064, 0.004], [0.064, 0.016], [0.058, 0.02], [0, 0.02]], std('#d9d9de', { metalness: 0.95, roughness: 0.15 }));
  const stem = lathe([[0, 0.02], [0.05, 0.02], [0.046, 0.12], [0.05, 0.17], [0, 0.17]], white);
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshPhysicalMaterial({ color: '#f7e7cf', emissive: '#ffcf96', emissiveIntensity: 1.25, roughness: 0.3, clearcoat: 0.5, side: THREE.DoubleSide }),
  );
  cap.scale.y = 0.62;
  cap.position.y = 0.165;
  cap.name = 'cap';
  cap.userData.noShadow = true;
  const light = new THREE.PointLight('#ffc27a', 1.2, 3.4, 1.5);
  light.position.set(0, 0.2, 0);
  light.castShadow = true;
  light.shadow.mapSize.set(512, 512);
  light.shadow.radius = 5;
  light.name = 'light';
  g.add(ring, stem, cap, light);
  return g;
}

// Keramikvase mit Zweig (ersetzt die Topfpflanze, gleiche id 'plant')
export function plant() {
  const g = new THREE.Group();
  const vase = lathe([[0, 0], [0.05, 0], [0.075, 0.03], [0.08, 0.075], [0.055, 0.12], [0.04, 0.135], [0.058, 0.17], [0.05, 0.215], [0.034, 0.23], [0.03, 0.23], [0.03, 0.1], [0, 0.1]], std('#e7dccb', { roughness: 0.55, side: THREE.DoubleSide }));
  g.add(vase);
  const branch = new THREE.Group();
  branch.position.y = 0.2;
  const wood = std('#5b4a36', { roughness: 0.8 });
  const leafGeo = new THREE.SphereGeometry(1, 10, 6);
  const leafMat = [std('#55763f', { roughness: 0.6 }), std('#6a8c4c', { roughness: 0.6 })];
  const twigs = [
    [[0, 0, 0], [0.03, 0.14, 0.01], [0.1, 0.27, 0.0], [0.2, 0.36, -0.02]],
    [[0, 0, 0], [-0.01, 0.12, 0.02], [-0.06, 0.24, 0.03], [-0.09, 0.36, 0.0]],
    [[0.03, 0.14, 0.01], [0.09, 0.19, 0.05], [0.17, 0.21, 0.07]],
    [[-0.06, 0.24, 0.03], [0.0, 0.31, 0.05], [0.04, 0.39, 0.04]],
  ];
  twigs.forEach((pts, ti) => {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    branch.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.0035, 6), wood));
    const n = ti < 2 ? 6 : 3;
    for (let i = 1; i <= n; i++) {
      const u = 0.25 + (i / n) * 0.75;
      const pos = curve.getPoint(u);
      const leaf = new THREE.Mesh(leafGeo, leafMat[(i + ti) % 2]);
      leaf.scale.set(0.02, 0.003, 0.034);
      const side = i % 2 ? 1 : -1;
      leaf.position.copy(pos).add(new THREE.Vector3(side * 0.022, 0.006, side * 0.012));
      leaf.rotation.set(0.5 * side, ti + i * 1.3, 0.5 * side);
      branch.add(leaf);
    }
  });
  g.add(branch);
  g.userData.tick = (dt, t) => {
    branch.rotation.z = Math.sin(t * 0.7) * 0.012;
  };
  return g;
}

export function mug() {
  const g = new THREE.Group();
  // Aufdruck: kleiner Pixel-Alien
  const { ctx, tex } = canvasTex(256, 64);
  ctx.fillStyle = '#f3efe8';
  ctx.fillRect(0, 0, 256, 64);
  const px = ['  x     x  ', '   x   x   ', '  xxxxxxx  ', ' xx xxx xx ', 'xxxxxxxxxxx', 'x xxxxxxx x', 'x x     x x', '   xx xx   '];
  ctx.fillStyle = '#1d1a17';
  for (const ox of [50, 178]) px.forEach((row, y) => [...row].forEach((c, x) => { if (c === 'x') ctx.fillRect(ox + x * 3, 20 + y * 3, 3, 3); }));
  const coaster = lathe([[0, 0], [0.058, 0], [0.058, 0.006], [0, 0.006]], std('#e3d6c3', { roughness: 0.8 }));
  const cup = new THREE.Group();
  cup.position.y = 0.006;
  const body = lathe([[0, 0], [0.036, 0], [0.04, 0.008], [0.04, 0.086], [0.036, 0.086], [0.035, 0.012], [0, 0.012]], std('#ffffff', { map: tex, roughness: 0.3, side: THREE.DoubleSide }));
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.0352, 20), std('#3b2416', { roughness: 0.2 }));
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.y = 0.074;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0055, 8, 16, Math.PI), std('#f3efe8', { roughness: 0.3 }));
  handle.rotation.z = -Math.PI / 2;
  handle.position.set(0.04, 0.046, 0);
  cup.add(body, coffee, handle);
  g.add(coaster, cup);
  const st = canvasTex(64, 64);
  const grad = st.ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,0.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  st.ctx.fillStyle = grad;
  st.ctx.fillRect(0, 0, 64, 64);
  const puffs = [0, 1, 2].map((i) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: st.tex, transparent: true, depthWrite: false }));
    g.add(sp);
    return { s: sp, ph: i / 3 };
  });
  g.userData.tick = (dt, t) => {
    for (const p of puffs) {
      const k = (t * 0.22 + p.ph) % 1;
      p.s.position.set(Math.sin(k * 6 + p.ph * 9) * 0.012, 0.1 + k * 0.12, 0);
      p.s.scale.setScalar(0.03 + k * 0.05);
      p.s.material.opacity = Math.sin(k * Math.PI) * 0.5;
    }
  };
  return g;
}

export function mouse() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), std('#e8e6e1', { roughness: 0.3 }));
  body.scale.set(0.03, 0.017, 0.052);
  body.position.y = 0.012;
  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.005, 10), std('#2b2b2e'));
  wheel.rotation.z = Math.PI / 2;
  wheel.position.set(0, 0.027, -0.018);
  g.add(body, wheel);
  return g;
}

export function keyboard() {
  const g = new THREE.Group();
  const base = slab(0.3, 0.115, 0.008, 0.01, alu());
  const keys = new THREE.Mesh(new THREE.PlaneGeometry(0.29, 0.105), std('#ffffff', { map: keysTexture(), roughness: 0.6 }));
  keys.rotation.x = -Math.PI / 2;
  keys.position.y = 0.0084;
  g.add(base, keys);
  g.rotation.x = 0.03;
  const wrap = new THREE.Group();
  wrap.add(g);
  return wrap;
}
