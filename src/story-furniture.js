// Möbel zum Öffnen, von der ersten Minute an: Schublade im USM-Korpus beim Tisch, vier Türen am Sideboard, Kissen im Sessel,
// Plattenspieler, Globus. Zwei Funde (Impfbüchlein, Filzmaus) merkt sich die Geschichte: sie öffnen später Antworten an L.
// Die Teile stecken in den fertigen Modellen und werden beim Laden herausgelöst (wie der Türflügel, models/room-leaf.js):
// gleiches Material, gleiche Eckpunktdaten, kein neuer Shader. Fehlt die Einrichtung, bleibt nur die Schublade.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ROOM } from './models/room-size.js';
import { pieces, part, lampAt, enc } from './models/room-leaf.js';
import { dress } from './story-props.js';
import { as, block, can, carton, face as sheet, layer, propsMaterial, turned } from './models/props-kit.js';
import { addDetail } from './models/surface-detail.js';
import { roomLit } from './models/room-light.js';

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
  const metres = (g, a, b) => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * a, uv.getY(i) * b); return g; }; // Maserung läuft mit u
  const wall = (a, b, turn) => turn(metres(new THREE.PlaneGeometry(a, b, 3, 3), a, b)).translate(x, y, z);
  return [
    wall(w, h, (g) => g.rotateY(Math.PI).translate(0, 0, d / 2)),
    wall(d, h, (g) => g.rotateY(Math.PI / 2).translate(-w / 2 + 0.001, 0, 0)),
    wall(d, h, (g) => g.rotateY(-Math.PI / 2).translate(w / 2 - 0.001, 0, 0)),
    wall(w, d, (g) => g.rotateX(-Math.PI / 2).translate(0, -h / 2 + 0.001, 0)),
    wall(w, d, (g) => g.rotateX(Math.PI / 2).translate(0, h / 2 - 0.001, 0)),
  ].map((g) => stock(g, '#6d4a30')).concat(stock(metres(box(w, 0.014, d - 0.05, x, LOW + 0.235, z + 0.02), w, d), '#7a5437'));
}
const SHELF = LOW + 0.242;
/** Links: Diätfutter in Mengen. Rechts: Planfilm für die Kamera in der Ecke, Decken, Schachteln. Je Fach ein Gitter (props-kit.js) */
function goods() {
  const bays = [[], []];
  const z = Z + 0.13;
  const M = new THREE.Matrix4();
  const c = new THREE.Color();
  // stand = Brett, auf dem es steht, sink: im Stapel wird es an der Auflage dunkler
  const put = (bay, list, x, y, zz, turn = 0, h = 0) => {
    for (const [surf, geo, color, label] of list) {
      const g = stock(as(surf, geo, label), color);
      g.applyMatrix4(M.makeRotationY(turn).setPosition(x, y, zz));
      const { position, _light: l } = g.attributes;
      const p = new THREE.Vector3();
      for (let i = 0; i < l.count; i++) {
        const q = LIT(p.fromBufferAttribute(position, i));
        const k = h ? 0.62 + 0.38 * THREE.MathUtils.smoothstep(p.y - y, 0, Math.min(h * 0.5, 0.03)) : 1;
        l.setXYZW(i, q[0] * k, q[1] * k, q[2] * k, q[3] * k);
      }
      bays[bay].push(g);
    }
  };
  for (let i = 0; i < 6; i++) for (let k = 0; k < (i === 2 ? 2 : i === 5 ? 1 : 3); k++) {
    const n = i * 3 + k; // von Hand gestapelt: nie ganz genau übereinander
    put(0, can(0.041, 0.0365, i % 2 ? '#8fa596' : '#c0c9ba'), -0.745 + i * 0.099 + Math.sin(n * 5.1) * 0.0016, SHELF + k * 0.0368, z + Math.cos(n * 3.7) * 0.0018, Math.PI + Math.sin(n * 2.3) * 0.5, 0.036);
  }
  // Trockenfutter: Karton mit Etikett, oben eingesteckte Lasche
  put(0, [['board', block(0.2, 0.2, 0.1, 0.002), '#8b9d90'], ['print', sheet(0.15, 0.15).rotateY(Math.PI).translate(0, 0.098, -0.0505), '#f4eedf', 'carton'], ['board', block(0.07, 0.0012, 0.03, 0.0005).translate(0, 0.2, -0.033), '#7f9184']], -0.68, LOW, z + 0.05, 0.08, 0.2);
  // runde Blechdose mit Deckel
  put(0, [
    ['enamel', turned([[0, 0], [0.072, 0], [0.0745, 0.0015], [0.075, 0.004], [0.075, 0.05]], 48), '#cfc1a2'],
    ['enamel', turned([[0.0752, 0.03], [0.0768, 0.03], [0.077, 0.0315], [0.077, 0.066], [0.0755, 0.0695], [0.072, 0.0705], [0.068, 0.0697], [0, 0.0697]], 48), '#b9a888'],
    ['print', new THREE.CircleGeometry(0.066, 40).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(0, 0.0699, 0), '#efe6d0', 'lid'],
  ], -0.36, LOW, z + 0.03, 0.4, 0.07);
  // Planfilm
  [['#c08a35', 0.22], ['#cdc2ab', 0.21], ['#c08a35', 0.215], ['#35302b', 0.2]].forEach(([k, w], i) => put(1, carton(w, 0.036, 0.17, k, { lid: 0.024 }).concat([['print', sheet(0.12, 0.0165).rotateY(Math.PI).translate(w * 0.12, 0.024, -0.0856), '#f3ecdc', 'film']]),
    0.74 + (i % 2) * 0.008, SHELF + i * 0.0366, z + 0.03, (i % 3 - 1) * 0.05, 0.036));
  // Archivschachteln mit Schildchen und Klebstreifen
  [['#7d6d57', 0.19], ['#a07f58', 0.17]].forEach(([k, w], i) => put(1, carton(w, 0.09, 0.16, k, { surf: 'kraft', lid: 0.028 }).concat([['print', sheet(0.056, 0.031).rotateY(Math.PI).translate(-0.01, 0.033, -0.0796), '#f2ead8', 'card'], ['print', sheet(0.022, 0.16).rotateX(-Math.PI / 2).translate(0.01, 0.0902, 0), '#d9c79c', 'tape']]),
    1.07, SHELF + i * 0.0905, z + 0.04, i * 0.12 - 0.05, 0.09));
  // Wolldecken: jede zweimal gefaltet, der runde Bruch liegt vorn
  const wool = ['#b7a589', '#75483b', '#a3977f', '#6e675c'];
  for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) {
    const g = layer(0.33 - i * 0.004 - k * 0.003, 0.0225, 0.24 - k * 0.004, i * 2 + k);
    put(1, [['wool', g, c.set(wool[i]).offsetHSL(0, 0, k * 0.012).getStyle()]], 0.79 + Math.sin(i * 2.7) * 0.004, LOW + i * 0.0432 + k * 0.0212, z + 0.05 + k * 0.0015, Math.sin(i * 1.9) * 0.02, 0.022);
  }
  return bays.map((l) => mergeGeometries(l));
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
    const tin = propsMaterial();
    tin.envMap = panels.material.envMap;
    tin.userData.finished = true;
    addDetail(tin, { mixed: true, bump: 1, rough: 1, tone: 1 });
    const set = (surf, g, color, label = null, at = null) => { const x = as(surf, at ? g.applyMatrix4(new THREE.Matrix4().makeRotationY(at[3] ?? 0).setPosition(at[0], at[1], at[2])) : g, label); const d = dress(x, color, [0, 0, 0, 0]); d.deleteAttribute('_light'); return d; };
    const flat = (w, d) => sheet(w, d).rotateX(-Math.PI / 2);
    const inner = [
      box(0.44, 0.005, 0.3, 0, 0.476, 0.015), box(0.005, 0.085, 0.3, -0.2195, 0.519, 0.015), box(0.005, 0.085, 0.3, 0.2195, 0.519, 0.015), box(0.44, 0.085, 0.005, 0, 0.519, -0.133), box(0.44, 0.11, 0.005, 0, 0.53, 0.164),
    ].map((g) => set('enamel', g, '#7a7166')).concat(set('wool', box(0.428, 0.002, 0.288, 0, 0.4793, 0.015), '#4d5249')); // Filzeinlage
    const Y = 0.4804;
    const things = [
      // Impfbüchlein: Umschlag, Blätter, Schild
      set('hide', block(0.092, 0.0008, 0.128, 0.0003), '#7c2f2b', null, [-0.12, Y, 0.07, 0.16]), set('leavesFlat', block(0.088, 0.0034, 0.124, 0.0005), '#e0d4ba', null, [-0.1195, Y + 0.0008, 0.07, 0.16]), set('hide', block(0.092, 0.0008, 0.128, 0.0003), '#7c2f2b', null, [-0.12, Y + 0.0042, 0.07, 0.16]),
      set('print', flat(0.056, 0.03), '#f0e6cf', 'card', [-0.117, Y + 0.0052, 0.05, 0.16]),
      // Leckerli: Blechdose mit Etikett und Deckelrand
      set('tin', turned([[0, 0], [0.032, 0], [0.034, 0.0015], [0.034, 0.05]], 36), '#b9b5ab', null, [0.02, Y, 0.09]), set('print', new THREE.CylinderGeometry(0.0343, 0.0343, 0.042, 36, 1, true).translate(0, 0.0235, 0), '#7f9c8e', 'band', [0.02, Y, 0.09, 2.6]),
      set('tin', turned([[0.0346, 0.0455], [0.0356, 0.046], [0.0358, 0.0575], [0.0345, 0.0595], [0.031, 0.06], [0.03, 0.0592], [0, 0.0592]], 36), '#cbc6ba', null, [0.02, Y, 0.09]),
      // Halsband, doppelt gelegt, mit Schnalle
      set('hide', turned([[0.0345, 0], [0.0372, 0], [0.0374, 0.009], [0.0343, 0.009]], 40), '#8a5a3a', null, [0.13, Y, 0.06]), set('hide', turned([[0.0285, 0], [0.0312, 0], [0.0314, 0.009], [0.0283, 0.009]], 40), '#7d5033', null, [0.134, Y, 0.063]),
      set('brass', new THREE.TorusGeometry(0.0068, 0.0011, 6, 20).translate(0, 0.0068, 0.0378), '#b9985a', null, [0.13, Y, 0.06, 0.5]),
      // Bleistift: sechs Kanten, Spitze, Zwinge, Gummi
      set('enamel', new THREE.CylinderGeometry(0.0037, 0.0037, 0.13, 6).rotateX(Math.PI / 2).translate(0, 0.0034, 0), '#b98a2f', null, [0.075, Y, 0.06, 0.5]), set('timber', new THREE.CylinderGeometry(0.0037, 0.0009, 0.014, 6).rotateX(Math.PI / 2).translate(0, 0.0034, -0.072), '#d5b184', null, [0.075, Y, 0.06, 0.5]),
      set('tin', new THREE.CylinderGeometry(0.0039, 0.0039, 0.009, 12).rotateX(Math.PI / 2).translate(0, 0.0036, 0.0695), '#c9c2b0', null, [0.075, Y, 0.06, 0.5]), set('wool', new THREE.CylinderGeometry(0.0035, 0.0036, 0.008, 12).rotateX(Math.PI / 2).translate(0, 0.0036, 0.078), '#b8766a', null, [0.075, Y, 0.06, 0.5]),
      // Schächtelchen
      ...carton(0.1, 0.014, 0.07, '#cabd9f', { lid: 0.009 }).map(([s, g, k]) => set(s, g, k, null, [0.12, Y, -0.04, -0.1])), set('print', flat(0.05, 0.028), '#f2ead8', 'card', [0.12, Y + 0.0142, -0.04, -0.1]),
    ];
    const box1 = new THREE.Mesh(mergeGeometries([...inner, ...things]), tin);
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
    const things = propsMaterial();
    things.envMap = wood.material.envMap;
    things.envMapIntensity = wood.material.envMapIntensity;
    roomLit(addDetail(things, { mixed: true, bump: 1, rough: 1, tone: 1, ambient: -1 })); // Raumlicht zuletzt
    const inside = BAYS.map((b, i) => {
      const g = new THREE.Group();
      g.visible = false;
      g.add(new THREE.Mesh(mergeGeometries(lining(b)), wood.material));
      g.add(new THREE.Mesh(fill[i], things));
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
