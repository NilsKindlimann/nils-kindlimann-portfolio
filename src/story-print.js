// Das Foto der Plattenkamera: eine Stunde belichtet. Was still war, ist scharf, was sich bewegt hat, ist durchsichtig oder weg.
// Entsteht einmal, nach dem Schluss (oder beim nächsten Laden): mehrere kleine Aufnahmen desselben Zimmers, je Bild eine,
// auf der Grafikkarte übereinandergelegt und als graues JPEG von höchstens 60 kB gespeichert. Der Besucher ist die weiche
// Form auf dem Stuhl. Geht etwas schief (Speicher gesperrt, Grafik verloren), gilt das fertige Bild aus public/story/.
import * as THREE from 'three';
import { ROOM } from './models/room-size.js';

export const KEY = 'nk-story-print-v1';
const { FLOOR } = ROOM;
const W = 960;
const H = 720;
const SHOTS = 12;
const LIMIT = 80000; // Zeichen der Data-URL: 60 kB als Bild
const EYE = { pos: [3.35, 0.72, 0.22], at: [-2.2, -0.14, 1.12], fov: 30 };
const SEAT = [-0.05, 1.2]; // Stuhl vor dem Tisch, [x, z]

/** Wie die Stufen verteilt sind: dunkelstes und hellstes Prozent werden Schwarz und Weiss (rein, getestet) */
export function levels(hist, total, lo = 0.01, hi = 0.985) {
  let n = 0;
  let a = 0;
  let b = 255;
  for (let i = 0; i < 256; i++) { n += hist[i]; if (n <= total * lo) a = i; if (n <= total * hi) b = i; }
  return [a, Math.max(a + 24, b)];
}
/** Gespeichertes Foto lesen; nur gültig, wenn es zu diesem Schluss gehört (rein, getestet) */
export function readPrint(json, end, at) {
  try { const p = JSON.parse(json); return p?.end === end && p.at === at && /^data:image\/jpeg;base64,/.test(p.img) ? p.img : null; } catch { return null; }
}

/** Drehstuhl und Besucher: nur im Foto zu sehen */
function sitter() {
  const g = new THREE.Group();
  g.name = 'story-chair';
  const dark = new THREE.MeshStandardMaterial({ color: '#4a3a2c', roughness: 0.7 });
  const steel = new THREE.MeshStandardMaterial({ color: '#8d8a84', roughness: 0.35, metalness: 0.6 });
  const add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0, to = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); to.add(o); return o; };
  const cushion = (w, h, d, r) => { const s = new THREE.Shape(); const [a, b] = [w / 2, d / 2]; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b); return new THREE.ExtrudeGeometry(s, { depth: h, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3 }); };
  add(cushion(0.44, 0.045, 0.42, 0.09), dark, 0, 0.44, 0, Math.PI / 2);
  add(cushion(0.4, 0.03, 0.34, 0.09), dark, 0, 0.75, 0.235, -0.13); // Lehne vom Tisch weg
  add(new THREE.CylinderGeometry(0.014, 0.014, 0.3, 10), steel, 0, 0.55, 0.245, -0.13);
  add(new THREE.CylinderGeometry(0.024, 0.03, 0.34, 14), steel, 0, 0.25, 0);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    add(new THREE.BoxGeometry(0.27, 0.024, 0.035), steel, Math.cos(a) * 0.14, 0.085, Math.sin(a) * 0.14, 0, -a, -0.08);
    add(new THREE.SphereGeometry(0.028, 12, 8), dark, Math.cos(a) * 0.27, 0.03, Math.sin(a) * 0.27);
  }
  const body = new THREE.Group();
  const cloth = new THREE.MeshStandardMaterial({ color: '#8f8779', roughness: 1 });
  add(new THREE.CapsuleGeometry(0.155, 0.3, 8, 20), cloth, 0, 0.76, 0.05, 0.05, 0, 0, body).scale.set(1.18, 1, 0.78);
  add(new THREE.SphereGeometry(0.1, 24, 18), cloth, 0, 1.2, 0.02, 0, 0, 0, body).scale.set(0.86, 1.16, 1);
  add(new THREE.CylinderGeometry(0.055, 0.07, 0.12, 14), cloth, 0, 1.08, 0.03, 0, 0, 0, body);
  for (const s of [-1, 1]) {
    add(new THREE.CapsuleGeometry(0.068, 0.34, 6, 14), cloth, s * 0.1, 0.56, -0.17, Math.PI / 2, 0, 0, body);
    add(new THREE.CapsuleGeometry(0.052, 0.34, 6, 14), cloth, s * 0.1, 0.27, -0.37, 0, 0, 0, body);
    add(new THREE.CapsuleGeometry(0.045, 0.26, 6, 14), cloth, s * 0.215, 0.79, -0.02, 0.5, 0, s * 0.12, body);
  }
  g.add(body);
  g.position.set(SEAT[0], FLOOR, SEAT[1]);
  g.traverse((m) => { m.raycast = () => {}; });
  g.visible = false;
  return { g, body };
}

/** blocked(): gerade nicht (etwas offen, Kamera fährt, Film) */
export function createPrint({ story, scene, renderer, hope, door, store, blocked = () => false }) {
  let url = null;
  let job = null; // { shot, wait, busy }
  const ready = new Set();
  const chair = sitter();
  scene.add(chair.g);
  const cam = new THREE.PerspectiveCamera(EYE.fov, W / H, 0.05, 40);
  cam.position.set(...EYE.pos);
  cam.lookAt(...EYE.at);
  cam.updateMatrixWorld(true);

  function use(src, keep) {
    const img = new Image();
    img.onload = () => { url = src; ready.forEach((fn) => fn(img)); };
    img.onerror = () => { if (keep) use(spare(), false); };
    img.src = src;
  }
  const spare = () => `${import.meta.env.BASE_URL}story/print-${story.flags.end}.webp`;

  // ---------- Aufnahme ----------
  let rt = null;
  function setup() {
    const o = { type: THREE.HalfFloatType, depthBuffer: false };
    const quad = (frag, uniforms, extra) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: frag, ...extra }));
      m.frustumCulled = false;
      const s = new THREE.Scene();
      s.add(m);
      return s;
    };
    rt = { shot: new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 }), sum: new THREE.WebGLRenderTarget(W, H, o), out: new THREE.WebGLRenderTarget(W, H, { depthBuffer: false }) };
    rt.add = quad(`varying vec2 vUv; uniform sampler2D t; void main() { gl_FragColor = vec4(min(texture2D(t, vUv).rgb, vec3(4.0)) / ${SHOTS.toFixed(1)}, 1.0); }`, { t: { value: rt.shot.texture } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    // orthochromatisch: Rot wird dunkel, Blau hell, wie auf alten Platten. Lichter laufen weich aus
    rt.grey = quad('varying vec2 vUv; uniform sampler2D t; void main() { float l = dot(texture2D(t, vUv).rgb, vec3(0.2, 0.56, 0.24)); l = l * 1.6 / (1.0 + l * 1.1); gl_FragColor = vec4(vec3(pow(l, 0.42)), 1.0); }', { t: { value: rt.sum.texture } });
  }
  function dispose() {
    if (!rt) return;
    for (const k of ['shot', 'sum', 'out']) rt[k].dispose();
    for (const s of [rt.add, rt.grey]) s.children[0].material.dispose();
    rt = null;
  }
  /** Zimmer für diese Aufnahme stellen; Ergebnis: wieder zurückstellen */
  function pose(i, end) {
    const r = story.room();
    const want = { closed: ['door', 'shut', 'floor'], opened: [i % 2 ? 'mat' : 'way', 'wide', 'floor'], sold: ['out', 'gap', 'loose'], across: ['sill', 'side', 'loose'] }[end];
    const leaf = r.leaf !== want[1];
    const cat = hope.at !== want[0];
    if (leaf) door.set({ leaf: want[1], wedge: want[2] }, true);
    if (cat) {
      hope.still(want[0] === 'way' ? 'door' : want[0], want[0] === 'way' ? { p: [-4.5, FLOOR + 0.013, 1.17], yaw: -1.9 } : null);
    }
    // Der Besucher: je mehr er sich umgedreht hat, desto breiter
    const wide = Math.min(1, 0.4 + story.state.turned * 0.1);
    const u = (i + 0.5) / SHOTS * 2 - 1;
    chair.body.rotation.y = u * 1.1 * wide;
    chair.body.position.set(Math.sin(i * 2.4) * 0.075 * wide, Math.sin(i * 1.7) * 0.02 * wide, u * 0.17 * wide);
    chair.body.rotation.z = Math.sin(i * 3.1) * 0.09 * wide;
    chair.body.rotation.x = Math.cos(i * 1.9) * 0.08 * wide;
    chair.body.visible = i % 6 !== 5; // zwischendurch weg: das Zimmer scheint durch
    chair.g.visible = true;
    return () => {
      chair.g.visible = false;
      if (leaf) door.set({ leaf: r.leaf, wedge: r.wedge }, true);
      if (cat) hope.still(r.hope);
    };
  }
  function expose(i, end) {
    const was = renderer.getRenderTarget();
    const auto = renderer.autoClear;
    const fog = scene.fog?.density;
    const back = pose(i, end);
    try {
      if (scene.fog) scene.fog.density = fog * 0.45;
      renderer.setRenderTarget(rt.shot);
      renderer.render(scene, cam);
      renderer.setRenderTarget(rt.sum);
      renderer.autoClear = i === 0;
      if (i === 0) renderer.clear();
      renderer.autoClear = false;
      renderer.render(rt.add, cam);
    } finally {
      renderer.autoClear = auto;
      if (scene.fog) scene.fog.density = fog;
      renderer.setRenderTarget(was);
      back();
    }
  }
  async function develop(mine) {
    const was = renderer.getRenderTarget();
    renderer.setRenderTarget(rt.out);
    renderer.render(rt.grey, cam);
    renderer.setRenderTarget(was);
    const px = new Uint8Array(W * H * 4);
    await renderer.readRenderTargetPixelsAsync(rt.out, 0, 0, W, H, px);
    dispose();
    if (job !== mine) return;
    const hist = new Uint32Array(256);
    for (let i = 0; i < px.length; i += 4) hist[px[i]]++;
    const [a, b] = levels(hist, W * H);
    const lut = Uint8ClampedArray.from({ length: 256 }, (_, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return 16 + 222 * (t * 0.8 + t * t * (3 - 2 * t) * 0.2) ** 0.93; });
    const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(W, H);
    let seed = 7;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      seed = (seed * 16807) % 2147483647;
      const v = lut[px[((H - 1 - y) * W + x) * 4]] + (seed / 2147483647 - 0.5) * 7; // feines Korn
      img.data[i] = v + 2; img.data[i + 1] = v; img.data[i + 2] = v - 5; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, W * 0.66);
    vg.addColorStop(0, 'rgba(18,16,14,0)');
    vg.addColorStop(1, 'rgba(18,16,14,.42)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
    let src = '';
    for (const q of [0.8, 0.68, 0.55, 0.42]) { src = c.toDataURL('image/jpeg', q); if (src.length <= LIMIT) break; }
    try { store?.setItem(KEY, JSON.stringify({ end: mine.end, at: story.state.endedAt, img: src })); } catch { /* voll oder gesperrt: beim nächsten Mal das fertige Bild */ }
    job = null;
    use(src, false);
  }
  function fail(err) { console.warn('[foto]', err); dispose(); chair.g.visible = false; job = null; use(spare(), false); }

  function start() {
    if (job || !story.flags.end) return;
    if (!renderer || !hope?.still || !door) { use(spare(), false); return; }
    job = { end: story.flags.end, shot: -1, calm: 0, busy: false };
  }
  story.on((m) => { if (m.type === 'done') start(); });

  return {
    get url() { return url; },
    get job() { return job; },
    cam,
    start,
    /** Beim nächsten Besuch: das gespeicherte Foto, sonst eines machen */
    want() {
      if (url || job) return;
      let img = null;
      try { img = readPrint(store?.getItem(KEY), story.flags.end, story.state.endedAt); } catch { /* gesperrt */ }
      if (img) use(img, true); else start();
    },
    clear() { url = null; job = null; dispose(); chair.g.visible = false; try { store?.removeItem(KEY); } catch { /* gesperrt */ } },
    onReady: (fn) => ready.add(fn),
    tick(dt) {
      if (!job || job.busy) return;
      if (blocked()) { job.calm = 0; return; }
      if ((job.calm += dt) < 1.2 && job.shot < 0) return;
      const mine = job;
      try {
        if (mine.shot < 0) { // zuerst im Hintergrund übersetzen, was dieses Ziel an Shadern braucht
          mine.busy = true;
          setup();
          const was = renderer.getRenderTarget();
          chair.g.visible = true;
          renderer.setRenderTarget(rt.shot);
          const done = renderer.compileAsync(scene, cam);
          renderer.setRenderTarget(was);
          chair.g.visible = false;
          done.catch(() => {}).then(() => { mine.busy = false; mine.shot = 0; });
          return;
        }
        if (mine.shot < SHOTS) { expose(mine.shot, mine.end); mine.shot++; return; }
        mine.busy = true;
        develop(mine).catch(fail);
      } catch (err) { fail(err); }
    },
  };
}
