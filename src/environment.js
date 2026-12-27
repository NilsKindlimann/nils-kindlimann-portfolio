// Spiegelungen aus dem eigenen Raum statt aus einem fremden Studio. Zwei Quellen für dieselbe Umgebungskarte:
//   Modell   ein paar leuchtende Flächen in den Farben des Raums (Fenster, Lampe, Bildschirme, Regal). Kostet fast
//            nichts und ist sofort da; das Handy bleibt dabei.
//   Aufnahme am Desktop danach das echte Zimmer, eine Würfelseite pro Bild. Wiederholt nur, wenn sich das Licht
//            geändert und dann beruhigt hat; alter und neuer Stand blenden ineinander.
// Alle Materialien zeigen auf dieselbe Textur (env.texture), sie wird nie ausgetauscht.
import * as THREE from 'three';
import { ROOM } from './models/room-size.js';
import { ROOM_LAMPS } from './models/room-light.js';

const SIZE = 256; // kleinste Grösse, die PMREMGenerator macht
const FROM = new THREE.Vector3(0, 0.42, 0.4); // über der Tischmitte

const cube = (mips, size = SIZE) => {
  const rt = new THREE.WebGLCubeRenderTarget(size, { minFilter: mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, generateMipmaps: false, type: THREE.HalfFloatType, colorSpace: THREE.LinearSRGBColorSpace, depthBuffer: !mips });
  if (mips) { // Aufbau wie bei PMREMGenerator: Rauheit in den Mipmaps, kleinste 8 × 8
    for (let s = SIZE; s >= 8; s >>= 1) rt.texture.mipmaps.push({ width: s, height: s });
    rt.texture.isPMREMTexture = true;
  }
  return rt;
};

// ---------- Modell des Raums ----------
const NIGHT = new THREE.Color('#8fa0cc').multiplyScalar(0.06);
function model() {
  const scene = new THREE.Scene();
  const parts = {};
  const box = (name, size, at) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial({ side: name === 'room' ? THREE.BackSide : THREE.FrontSide }));
    m.position.set(...at);
    parts[name] = m.material.color;
    scene.add(m);
  };
  const { W, FRONT, BACK, FLOOR, CEIL, DOOR } = ROOM;
  const D = BACK - FRONT;
  const cz = (FRONT + BACK) / 2;
  box('room', [2 * W, CEIL - FLOOR, D], [0, (CEIL + FLOOR) / 2, cz]);
  box('floor', [2 * W, 0.02, D], [0, FLOOR, cz]);
  box('ceil', [2 * W, 0.02, D], [0, CEIL, cz]);
  box('window', [0.5, 1.05, 0.02], [-0.4, 0.72, FRONT + 0.04]);
  box('door', [0.02, DOOR.h - 0.3, DOOR.w], [-W + 0.04, FLOOR + DOOR.h / 2, DOOR.z]); // verglaste Fenstertür
  ROOM_LAMPS.slice(0, 3).forEach((l, i) => box(`bulb${i}`, [0.22, 0.24, 0.22], l.at)); // Steh-, Kugel- und Tischlampe
  box('glow', [1.1, 1.1, 0.01], [-0.1, 0.5, -0.88]); // Lampenschein an der Wand
  box('lamp', [0.09, 0.03, 0.09], [-0.1, 0.18, -0.45]);
  box('shelf', [1.5, 2.6, 0.3], [1.4, 0.55, -0.7]);
  box('monitor', [0.6, 0.34, 0.02], [0.42, 0.3, -0.4]);
  box('desk', [1.7, 0.02, 0.85], [0, -0.02, 0]);
  return { scene, set(s) {
    const c = (k, hex, v) => parts[k].set(hex).multiplyScalar(v);
    const dark = (1 - s.lamp) * (1 - s.day); // nur Bildschirme und Mond: kühl statt beige
    const amb = 0.02 + 0.32 * s.day + 0.16 * s.lamp + 0.04 * dark;
    c('room', '#dcc3a6', amb); parts.room.lerp(NIGHT, dark); c('ceil', '#efe3d2', amb * 0.9); c('floor', '#6e4b35', amb * 0.6); c('desk', '#1a1413', amb);
    c('shelf', '#3a1f16', amb); c('glow', '#ffb866', 1.6 * s.lamp + amb); c('lamp', '#ffc27a', 14 * s.lamp);
    c('door', s.dusk > 0.3 ? '#ffb27a' : '#cfe0f5', 0.05 + 1.8 * s.day + 0.6 * s.dusk);
    for (let i = 0; i < 3; i++) c(`bulb${i}`, '#ffc689', 7 * s.lamp + amb);
    c('window', s.dusk > 0.3 ? '#ffb27a' : '#cfe0f5', 0.12 + 2.4 * s.day * (0.3 + 0.7 * s.curtain) + 0.8 * s.dusk); c('monitor', '#9fb4d8', 0.35);
  } };
}
const levelOf = (s) => 0.03 + 0.5 * s.day + 0.25 * s.dusk + 0.6 * s.lamp;

export function createEnvironment({ renderer, lite }) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const live = cube(true);
  const next = lite ? null : cube(true);
  const prev = lite ? null : cube(true);
  const shot = cube(false, lite ? 64 : SIZE); // das Modell des Raums hat keine feinen Einzelheiten
  const cams = new THREE.CubeCamera(0.02, 30, shot);
  const uEnvK = { value: 1 }; // dämpft die Spiegelung, bis die neue Aufnahme da ist
  const proxy = model();
  let state = { day: 0, dusk: 0, lamp: 1, curtain: 1 };
  let shown = levelOf(state);
  let done = '';
  let want = '';
  let wait = 0;
  let face = -1;
  let blend = 1;
  let real = null;
  let hidden = [];
  const key = (s) => [s.day, s.dusk, s.lamp, s.curtain].map((v) => Math.round(v * 8)).join();

  // zwei Umgebungen Seite für Seite, Stufe für Stufe mischen
  const mixer = lite ? null : (() => {
    const mat = new THREE.ShaderMaterial({ uniforms: { a: { value: prev.texture }, b: { value: next.texture }, k: { value: 0 }, lod: { value: 0 } }, side: THREE.BackSide, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
      vertexShader: 'varying vec3 d; void main() { d = (modelMatrix * vec4(position, 0.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }',
      fragmentShader: 'varying vec3 d; uniform samplerCube a, b; uniform float k, lod; void main() { gl_FragColor = mix(textureLod(a, d, lod), textureLod(b, d, lod), k); }' });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(5, 5, 5), mat);
    const cc = new THREE.CubeCamera(1, 10, live);
    const run = (out, k, a = prev) => {
      mat.uniforms.a.value = a.texture;
      mat.uniforms.k.value = k;
      cc.renderTarget = out;
      for (let lod = 0; lod < live.texture.mipmaps.length; lod++) {
        const s = SIZE >> lod;
        mat.uniforms.lod.value = lod;
        cc.activeMipmapLevel = lod;
        out.viewport.set(0, 0, s, s);
        cc.update(renderer, mesh);
      }
      out.viewport.set(0, 0, SIZE, SIZE);
    };
    run.copy = () => run(prev, 0, live);
    return run;
  })();

  function capture(scene, i) { // eine Seite; ohne neue Schatten, ohne Fell und Effekte
    const auto = renderer.shadowMap.autoUpdate;
    const target = renderer.getRenderTarget();
    renderer.shadowMap.autoUpdate = false;
    if (cams.coordinateSystem !== renderer.coordinateSystem) { cams.coordinateSystem = renderer.coordinateSystem; cams.updateCoordinateSystem(); }
    cams.position.copy(FROM);
    cams.updateMatrixWorld(true);
    const off = hidden.filter((o) => o.visible);
    for (const o of off) o.visible = false;
    renderer.setRenderTarget(shot, i);
    renderer.clear();
    renderer.render(scene, cams.children[i]);
    renderer.setRenderTarget(target);
    for (const o of off) o.visible = true;
    renderer.shadowMap.autoUpdate = auto;
  }
  const fromModel = () => { proxy.set(state); for (let i = 0; i < 6; i++) capture(proxy.scene, i); pmrem.fromCubemap(shot.texture, live); done = want = key(state); shown = levelOf(state); };

  return {
    texture: live.texture,
    uEnvK,
    /** aus updateLighting: merkt sich nur den Stand, gerechnet wird in update */
    light(s) { state = s; const k = key(s); if (k !== want) { want = k; wait = 0.35; } },
    start: fromModel,
    /** ab jetzt (Desktop) das echte Zimmer aufnehmen */
    useScene(scene, hide) { if (lite) return; real = scene; hidden = hide; done = ''; wait = 0.8; },
    update(dt, busy) {
      uEnvK.value = Math.min(1.6, levelOf(state) / shown);
      if (blend < 1) {
        blend = Math.min(1, blend + dt * 2.2);
        mixer(live, blend);
        shown = this.from + (this.to - this.from) * blend;
        return;
      }
      if (face >= 0) {
        if (want !== done) { face = -1; return; } // Licht hat sich wieder geändert
        capture(real, face++);
        if (face < 6) return;
        face = -1;
        mixer.copy(); // prev = was gerade zu sehen ist
        pmrem.fromCubemap(shot.texture, next);
        blend = 0;
        return;
      }
      if (want === done || busy || (wait -= dt) > 0) return;
      if (!real) { fromModel(); return; }
      this.from = shown;
      this.to = levelOf(state);
      done = want;
      face = 0;
    },
  };
}
