// Möbel zum Öffnen, von der ersten Minute an: Schublade im USM-Korpus beim Tisch, vier Türen am Sideboard, Kissen im Sessel,
// Plattenspieler, Globus. Zwei Funde (Impfbüchlein, Filzmaus) merkt sich die Geschichte: sie öffnen später Antworten an L.
// Die Teile stecken in den fertigen Modellen und werden beim Laden herausgelöst (wie der Türflügel, models/room-leaf.js):
// gleiches Material, gleiche Eckpunktdaten, kein neuer Shader. Fehlt die Einrichtung, bleibt nur die Schublade.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ROOM } from './models/room-size.js';
import { pieces, part, lampAt, enc } from './models/room-leaf.js';
import { dress } from './story-props.js';

const { FLOOR, BACK } = ROOM;
const ease = (t) => t * t * (3 - 2 * t);

/** Alles, was mit allen Punkten in einer der Kisten liegt, aus dem Netz lösen → neues Netz am Ursprung von parent, oder null */
function carve(mesh, boxes, parent, frame = null) {
  if (!mesh) return null;
  mesh.updateWorldMatrix(true, false);
  const toFrame = frame ? new THREE.Matrix4().copy(frame.matrixWorld).invert().multiply(mesh.matrixWorld) : mesh.matrixWorld;
  const p = mesh.geometry.attributes.position;
  const index = mesh.geometry.index.array;
  const v = new THREE.Vector3();
  const take = [];
  const stay = [];
  for (const tris of pieces(index, p.count)) {
    const b = new THREE.Box3();
    for (const t of tris) for (let k = 0; k < 3; k++) b.expandByPoint(v.fromBufferAttribute(p, index[t * 3 + k]).applyMatrix4(toFrame));
    const list = boxes.some((x) => x.containsBox(b)) ? take : stay;
    for (const t of tris) list.push(t);
  }
  if (!take.length) return null;
  const m = part(mesh, take, index);
  mesh.geometry.setIndex(stay.flatMap((t) => [index[t * 3], index[t * 3 + 1], index[t * 3 + 2]]));
  parent.updateWorldMatrix(true, false);
  new THREE.Matrix4().copy(parent.matrixWorld).invert().multiply(mesh.matrixWorld).decompose(m.position, m.quaternion, m.scale);
  parent.add(m);
  return m;
}
const span = (x0, x1, y0, y1, z0, z1) => new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1));

/** Geschlossen gebacken, offen nachgerechnet: set(0…1) blendet die Eckpunktwerte über */
function relight(mesh) {
  const { position, normal, _light: light } = mesh.geometry.attributes;
  if (!light) return () => {};
  light.setUsage(THREE.DynamicDrawUsage);
  mesh.updateWorldMatrix(true, false);
  const shut = light.array.slice();
  const open = shut.slice();
  const rot = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i < light.count; i++) {
    const [r, g] = lampAt(p.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld), n.fromBufferAttribute(normal, i).applyMatrix3(rot).normalize());
    open[i * 4] = enc(r);
    open[i * 4 + 1] = enc(g);
    open[i * 4 + 2] = Math.max(shut[i * 4 + 2], 190);
    open[i * 4 + 3] = Math.max(shut[i * 4 + 3], 70);
  }
  let last = 0;
  return (k) => {
    if (Math.abs(k - last) < 0.004) return;
    last = k;
    for (let i = 0; i < shut.length; i++) light.array[i] = shut[i] + (open[i] - shut[i]) * k;
    light.needsUpdate = true;
  };
}

// ---------- Sideboard: Masse aus blender/room/furniture.mjs ----------
const Z = BACK - 0.45; // Vorderseite der Türen
const [LOW, HIGH] = [FLOOR + 0.208, FLOOR + 0.686];
const DOOR_W = 0.325;
const DOORS = [[-0.6635, 1], [-0.3325, -1], [0.7325, 1], [1.0635, -1]]; // Mitte, Richtung von der Angel zum Knopf
const WIDE = 1.78;
const BAYS = [[-0.821, -0.172], [0.572, 1.221]];

const LIT = (p) => { // vorn im Fach heller als hinten
  const k = 1 - THREE.MathUtils.clamp((p.z - Z) / 0.4, 0, 1) * 0.62;
  return [0.5 * k, 0.34 * k, 0.5 + 0.3 * k, 0.34 * k];
};
/** Farbe und nach Tiefe abgestuftes Licht */
function stock(geo, color) {
  const g = dress(geo, color, [0, 0, 0, 0]);
  const { position, _light: l } = g.attributes;
  const p = new THREE.Vector3();
  for (let i = 0; i < l.count; i++) l.setXYZW(i, ...LIT(p.fromBufferAttribute(position, i)));
  return g;
}
const box = (w, h, d, x, y, z, turn = 0) => new THREE.BoxGeometry(w, h, d).rotateY(turn).translate(x, y, z);
const tube = (r, h, x, y, z, n = 18) => new THREE.CylinderGeometry(r, r, h, n).translate(x, y, z);

/** Holz innen: fünf Flächen, zwei Tablare. Sichtbar nur, solange eine Tür offen steht */
function lining([x0, x1]) {
  const [w, h, d] = [x1 - x0, HIGH - LOW, 0.375];
  const [x, y, z] = [(x0 + x1) / 2, (LOW + HIGH) / 2, Z + 0.014 + d / 2];
  const wall = (a, b, turn) => turn(new THREE.PlaneGeometry(a, b, 3, 3)).translate(x, y, z);
  return [
    wall(w, h, (g) => g.rotateY(Math.PI).translate(0, 0, d / 2)),
    wall(d, h, (g) => g.rotateY(Math.PI / 2).translate(-w / 2 + 0.001, 0, 0)),
    wall(d, h, (g) => g.rotateY(-Math.PI / 2).translate(w / 2 - 0.001, 0, 0)),
    wall(w, d, (g) => g.rotateX(-Math.PI / 2).translate(0, -h / 2 + 0.001, 0)),
    wall(w, d, (g) => g.rotateX(Math.PI / 2).translate(0, h / 2 - 0.001, 0)),
  ].map((g) => stock(g, '#6d4a30')).concat(stock(box(w, 0.014, d - 0.05, x, LOW + 0.235, z + 0.02), '#7a5437'));
}
const SHELF = LOW + 0.242;
/** Links: Diätfutter in Mengen. Rechts: Planfilm für die Kamera in der Ecke, Decke, Schachteln */
function goods() {
  const tins = [];
  const boxes = [];
  const z = Z + 0.13;
  for (let i = 0; i < 6; i++) for (let k = 0; k < (i === 2 ? 2 : i === 5 ? 1 : 3); k++) {
    const [x, y] = [-0.745 + i * 0.099, SHELF + k * 0.037];
    tins.push(stock(tube(0.041, 0.027, x, y + 0.018, z), i % 2 ? '#7fa08f' : '#a9c0b3'), stock(tube(0.0425, 0.0045, x, y + 0.0025, z), '#b9b4aa'), stock(tube(0.0425, 0.0045, x, y + 0.0335, z), '#cfcabf'));
  }
  boxes.push(stock(box(0.2, 0.2, 0.1, -0.68, LOW + 0.101, z + 0.05, 0.08), '#8fae9f'), stock(box(0.13, 0.07, 0.101, -0.679, LOW + 0.11, z + 0.047, 0.08), '#ece4d3'));
  tins.push(stock(tube(0.075, 0.034, -0.36, LOW + 0.018, z + 0.03, 28), '#d8cdb8'), stock(tube(0.075, 0.034, -0.358, LOW + 0.053, z + 0.03, 28), '#b7a68d'));
  [['#e0a43a', 0.22], ['#d9cfbd', 0.21], ['#e0a43a', 0.215], ['#3b352f', 0.2]].forEach(([c, w], i) => boxes.push(stock(box(w, 0.036, 0.17, 0.74 + (i % 2) * 0.008, SHELF + 0.019 + i * 0.0375, z + 0.03, (i % 3 - 1) * 0.05), c)));
  [['#8a7a64', 0.19], ['#a9855c', 0.17]].forEach(([c, w], i) => boxes.push(stock(box(w, 0.09, 0.16, 1.07, SHELF + 0.046 + i * 0.092, z + 0.04, i * 0.12 - 0.05), c)));
  for (let i = 0; i < 4; i++) boxes.push(stock(box(0.33 - i * 0.004, 0.042, 0.24, 0.79, LOW + 0.022 + i * 0.043, z + 0.05), i % 2 ? '#a8584a' : '#c9b18c')); // Wolldecken
  return { tins, boxes };
}

/**
 * parts: roomDetail.door · objects: Tisch · play(Name, { at, level }) · music: Plattenspieler (audio/player.js)
 * onOpen(id): etwas geöffnet (zählt am Anfang der Geschichte) · onFind(id): 'pass' | 'mouse', zeigt die Karte · title(text): Name der Platte · peek(objekt | null): Kamera hinschauen lassen
 */
export function createFurniture({ scene, camera, parts = null, objects, calm = () => false, play = () => {}, music = null, onOpen = () => {}, onFind = () => {}, title = () => {}, peek = () => {} }) {
  const root = new THREE.Group();
  root.name = 'story-furniture';
  scene.add(root);
  const mesh = (name) => parts?.room.getObjectByName(`room-static-${name}`) ?? null;
  const taps = [];
  const moves = []; // { k, to, T, set(k) }
  const move = (T, set) => { const m = { k: 0, to: 0, T, set }; moves.push(m); return m; };
  const v = new THREE.Vector3();
  const e = new THREE.Vector3();
  /** Trifft der Finger das Viereck? pts: vier Ecken im Raum */
  const quad = (pts) => (x, y) => {
    let sign = 0;
    const s = pts().map((p) => { e.copy(p).project(camera); return e.z > 1 ? null : [((e.x + 1) / 2) * innerWidth, ((1 - e.y) / 2) * innerHeight]; });
    if (s.includes(null)) return false;
    return s.every(([ax, ay], i) => {
      const [bx, by] = s[(i + 1) % 4];
      const c = Math.sign((bx - ax) * (y - ay) - (by - ay) * (x - ax));
      sign ||= c;
      return c === sign;
    });
  };
  const add = (o) => taps.push({ radius: 0, enabled: () => true, drag: null, loose: true, quiet: true, ...o });

  // ---------- Schublade im USM-Korpus: fährt mit dem ganzen Möbel mit, wenn das Layout wechselt ----------
  const plant = objects.plant;
  const panels = plant?.getObjectByName('Panneaux001');
  if (panels) {
    const drawer = new THREE.Group();
    drawer.name = 'story-drawer';
    plant.add(drawer);
    plant.updateWorldMatrix(true, true);
    const front = carve(panels, [span(-0.243, 0.243, 0.463, 0.617, 0.166, 0.183)], drawer, plant);
    if (front) front.raycast = THREE.Mesh.prototype.raycast;
    for (const n of ['Poignée', 'Serrure']) { const m = plant.getObjectByName(n); if (m) drawer.attach(m); }
    const tin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 });
    const inner = [
      box(0.44, 0.005, 0.3, 0, 0.476, 0.015), box(0.005, 0.085, 0.3, -0.2195, 0.519, 0.015), box(0.005, 0.085, 0.3, 0.2195, 0.519, 0.015), box(0.44, 0.085, 0.005, 0, 0.519, -0.133), box(0.44, 0.11, 0.005, 0, 0.53, 0.164),
    ].map((g) => dress(g, '#7a7166', [0, 0, 0, 0]));
    const things = [
      [box(0.092, 0.006, 0.128, -0.12, 0.482, 0.07, 0.16), '#7c2f2b'], [box(0.06, 0.0012, 0.03, -0.117, 0.4858, 0.05, 0.16), '#e8dcc0'], // Impfbüchlein
      [tube(0.034, 0.05, 0.02, 0.504, 0.09, 24), '#5f8a7a'], [tube(0.0355, 0.008, 0.02, 0.531, 0.09, 24), '#c9c4b8'], // Leckerli
      [new THREE.TorusGeometry(0.036, 0.0045, 8, 28).rotateX(Math.PI / 2).translate(0.13, 0.484, 0.06), '#e9e4d8'], [new THREE.TorusGeometry(0.03, 0.0045, 8, 28).rotateX(Math.PI / 2).translate(0.134, 0.491, 0.063), '#e9e4d8'],
      [box(0.007, 0.007, 0.15, 0.075, 0.483, 0.06, 0.5), '#c9a13a'], [box(0.1, 0.012, 0.07, 0.12, 0.485, -0.04, -0.1), '#d9cfbd'],
    ].map(([g, c]) => dress(g, c, [0, 0, 0, 0]));
    const box1 = new THREE.Mesh(mergeGeometries([...inner, ...things].map((g) => { g.deleteAttribute('_light'); return g; })), tin);
    box1.name = 'story-drawer-box';
    box1.raycast = () => {};
    box1.receiveShadow = true;
    drawer.add(box1);
    const m = move(0.75, (k) => { drawer.position.z = 0.235 * k; box1.visible = k > 0; });
    m.set(0);
    const corner = (x, y, z) => plant.localToWorld(new THREE.Vector3(x, y, z + drawer.position.z));
    const face = quad(() => [corner(-0.24, 0.467, 0.18), corner(0.24, 0.467, 0.18), corner(0.24, 0.615, 0.18), corner(-0.24, 0.615, 0.18)]);
    const well = quad(() => [corner(-0.22, 0.54, 0.16), corner(0.22, 0.54, 0.16), corner(0.22, 0.54, -0.07), corner(-0.22, 0.54, -0.07)]);
    const mid = () => corner(0, 0.54, 0.18);
    add({ id: 'drawer-pass', on: plant, at: mid, hit: (x, y) => m.k > 0.9 && m.to === 1 && well(x, y), label: 'story.ui.buechlein', enabled: () => m.to === 1, onTap() { play('paper', { at: mid(), level: 0.8 }); onFind('pass'); }, button: 'story.ui.buechlein' });
    add({ id: 'drawer', on: plant, at: mid, hit: face, label: 'story.ui.schublade', onTap() {
      m.to = m.to ? 0 : 1;
      play(m.to ? 'drawer' : 'drawershut', { at: mid(), level: 2 });
      peek(m.to ? plant : null);
      if (m.to) onOpen('drawer');
    }, button: 'story.ui.schublade' });
  }

  // ---------- Sideboard ----------
  const wood = mesh('walnut-furniture');
  if (wood) {
    const brass = mesh('brass-fittings');
    const fill = goods();
    const inside = BAYS.map((b, i) => {
      const g = new THREE.Group();
      g.visible = false;
      g.add(new THREE.Mesh(mergeGeometries(lining(b)), wood.material));
      const [tins, boxes] = [fill.tins, fill.boxes].map((l) => l.filter((x) => { x.computeBoundingBox(); return (x.boundingBox.min.x > 0.2) === !!i; }));
      if (tins.length) g.add(new THREE.Mesh(mergeGeometries(tins), mesh('ceramic-vessels')?.material ?? wood.material));
      if (boxes.length) g.add(new THREE.Mesh(mergeGeometries(boxes), mesh('paper-sleeves')?.material ?? wood.material));
      g.traverse((o) => { o.raycast = () => {}; });
      root.add(g);
      return g;
    });
    const angle = [0, 0, 0, 0];
    DOORS.forEach(([x, dir], i) => {
      const g = new THREE.Group();
      g.name = `story-cupboard-${i}`;
      g.position.set(x - dir * (DOOR_W / 2 + 0.001), 0, Z - 0.009);
      root.add(g);
      const leaf = carve(wood, [span(x - 0.166, x + 0.166, LOW, HIGH, Z - 0.012, Z + 0.012)], g);
      const kx = x + dir * (DOOR_W / 2 - 0.032);
      const knob = carve(brass, [span(kx - 0.02, kx + 0.02, FLOOR + 0.45, FLOOR + 0.49, Z - 0.04, Z - 0.004)], g);
      if (!leaf) { g.removeFromParent(); return; }
      g.rotation.y = dir * WIDE;
      const lights = [leaf, knob].filter(Boolean).map(relight);
      g.rotation.y = 0;
      g.updateMatrixWorld(true);
      const bay = i >> 1;
      const m = move(0.8, (k) => {
        angle[i] = k;
        g.rotation.y = dir * WIDE * k;
        lights.forEach((set) => set(Math.min(1, k * 1.4)));
        inside[bay].visible = angle[bay * 2] + angle[bay * 2 + 1] > 0;
      });
      const at = () => v.set(x, FLOOR + 0.45, Z).clone();
      const c = (u, y) => g.localToWorld(new THREE.Vector3(dir * u * DOOR_W, y, 0));
      // offen zählt auch das Fach dahinter: dort sieht man hin
      const leafHit = quad(() => [c(0, LOW), c(1, LOW), c(1, HIGH), c(0, HIGH)]);
      const bayHit = quad(() => [[-1, LOW], [1, LOW], [1, HIGH], [-1, HIGH]].map(([s, y]) => new THREE.Vector3(x + s * 0.165, y, Z)));
      add({ id: `cupboard-${i}`, at, hit: (px, py) => leafHit(px, py) || (m.to === 1 && bayHit(px, py)), label: 'story.ui.sideboard', onTap() {
        m.to = m.to ? 0 : 1;
        play(m.to ? 'cupboard' : 'cupboardshut', { at: at(), level: 3.2 });
        if (m.to) onOpen('sideboard');
      }, button: i === 0 ? 'story.ui.sideboard' : null });
    });
  }

  // ---------- Kissen im Sessel, darunter die Maus ----------
  const linen = mesh('linen-upholstery');
  const seat = new THREE.Vector3(-3.278, -0.31, -0.174);
  const pillow = new THREE.Group();
  pillow.position.copy(seat);
  root.add(pillow);
  const pad = carve(linen, [span(-3.45, -3.1, -0.32, 0.08, -0.38, 0.03)], pillow);
  if (pad) {
    const mouse = new THREE.Mesh(mergeGeometries([
      [new THREE.SphereGeometry(0.03, 18, 12).scale(1.55, 0.82, 0.85), '#4d4a47'],
      [new THREE.SphereGeometry(0.012, 10, 8).scale(0.4, 1, 1).translate(0.026, 0.021, 0.014), '#8d6f67'], [new THREE.SphereGeometry(0.012, 10, 8).scale(0.4, 1, 1).translate(0.026, 0.021, -0.014), '#8d6f67'],
      [new THREE.SphereGeometry(0.004, 8, 6).translate(0.046, 0.002, 0), '#1a1614'],
      [new THREE.TorusGeometry(0.028, 0.0028, 6, 16, 2.6).rotateX(Math.PI / 2).translate(-0.055, -0.014, 0.02), '#37322f'],
      [new THREE.CylinderGeometry(0.0125, 0.0125, 0.002, 18).rotateZ(0.12).translate(-0.006, 0.0245, 0), '#f2c521'],
    ].map(([g, c]) => dress(g.index ? g.toNonIndexed() : g, c, [0.62, 0.45, 0.85, 0.5]))), linen.material);
    mouse.name = 'story-felt-mouse';
    mouse.scale.setScalar(1.35);
    mouse.position.set(-3.33, -0.289, 0.03);
    mouse.rotation.y = 0.35;
    mouse.raycast = () => {};
    root.add(mouse);
    const side = new THREE.Vector3(0.75, 0, -0.66);
    const m = move(0.55, (k) => {
      const hop = calm() ? 0 : Math.sin(k * Math.PI) * 0.09;
      pillow.position.copy(seat).addScaledVector(side, 0.13 * k);
      pillow.position.y += hop + 0.02 * k;
      pillow.rotation.set(0.05 * k, 0.25 * k, -0.42 * k);
      mouse.visible = k > 0.02;
    });
    m.set(0);
    const onMouse = () => mouse.position;
    add({ id: 'felt-mouse', at: onMouse, radius: 0.07, label: 'story.ui.maus', enabled: () => m.to === 1, onTap() { play('squeak', { at: onMouse(), level: 3 }); onFind('mouse'); }, button: 'story.ui.maus' });
    add({ id: 'pillow', at: () => v.copy(pillow.position).setY(-0.13).clone(), radius: 0.17, label: 'story.ui.kissen', onTap() {
      m.to = m.to ? 0 : 1;
      play('pillow', { at: seat, level: 3.5 });
      if (m.to) onOpen('pillow');
    }, button: 'story.ui.kissen' });
  }

  // ---------- Plattenspieler: antippen legt auf, nochmals antippen hebt den Arm, danach kommt die nächste Platte ----------
  const deck = new THREE.Vector3(0.12, FLOOR + 0.79, BACK - 0.26);
  let begun = false;
  if (music && parts?.spin) {
    add({ id: 'record', at: () => deck, radius: 0.24, label: 'story.ui.plattenspieler', onTap() {
      if (music.wanted) { music.pause(); return; }
      if (begun) music.next(); else music.toggle();
      begun = true;
      title(music.track.title);
      onOpen('record');
    }, button: 'story.ui.plattenspieler' });
  }

  // ---------- Globus im Regal ----------
  const globe = parts?.globe;
  let turn = 0;
  if (globe) add({ id: 'globe', at: () => globe.at(), radius: 0.085, on: objects.shelf, label: 'story.ui.globus', onTap() { turn = calm() ? 0 : 9; if (calm()) globe.spin.value += 1.2; play('globe', { at: globe.at(), level: 3 }); onOpen('globe'); }, button: 'story.ui.globus' });

  return {
    root, taps, deck,
    /** zum Prüfen und für Tests: Kennung → offen (0…1) */
    get open() { return moves.map((m) => +m.k.toFixed(2)); },
    tick(dt) {
      for (const m of moves) {
        if (m.k === m.to) continue;
        const d = calm() ? 1 : dt / m.T;
        m.lin = THREE.MathUtils.clamp((m.lin ?? 0) + (m.to ? d : -d), 0, 1);
        m.k = m.lin === m.to ? m.to : ease(m.lin);
        m.set(m.k);
      }
      if (globe && turn > 0.02) { globe.spin.value = (globe.spin.value + turn * dt) % (Math.PI * 2); turn *= Math.exp(-dt * 0.75); }
      parts?.spin?.(!!music?.wanted, dt);
    },
  };
}
