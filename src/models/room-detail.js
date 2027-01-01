// Raum-Details, die alles zusammenhalten: Kontaktschatten unter jedem Gegenstand, gefülltes Regal,
// warmes Streulicht der Lampe (ohne zusätzliche Lichtquelle), Schein und Staub um die Lampe.
// Einbau in main.js: createRoomDetail(…) nach dem Aufbau, detail.update(dt) pro Bild.
import * as THREE from 'three';
import { DETAIL } from './surfaces.js';
import { createContacts } from './contact-shadows.js';
import { createShelfDecor } from './shelf-decor.js';
import { createRoomProps } from './room-props.js';
import { ROOM_U, loadRoomLight, roomLit } from './room-light.js';
import { layoutName } from '../layout.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const FLOOR = -0.75;
const DAY = 0.8; // Stärke des gebackenen Tageslichts im Verhältnis zum Fensterlicht (main.js)

export function createRoomDetail({ scene, objects, desk, lampLight, decor, shelfHome, lite = false }) {
  if (!DETAIL) return { update() {}, dim() {}, door: null };

  // ---------- Gebackenes Licht für Wände, Boden und Decke, auch wenn die Einrichtung nicht geladen ist ----------
  const fill = scene.getObjectByName('room-fill');
  const daylight = scene.getObjectByName('window-light');
  const shell = (o) => { if (o.isMesh && o.geometry.attributes.aLight) roomLit(o.material, { from: 'map' }); };
  scene.getObjectByName('room').traverse(shell);
  scene.children.forEach(shell); // Boden, Fensterwand
  loadRoomLight();
  let dim = 1; // Filme: Tageslicht im Raum etwas zurücknehmen
  let lampDim = 1; // … und die Raumlampen
  /** level: Helligkeit der Lampen, 0 bis 1 */
  const light = (level) => {
    ROOM_U.uRoomK.value = level * lampDim;
    fill.intensity = 1.8 * level;
    if (daylight) ROOM_U.uRoomDay.value.copy(daylight.color).multiplyScalar(daylight.intensity * DAY * dim);
  };
  if (!decor) return { update() { light(Math.min(1, lampLight.intensity / 1.6)); }, dim(k, lamps = 1) { dim = k; lampDim = lamps; }, door: null };

  // ---------- Regal ----------
  const shelfDecor = createShelfDecor();
  shelfDecor.applyMatrix4(new THREE.Matrix4().makeRotationY(shelfHome.r ?? 0).setPosition(...shelfHome.p).invert());
  objects.shelf.add(shelfDecor);

  // ---------- Einrichtung ----------
  let view = null; // Aussicht des Fensters (Canvas mit Wetter und Tageszeit, window.js)
  objects.window.traverse((o) => { if (o.isMesh && o.material.map?.isCanvasTexture && o.material.toneMapped === false) view ??= o.material.map; });
  const props = createRoomProps({ room: decor.room, view });
  scene.add(props.group);

  // ---------- Warmes Streulicht: was die Lampe an Wand und Decke wirft, hellt das dunkle Regal etwas auf ----------
  // Nur ein Zusatz im Shader dieser wenigen Materialien. Ein echtes Licht würde jede Fellschale der Katze mitrechnen.
  const uBounce = { value: new THREE.Color(0) };
  const uLampAt = { value: new THREE.Vector3() };
  const bounce = (mat, gain) => {
    mat.onBeforeCompile = (sh) => {
      mat.userData.patch?.(sh); // eigener Zusatz des Materials (Globus)
      Object.assign(sh.uniforms, { uBounce, uLampAt });
      sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying vec3 vBounceP;\nvoid main() {')
        .replace('#include <project_vertex>', '#include <project_vertex>\n  vBounceP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'varying vec3 vBounceP; uniform vec3 uBounce, uLampAt;\nvoid main() {')
        .replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
          {
            float d = distance(vBounceP, uLampAt);
            float front = smoothstep(-0.9, -0.58, vBounceP.z); // hinten im Fach dunkler
            totalEmissiveRadiance += diffuseColor.rgb * uBounce * ${gain.toFixed(2)} * (0.35 + 0.65 * front) / (1.0 + d * d * 0.9);
          }`);
    };
    mat.customProgramCacheKey = () => `bounce-${gain}${mat.userData.patch ? '-globe' : ''}`;
    mat.needsUpdate = true;
  };
  objects.shelf.traverse((o) => { if (o.isMesh && o.material.isMeshStandardMaterial) bounce(o.material, 1); });

  // ---------- Kontaktschatten ----------
  const MAX = 96;
  const contacts = createContacts(MAX);
  scene.add(contacts.mesh);
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  const inv = new THREE.Matrix4();
  // Aufstandsfläche messen: nur Punkte knapp über der Unterkante, in den Achsen des Objekts
  function footprint(id, h = 0.014) {
    const o = objects[id];
    o.updateWorldMatrix(true, true);
    inv.copy(o.matrixWorld).invert();
    const f = new THREE.Box3();
    const m = new THREE.Matrix4();
    o.traverse((x) => {
      if (!x.isMesh || !x.visible || x.isSkinnedMesh || x.userData.hitProxy || x.userData.fx || x.name === 'decor-mat') return;
      m.multiplyMatrices(inv, x.matrixWorld);
      const p = x.geometry.attributes.position;
      const step = p.count > 20000 ? 3 : 1;
      for (let i = 0; i < p.count; i += step) if (v.fromBufferAttribute(p, i).applyMatrix4(m).y < h) f.expandByPoint(v);
    });
    return f.isEmpty() ? null : { cx: (f.min.x + f.max.x) / 2, cz: (f.min.z + f.max.z) / 2, hw: (f.max.x - f.min.x) / 2, hd: (f.max.z - f.min.z) / 2 };
  }
  // Gegenstände auf dem Tisch: [Objekt, Weichheit, Deckkraft, Teil, das sich heben kann (0 = ganzer Körper, der auch rutscht: desk-life.js)]
  const DESK = [
    ['monitor', 0.035, 0.75], ['keyboard', 0.022, 0.75], ['mouse', 0.02, 0.8, 0], ['macbook', 0.014, 0.85],
    ['phone', 0.02, 0.8, 'screen'], ['lamp', 0.035, 0.8], ['mug', 0.03, 0.85, 0], ['notes', 0.018, 0.6],
    ['sketchbook', 0.03, 0.75], ['card', 0.01, 0.55, 'card'],
  ];
  const items = [];
  for (const [id, soft, op, part] of DESK) {
    if (!objects[id]) continue;
    // Notizen: Block und Stiftebecher stehen getrennt
    const f = footprint(id);
    if (f) items.push({ o: objects[id], f, soft, op, ref: part === 0 ? objects[id].children[0] : part ? objects[id].getObjectByName(part) : null, slides: part === 0, rest: null, i: items.length });
  }
  const cat = objects.cat?.children[0];
  const catI = items.length;
  const wallI = catI + 1;
  const M = new THREE.Matrix4();
  const R = new THREE.Matrix4();
  const DESK_Y = 0.0009; // knapp über der Tischplatte (y = 0), unter der Karte (1 mm)

  function placeDesk() {
    for (const it of items) {
      it.o.updateWorldMatrix(true, false);
      const s = it.o.scale.x;
      if (!it.o.visible || s < 0.01) { contacts.set(it.i, M.identity(), 0, 0, 0.01, 0); it.off = true; continue; }
      it.off = false;
      it.x = NaN; // slide() setzt neu
      M.copy(it.o.matrixWorld);
      v.set(it.f.cx, 0, it.f.cz).applyMatrix4(M);
      R.makeRotationY(it.o.rotation.y).setPosition(v.x, DESK_Y, v.z);
      contacts.set(it.i, R, it.f.hw * s, it.f.hd * s, it.soft, it.op);
      if (it.ref) { it.ref.updateWorldMatrix(true, false); it.rest = it.slides ? M.elements[13] : it.ref.getWorldPosition(v).y; }
    }
  }
  // Tasse und Maus rutschen auf dem Tisch: ihr Fleck geht mit
  function slide(it) {
    const e = it.ref.matrixWorld.elements;
    const yaw = Math.atan2(e[8], e[10]);
    if (Math.abs(e[12] - it.x) + Math.abs(e[14] - it.z) + Math.abs(yaw - it.yaw) < 1e-5) return;
    Object.assign(it, { x: e[12], z: e[14], yaw });
    const s = it.o.scale.x;
    R.makeRotationY(yaw);
    v.set(it.f.cx * s, 0, it.f.cz * s).applyMatrix4(R);
    R.setPosition(e[12] + v.x, DESK_Y, e[14] + v.z);
    contacts.set(it.i, R, it.f.hw * s, it.f.hd * s, it.soft, it.op);
  }

  // Wand und Boden: fest pro Layout
  const boxOf = (id) => { const b = box.setFromObject(objects[id]); return b.isEmpty() ? null : b.clone(); };
  const onWall = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  function placeRoom() {
    let i = wallI;
    const wall = (x0, x1, y0, y1, soft, op) => {
      M.copy(onWall).setPosition((x0 + x1) / 2, (y0 + y1) / 2, -0.8985);
      contacts.set(i++, M, (x1 - x0) / 2, (y1 - y0) / 2, soft, op);
    };
    const floor = (b, soft, op, shrink = 0) => {
      M.identity().setPosition((b.min.x + b.max.x) / 2, FLOOR + 0.006, (b.min.z + b.max.z) / 2);
      contacts.set(i++, M, (b.max.x - b.min.x) / 2 - shrink, (b.max.z - b.min.z) / 2 - shrink, soft, op);
    };
    const win = boxOf('window');
    if (win) {
      const w = objects.window.userData.opening;
      const c = w ? objects.window.position.x + w.cx : (win.min.x + win.max.x) / 2;
      wall(c - 0.33, c + 0.33, win.min.y + 0.03, win.max.y - 0.12, 0.09, 0.4);
    }
    const nw = boxOf('notewall');
    if (nw) wall(nw.min.x + 0.004, nw.max.x - 0.004, nw.min.y - 0.004, nw.max.y - 0.012, 0.03, 0.5);
    const sh = boxOf('shelf');
    if (sh) { wall(sh.min.x + 0.02, sh.max.x - 0.02, FLOOR, sh.max.y, 0.16, 0.5); floor(sh, 0.22, 0.7); }
    const usm = boxOf('plant');
    if (usm) { wall(usm.min.x, usm.max.x, FLOOR + 0.2, -0.14, 0.12, 0.38); floor(usm, 0.16, 0.6, 0.04); }
    const dk = box.setFromObject(desk).clone();
    floor(dk, 0.4, 0.62, 0.12);
    for (const c of props.contacts) contacts.set(i++, ...c);
  }

  // ---------- Lampe: weicher Schein und Staub im Licht ----------
  const uLamp = { value: 0 };
  const uTime = { value: 0 };
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms: { uLamp },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vP;
      void main() {
        vP = position.xy * 2.0;
        vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        mv.xy += position.xy * 0.62;
        mv.z -= 0.1; // hinter die Lampe, sie steht dunkel vor ihrem Schein
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vP;
      uniform float uLamp;
      void main() {
        float d = length(vP * vec2(1.0, 1.15));
        float a = exp(-d * d * 7.0) * 0.55 + exp(-d * d * 38.0) * 0.6;
        a *= 1.0 - smoothstep(0.8, 1.0, d);
        gl_FragColor = vec4(vec3(1.0, 0.62, 0.28) * a * uLamp * 0.075, 1.0);
      }`,
  }));
  const N = lite ? 40 : 90;
  const dp = new Float32Array(N * 3);
  const ds = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const a = Math.random() * Math.PI * 2;
    const y = Math.random();
    const rad = 0.05 + Math.sqrt(Math.random()) * (0.12 + 0.3 * (1 - y)); // Kegel: unten breiter
    dp.set([Math.cos(a) * rad, -0.13 + y * 0.2, Math.sin(a) * rad], i * 3);
    ds[i] = Math.random();
  }
  const dg = new THREE.BufferGeometry();
  dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  dg.setAttribute('aSeed', new THREE.BufferAttribute(ds, 1));
  const dust = new THREE.Points(dg, new THREE.ShaderMaterial({
    uniforms: { uLamp, uTime, uScale: { value: 1 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float aSeed;
      uniform float uTime, uScale;
      varying float vA;
      void main() {
        float t = uTime * (0.05 + aSeed * 0.05) + aSeed * 40.0;
        vec3 p = position + vec3(sin(t * 2.1), sin(t * 1.3 + 2.0) * 0.6, cos(t * 1.7)) * 0.035;
        // aufsteigende Wärme: ganz langsam nach oben, oben wieder von vorn
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((0.0014 + 0.0016 * aSeed) * uScale / -mv.z, 1.0, 9.0);
        float d = length(position.xz);
        vA = (0.35 + 0.65 * sin(t * 5.0 + aSeed * 60.0) * sin(t * 3.1)) * (1.0 - smoothstep(0.15, 0.42, d));
      }`,
    fragmentShader: /* glsl */ `
      uniform float uLamp;
      varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        gl_FragColor = vec4(vec3(1.0, 0.76, 0.46) * (1.0 - smoothstep(0.2, 1.0, d)) * max(vA, 0.0) * uLamp * 0.3, 1.0);
      }`,
  }));
  for (const m of [halo, dust]) {
    m.position.copy(lampLight.position);
    m.raycast = () => {};
    m.userData.fx = true;
    m.frustumCulled = false;
    m.geometry.boundingBox = new THREE.Box3(); // leer: Fokus und Umrahmung der Lampe messen nur die Lampe
    m.renderOrder = 3;
    lampLight.parent.add(m);
  }

  // ---------- pro Bild ----------
  let key = '';
  let mobile = false;
  let catY = null;
  let catOp = 0;
  const cp = new THREE.Vector3();
  function update(dt) {
    uTime.value += calm.matches ? 0 : dt;
    // Lampe: Streulicht folgt der echten Helligkeit und Farbe (auch im Partymodus), federt weich nach
    uLamp.value += (lampLight.intensity - uLamp.value) * (1 - Math.exp(-dt * 9));
    uBounce.value.copy(lampLight.color).multiplyScalar(uLamp.value * (mobile ? 0.4 : 0.15)); // am Handy steht die Lampe weiter weg vom Regal
    const level = Math.min(1, uLamp.value / 1.6);
    props.update(dt, level, mobile);
    light(level);
    lampLight.getWorldPosition(uLampAt.value);
    halo.visible = dust.visible = uLamp.value > 0.02;
    dust.material.uniforms.uScale.value = innerHeight * Math.min(devicePixelRatio, 2);

    // Layout gewechselt oder etwas verschoben? Dann alle Flecken neu setzen (nur Positionen vergleichen)
    let k = `${desk.children[0].scale.x.toFixed(3)}`;
    for (const o of Object.values(objects)) k += `,${o.position.x.toFixed(3)},${o.position.z.toFixed(3)},${o.scale.x.toFixed(2)}`;
    if (k !== key) { key = k; mobile = layoutName() === 'mobile'; placeDesk(); placeRoom(); }

    // hebt sich etwas (Handy, Karte), wird sein Schatten heller
    for (const it of items) if (it.ref && !it.off) {
      if (it.slides) slide(it);
      const lift = Math.max(0, it.ref.matrixWorld.elements[13] - it.rest);
      contacts.fade(it.i, it.op / (1 + (lift * 55) ** 2));
    }
    // Hope: Schatten nur, wo sie sichtbar und ruhig sitzt (nicht im Sprung oder als Augenpaar im Dunkeln)
    if (cat) {
      cat.getWorldPosition(cp);
      const still = cat.visible && !cat.userData.ownShade /* unterwegs: hope-home.js */ && catY && cp.distanceToSquared(catY) < 1e-8;
      catOp += ((still ? 0.75 : 0) - catOp) * (1 - Math.exp(-dt * 6));
      if (!catY || !still) { (catY ??= new THREE.Vector3()).copy(cp); catOp = Math.min(catOp, 0.2); }
      if (Math.abs(catOp - 0.75) > 0.01 || !cat.userData.shadowSet) {
        cat.userData.shadowSet = true;
        R.extractRotation(cat.matrixWorld).setPosition(cp.x, cp.y + 0.0045, cp.z);
        const s = cat.getWorldScale(v).x;
        contacts.set(catI, R, 0.055 * s, 0.13 * s, 0.05 * s, catOp);
      }
    }
  }
  // Plätze am Ende des Satzes: Schatten für Dinge, die erst in der Geschichte dazukommen (story-props.js)
  let spare = MAX;
  const blob = () => {
    const i = --spare;
    contacts.set(i, M.identity(), 0, 0, 0.01, 0);
    return (m, hw, hd, soft, op) => contacts.set(i, m, hw, hd, soft, op);
  };
  return {
    update,
    /** Balkontür für createDoor: { leaf, handle, meshes }, Vorhang im Zug, neuer weicher Schatten: blob() → set(Matrix, halbeBreite, halbeTiefe, Weichheit, Deckkraft) */
    door: { room: decor.room, cut: props.leaf, draught: props.draught, blob, spin: props.spin, globe: shelfDecor.userData.globe },
    /** Tageslicht im Raum und Aussicht vor der Tür zusammen dämpfen (1 = wie immer); lamps: die Raumlampen */
    dim(k, lamps = 1) { dim = k; lampDim = lamps; props.outside(k); },
  };
}
