// Balkontür: Bewegung des Flügels, Blick zur Tür, Raststelle des Drehstuhls und der Schnitt aus dem Raummodell
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { createSwing, lookTo, DOOR, DOOR_AT } from '../src/story-door.js';

test('Der Flügel weicht Hope aus und fällt danach auf die Handbreit zurück', () => {
  const s = createSwing({});
  const run = (sec) => { for (let t = 0; t < sec; t += 1 / 60) s.tick(1 / 60); };
  s.yieldTo(15.8); run(2);
  assert.ok(Math.abs(s.angle - 15.8) < 0.3, `offen ${s.angle}`);
  assert.equal(s.wedge, 'jammed');
  s.yieldTo(0); run(3);
  assert.ok(Math.abs(s.angle - DOOR.rest.gap) < 0.3, `zurück ${s.angle}`);
});
import { nextStop, createSwivel } from '../src/swivel.js';
import { cutLeaf, createLeafLight, HINGE, LEAF_W } from '../src/models/room-leaf.js';
import { furnish } from '../blender/room/furniture.mjs';

const RAD = Math.PI / 180;
const near = (a, b, e = 0.05) => assert.ok(Math.abs(a - b) < e, `${a} statt ${b}`);
function door({ open = true, calm = false, answer = {} } = {}) {
  const log = [];
  const s = createSwing({ movable: () => open, calm: () => calm, on(name) { log.push(name); return answer[name]; } });
  return { s, log, run: (sec, dt = 1 / 60) => { for (let t = 0; t < sec; t += dt) s.tick(dt); } };
}

test('auf dem verklemmten Keil gibt der Flügel höchstens 3 cm nach und kommt zurück', () => {
  const { s, log, run } = door();
  s.grab(true);
  s.push(-40);
  run(1);
  assert.ok(10 - s.angle > 1.5 && 10 - s.angle <= DOOR.give + 0.01);
  assert.ok(Math.sin((10 - s.angle) * RAD) * LEAF_W < 0.035);
  run(3);
  assert.equal(s.pose, 'gap', 'halten hilft nicht');
  assert.deepEqual(log, ['creak', 'tried'], 'ein Zug zählt einmal');
  s.grab(false);
  run(1);
  near(s.angle, 10);
});

test('nur wer entscheiden darf, bewegt den losen Flügel', () => {
  const { s, run } = door({ open: false });
  s.set({ wedge: 'loose' });
  s.grab(true); s.push(0); run(2);
  assert.equal(s.pose, 'gap');
  assert.ok(s.angle > 7);
  assert.equal(s.go('shut'), false);
});

test('zuziehen: erst nach 1,2 s am Rahmen, die Klinke sinkt mit', () => {
  const { s, log, run } = door();
  s.set({ wedge: 'loose' });
  s.grab(true); s.push(0); run(0.9);
  assert.ok(s.progress > 0.2 && s.progress < 1);
  assert.ok(s.grip > 0.1);
  s.grab(false); run(2.5);
  near(s.angle, 10, 0.6);
  assert.equal(s.pose, 'gap', 'losgelassen: nichts entschieden');
  s.grab(true); s.push(0); run(1.9);
  assert.equal(s.pose, 'shut');
  assert.equal(s.held, false, 'die Hand ist los');
  assert.ok(s.latched);
  assert.equal(log.filter((x) => x === 'closed').length, 1);
  run(2);
  near(s.angle, 0);
});

test('aufstossen: der lose Keil hält zuerst dagegen, dann rutscht er weg', () => {
  const { s, log, run } = door();
  s.set({ wedge: 'loose' });
  s.grab(true); s.push(15); run(1);
  assert.ok(s.angle < 12.5);
  s.push(85); run(2.2);
  assert.equal(s.pose, 'wide');
  assert.equal(s.wedge, 'floor');
  assert.ok(log.indexOf('wedge') < log.indexOf('opened') && log.includes('wedge'));
  run(3);
  near(s.angle, 80, 0.3);
});

test('sagt die Geschichte nein, geht der Flügel zurück auf die Handbreit', () => {
  const { s, run } = door({ answer: { closed: false } });
  s.set({ wedge: 'loose' });
  assert.equal(s.go('shut'), true);
  run(5);
  assert.equal(s.pose, 'gap');
  near(s.angle, 10, 0.6);
});

test('Knöpfe entscheiden dasselbe wie die Hand, auch bei tiefer Bildrate und reduzierter Bewegung', () => {
  for (const [to, end] of [['shut', 0], ['wide', 80]]) {
    for (const calm of [false, true]) {
      const { s, log, run } = door({ calm });
      s.set({ wedge: 'loose' });
      assert.equal(s.go(to), true);
      run(4, 0.1);
      assert.equal(s.pose, to);
      near(s.angle, end, 0.3);
      assert.equal(log.filter((x) => x === 'closed' || x === 'opened').length, 1);
      assert.equal(s.go('shut'), false, 'danach ist es entschieden');
    }
  }
});

test('antippen ändert nie etwas', () => {
  for (const leaf of ['gap', 'shut', 'wide', 'side']) {
    const { s, run } = door();
    s.set({ leaf, wedge: leaf === 'gap' ? 'jammed' : 'floor' }, true);
    s.knock(); run(3);
    assert.equal(s.pose, leaf);
    near(s.angle, DOOR.rest[leaf], 0.3);
  }
});

test('Blick zur Tür: links vom Tisch, rund ein Viertel herum', () => {
  const g = lookTo(DOOR_AT, [0, 0.76, 1.02], [0, 0.2, -0.2], [0, 0.5, 1.27]);
  assert.ok(g.yaw > 80 * RAD && g.yaw < 100 * RAD);
  const p = lookTo([0, 0.2, -0.2], [0, 0.76, 1.02], [0, 0.2, -0.2]);
  near(p.yaw, 0, 1e-9);
  near(p.pitch, 0, 1e-9);
});

test('Drehstuhl: zusätzliche Raststelle an der Tür, sonst alles wie vorher', () => {
  const e = 90 * RAD;
  const deg = (x) => Math.round(x / RAD);
  assert.equal(deg(nextStop(0, 1)), 60);
  assert.equal(deg(nextStop(60 * RAD, 1, e)), 90);
  assert.equal(deg(nextStop(e, 1, e)), 120);
  assert.equal(deg(nextStop(e, -1, e)), 60);
  assert.equal(deg(nextStop(120 * RAD, -1, e)), 90);
  assert.equal(deg(nextStop(-240 * RAD, -1, e)), -270, 'auch von der anderen Seite');
  for (const dir of [1, -1]) {
    const s = createSwivel({ extra: () => e });
    for (let i = 0; i < 7; i++) { s.step(dir); for (let t = 0; t < 3; t += 1 / 60) s.tick(1 / 60); }
    near(s.yaw, 0, 1e-6); // einmal herum: wieder genau vor dem Tisch
  }
});

test('face dreht auf dem kürzeren Weg und bleibt dort', () => {
  const s = createSwivel();
  s.face(-170 * RAD); for (let t = 0; t < 4; t += 1 / 60) s.tick(1 / 60);
  s.face(170 * RAD); s.tick(1 / 60);
  assert.ok(s.yaw < -169 * RAD || s.yaw > 169 * RAD);
  for (let t = 0; t < 4; t += 1 / 60) s.tick(1 / 60);
  near(s.yaw, 170 * RAD, 1e-6);
});

test('Zustände der Geschichte: mit und ohne Keil, Unbekanntes ändert nichts', () => {
  const { s } = door();
  s.set({ leaf: 'side', wedge: 'loose' }, true);
  assert.deepEqual([s.pose, s.wedge, s.angle], ['side', 'loose', DOOR.rest.side]);
  s.set('shut', true);
  assert.deepEqual([s.pose, s.wedge, s.latched], ['shut', 'floor', true]);
  const warn = console.warn;
  console.warn = () => {};
  s.set('offen', true);
  console.warn = warn;
  assert.equal(s.pose, 'shut');
});

// ---------- Der Schnitt ----------
/** Holz und Messing der Einrichtung aus der ausgelieferten Datei, ohne Lader und ohne Browser */
async function shipped() {
  await MeshoptDecoder.ready;
  const b = readFileSync(new URL('../public/models/room-decor.glb', import.meta.url));
  const len = b.readUInt32LE(12);
  const j = JSON.parse(b.subarray(20, 20 + len));
  const bin = b.subarray(28 + len);
  const views = new Map();
  const view = (i) => {
    if (views.has(i)) return views.get(i);
    const e = j.bufferViews[i].extensions.EXT_meshopt_compression;
    const out = new Uint8Array(e.count * e.byteStride);
    MeshoptDecoder.decodeGltfBuffer(out, e.count, e.byteStride, bin.subarray(e.byteOffset ?? 0, (e.byteOffset ?? 0) + e.byteLength), e.mode, e.filter);
    views.set(i, { out, stride: e.byteStride });
    return views.get(i);
  };
  const T = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
  const N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
  const read = (i) => {
    const a = j.accessors[i];
    const { out, stride } = view(a.bufferView);
    const A = T[a.componentType];
    const n = N[a.type];
    const data = new A(a.count * n);
    for (let k = 0; k < a.count; k++) data.set(new A(out.slice((a.byteOffset ?? 0) + k * stride, (a.byteOffset ?? 0) + k * stride + n * A.BYTES_PER_ELEMENT).buffer), k * n);
    return new THREE.BufferAttribute(data, n, !!a.normalized);
  };
  const room = new THREE.Group();
  for (const node of j.nodes.filter((n) => /^room-(static|leaf)-(lacquer-joinery|brass-fittings)$/.test(n.name))) {
    const prim = j.meshes[node.mesh].primitives[0];
    const g = new THREE.BufferGeometry();
    for (const [k, i] of Object.entries(prim.attributes)) g.setAttribute({ POSITION: 'position', NORMAL: 'normal' }[k] ?? k.toLowerCase(), read(i));
    g.setIndex(read(prim.indices));
    const m = new THREE.Mesh(g);
    m.name = node.name;
    if (node.translation) m.position.fromArray(node.translation);
    if (node.rotation) m.quaternion.fromArray(node.rotation);
    if (node.scale) m.scale.fromArray(node.scale);
    room.add(m);
  }
  return room;
}
const tris = (o) => { let n = 0; o.traverse((m) => { if (m.isMesh) n += m.geometry.index.count / 3; }); return n; };
function sits(cut) { // am Ort der geschlossenen Tür, ganz auf einer Seite der Angel
  cut.leaf.updateWorldMatrix(true, true);
  const b = new THREE.Box3().setFromObject(cut.leaf);
  near(b.max.z, HINGE.z, 0.002);
  near(b.min.y, HINGE.y, 0.002);
  assert.ok(b.min.z > HINGE.z - LEAF_W - 0.13);
}

test('Flügel aus der ausgelieferten Datei: alle Dreiecke bleiben, Griff einzeln', async () => {
  const room = await shipped();
  const before = tris(room);
  const cut = cutLeaf(room);
  assert.equal(tris(room), before);
  assert.deepEqual(cut.meshes.map((m) => [m.name, tris(m)]), [['story-leaf-lacquer-joinery', 1620], ['story-leaf-brass-fittings', 332], ['story-leaf-brass-fittings', 160]]);
  assert.equal(tris(cut.handle), 160);
  sits(cut);
});

test('Licht: zu wie gebacken, offen sieht die Aussenseite die Lampen', async () => {
  const cut = cutLeaf(await shipped());
  const set = createLeafLight(cut, 80 * RAD);
  const m = cut.meshes[0];
  const { normal, _light: l } = m.geometry.attributes;
  const out = [];
  for (let i = 0; i < normal.count; i++) if (normal.getX(i) < -0.9) out.push(i);
  const mean = () => out.reduce((s, i) => s + l.array[i * 4], 0) / out.length;
  set(0);
  const shut = mean();
  set(80 * RAD);
  assert.ok(shut < 20 && mean() > 45, `${shut} → ${mean()}`);
  set(0);
  near(mean(), shut, 1e-9);
});

test('neuer Bau (blender/room) bringt den Flügel als eigene Gruppe, mit demselben Ergebnis', () => {
  const room = new THREE.Group();
  for (const { name, parts } of furnish().groups) for (const p of parts) { const m = new THREE.Mesh(p.geometry); m.name = `${name}-${p.name}`; room.add(m); }
  const before = tris(room);
  const cut = cutLeaf(room);
  assert.equal(tris(room), before);
  assert.equal(tris(cut.leaf), 1620 + 332 + 160);
  assert.equal(tris(cut.handle), 160);
  assert.equal(room.getObjectByName('room-leaf-lacquer-joinery'), undefined);
  sits(cut);
});

test('An Hope gelehnt lässt sich der Flügel nicht durch sie hindurch ziehen', () => {
  const s = createSwing({});
  const run = (sec) => { for (let t = 0; t < sec; t += 1 / 60) s.tick(1 / 60); };
  s.set({ leaf: 'side', wedge: 'loose' }); s.yieldTo(39); run(3);
  s.grab(true); s.push(0); run(1);
  assert.ok(s.angle > 38, `${s.angle}`);
});

test('Loslassen entscheidet nur, wenn er fast ganz offen steht, sonst fällt der Flügel zurück', () => {
  for (const [to, pose] of [[80, 'wide'], [40, 'gap'], [0, 'gap']]) {
    const s = createSwing({ movable: () => true });
    const run = (sec) => { for (let t = 0; t < sec; t += 1 / 60) s.tick(1 / 60); };
    s.set({ leaf: 'gap', wedge: 'loose' });
    s.grab(true); s.push(to); run(0.6); s.grab(false); run(3);
    assert.equal(s.pose, pose);
  }
});
