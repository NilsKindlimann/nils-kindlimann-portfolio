// Der bewegliche Flügel der Balkontür. room-decor.glb bringt die Tür in einem Stück mit dem übrigen Holz und Messing;
// der Flügel besteht aber aus lauter ganzen, unverbundenen Teilen und lässt sich beim Laden herauslösen.
// Nach einem neuen Bau (blender/room/) liegt er schon als Gruppe room-leaf bereit; beides geht.
// Gleiches Material, gleiche Daten pro Eckpunkt, also auch kein neuer Shader.
import * as THREE from 'three';
import { ROOM, LIGHTMAP } from './room-size.js';
import { ROOM_LAMPS } from './room-light.js';

const { W, FLOOR, DOOR } = ROOM;
/** Angel: auf der Zimmerseite des Flügels, sonst drückt seine Kante beim Öffnen in den Rahmen */
export const HINGE = new THREE.Vector3(-W - 0.107, FLOOR + 0.025, DOOR.z + DOOR.w / 2 - 0.002);
export const LEAF_W = DOOR.w / 2 - 0.004; // Breite des Flügels
export const HANDLE = new THREE.Vector3(-W - 0.075, FLOOR + 1.06, DOOR.z); // Drehpunkt des Griffs

// Grenzen in Metern: ganz darin = gehört zum Flügel. Die Schlagleiste (und mit ihr Stange und Griff) sitzt auf diesem Flügel.
const BOX = { x: [-W - 0.16, -W], y: [FLOOR + 0.01, FLOOR + DOOR.h + 0.01], z: [DOOR.z - 0.026, HINGE.z + 0.0006] };
const LEVER = 0.12; // der Griff ragt über die Leiste hinaus

/** Welche Dreiecke gehören zusammen? index: Eckpunkte, count: Anzahl Punkte → Liste von Listen mit Dreiecksnummern */
export function pieces(index, count) {
  const up = Int32Array.from({ length: count }, (_, i) => i);
  const find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let t = 0; t < index.length; t += 3) for (const k of [1, 2]) up[find(index[t + k])] = find(index[t]);
  const out = new Map();
  for (let t = 0; t < index.length; t += 3) {
    const r = find(index[t]);
    if (!out.has(r)) out.set(r, []);
    out.get(r).push(t / 3);
  }
  return [...out.values()];
}

/** Gehört ein Teil mit diesen Grenzen zum Flügel? brass: Messing darf mit dem Griff weiter nach links ragen */
export function inLeaf(box, brass = false) {
  const lo = BOX.z[0] - (brass ? LEVER : 0);
  return box.min.x >= BOX.x[0] && box.max.x <= BOX.x[1] && box.min.y >= BOX.y[0] && box.max.y <= BOX.y[1] && box.min.z >= lo && box.max.z <= BOX.z[1];
}

// Eckpunktdaten nur der gewünschten Punkte, im selben Zahlenformat
function some(attr, ids) {
  const n = attr.itemSize;
  const src = attr.isInterleavedBufferAttribute ? attr.data.array : attr.array;
  const [stride, off] = attr.isInterleavedBufferAttribute ? [attr.data.stride, attr.offset] : [n, 0];
  const out = new src.constructor(ids.length * n);
  ids.forEach((id, i) => { for (let c = 0; c < n; c++) out[i * n + c] = src[id * stride + off + c]; });
  return new THREE.BufferAttribute(out, n, attr.normalized);
}
export function part(mesh, tris, index) {
  const ids = [];
  const at = new Map();
  const idx = tris.flatMap((t) => [0, 1, 2].map((k) => {
    const v = index[t * 3 + k];
    if (!at.has(v)) { at.set(v, ids.length); ids.push(v); }
    return at.get(v);
  }));
  const g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(mesh.geometry.attributes)) g.setAttribute(name, some(a, ids));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, mesh.material);
  m.castShadow = m.receiveShadow = false;
  m.raycast = () => {};
  return m;
}

// Die Füllungen enden 5 mm unter dem Querholz: von unten schien ein heller Strich durch. Ihre Oberkante geht darum 1 cm hinauf.
function closeSlit(mesh) {
  const p = mesh.geometry.attributes.position;
  const top = FLOOR + 0.57;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld);
    if (Math.abs(v.y - top) < 0.002 && v.x > -W - 0.142 && v.x < -W - 0.118 && Math.abs(v.z - DOOR.z) < DOOR.w / 2) p.setY(i, p.getY(i) + 0.01 / mesh.matrixWorld.elements[5]);
  }
  p.needsUpdate = true;
}

/**
 * Löst den Flügel aus der Einrichtung und hängt ihn an eine Angel.
 * → { leaf, handle, meshes } oder null (Einrichtung nicht geladen). leaf.rotation.y = -Öffnungswinkel, handle.rotation.x = Griff
 */
export function cutLeaf(room) {
  const leaf = new THREE.Group();
  leaf.name = 'story-leaf';
  leaf.position.copy(HINGE);
  const handle = new THREE.Group();
  handle.name = 'story-leaf-handle';
  handle.position.copy(HANDLE).sub(HINGE);
  leaf.add(handle);
  room.updateWorldMatrix(true, true);
  const v = new THREE.Vector3();
  const meshes = [];
  const ready = !!room.getObjectByName('room-leaf-lacquer-joinery'); // eigene Gruppe: nicht raten, sonst schwingt die Kante des festen Flügels mit
  for (const [from, name] of ['room-static', 'room-leaf'].flatMap((g) => [[g, 'lacquer-joinery'], [g, 'brass-fittings']])) {
    const mesh = room.getObjectByName(`${from}-${name}`);
    if (!mesh) continue;
    const brass = name.startsWith('brass');
    const p = mesh.geometry.attributes.position;
    const index = mesh.geometry.index.array;
    const move = [];
    const lever = [];
    const stay = [];
    for (const tris of pieces(index, p.count)) {
      const b = new THREE.Box3();
      for (const t of tris) for (let k = 0; k < 3; k++) b.expandByPoint(v.fromBufferAttribute(p, index[t * 3 + k]).applyMatrix4(mesh.matrixWorld));
      const list = (ready && from === 'room-static') || !inLeaf(b, brass) ? stay : brass && b.min.z < BOX.z[0] ? lever : move;
      for (const t of tris) list.push(t);
    }
    const add = (tris, parent, at) => {
      const m = part(mesh, tris, index);
      m.name = `story-leaf-${name}`;
      new THREE.Matrix4().makeTranslation(-at.x, -at.y, -at.z).multiply(mesh.matrixWorld).decompose(m.position, m.quaternion, m.scale);
      parent.add(m);
      meshes.push(m);
    };
    if (!brass) { closeSlit(mesh); clearSeam(mesh); }
    if (move.length) add(move, leaf, HINGE);
    if (lever.length) add(lever, handle, HANDLE);
    if (!stay.length) mesh.removeFromParent();
    else mesh.geometry.setIndex(stay.flatMap((t) => [index[t * 3], index[t * 3 + 1], index[t * 3 + 2]]));
  }
  if (!meshes.length) return null;
  room.add(leaf);
  return { leaf, handle, meshes };
}

// Der stehende Flügel lag an der Schlagleiste im Schatten: gebacken fast schwarz, und jetzt steht die Kante frei.
function clearSeam(mesh) {
  const { position, normal, _light: light } = mesh.geometry.attributes;
  if (!light) return;
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const rot = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
  for (let i = 0; i < light.count; i++) {
    p.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
    if (p.z > DOOR.z || p.z < DOOR.z - 0.03 || p.x > -W - 0.1 || p.x < -W - 0.16) continue;
    n.fromBufferAttribute(normal, i).applyMatrix3(rot).normalize();
    if (n.x < 0.5 && n.z < 0.9) continue; // Aussenseite bleibt, wie sie ist
    const [r, g] = lampAt(p, n);
    light.array[i * 4] = Math.max(light.array[i * 4], enc(r));
    light.array[i * 4 + 1] = Math.max(light.array[i * 4 + 1], enc(g));
    light.array[i * 4 + 2] = Math.max(light.array[i * 4 + 2], 190);
  }
  light.needsUpdate = true;
}

// ---------- Licht auf dem offenen Flügel ----------
// Gebacken wurde die geschlossene Tür: die Aussenseite hat nie eine Lampe gesehen und stünde abends schwarz im Zimmer.
// Offen wird das Lampenlicht darum nachgerechnet, mit derselben Formel, die Cycles für eine Punktlampe benutzt, und einem
// festen Anteil Rückwurf. Beide Zahlen stammen vom gebackenen Flügel selbst (Zimmerseite: 0.026 · Rechnung + 0.15).
const K = 1 / (4 * Math.PI ** 2);
const BOUNCE = [0.15, 0.062]; // Rot, Grün; Blau folgt im Shader
const SPOT = Math.cos((59 * Math.PI) / 180);
const lamps = ROOM_LAMPS.map((l) => ({
  at: new THREE.Vector3(...l.at), power: l.power, color: new THREE.Color(l.color),
  aim: l.aim && new THREE.Vector3(...l.aim).sub(new THREE.Vector3(...l.at)).normalize(),
}));
const d = new THREE.Vector3();
/** Lampenlicht (Rot, Grün) an einem Ort mit dieser Normalen, ohne Schatten */
export function lampAt(p, n) {
  let [r, g] = BOUNCE;
  for (const l of lamps) {
    d.copy(l.at).sub(p);
    const d2 = d.lengthSq();
    d.normalize();
    const spot = l.aim ? Math.max(0, (-d.dot(l.aim) - SPOT) / (1 - SPOT)) : 1;
    const e = (K * Math.max(0, d.dot(n)) * l.power * spot) / d2;
    r += e * l.color.r;
    g += e * l.color.g;
  }
  return [r, g];
}
export const enc = (v) => Math.round(255 * Math.sqrt(Math.min(1, v / LIGHTMAP.lampMax)));

/** Rechnet das Licht für den ganz offenen Flügel (wide, rad) und blendet danach nur noch: set(Öffnungswinkel in rad) */
export function createLeafLight({ leaf, meshes }, wide) {
  const was = leaf.rotation.y;
  leaf.rotation.y = -wide;
  leaf.updateWorldMatrix(true, true);
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const rot = new THREE.Matrix3();
  const parts = meshes.map((m) => {
    const { position, normal, _light: light } = m.geometry.attributes;
    if (!light) return null;
    light.setUsage(THREE.DynamicDrawUsage);
    const shut = light.array;
    rot.getNormalMatrix(m.matrixWorld);
    const open = new Uint8Array(shut.length);
    for (let i = 0; i < light.count; i++) {
      p.fromBufferAttribute(position, i).applyMatrix4(m.matrixWorld);
      n.fromBufferAttribute(normal, i).applyMatrix3(rot).normalize();
      const k = i * 4;
      const [r, g] = lampAt(p, n);
      const out = Math.max(0, -n.z); // Aussenseite: schaut jetzt ins Zimmer
      const far = THREE.MathUtils.clamp((p.x - HINGE.x) / LEAF_W, 0, 1);
      if (shut[k] < 12 && n.z > -0.9) [shut[k], shut[k + 1]] = [46, 28]; // steckte in der Fuge zwischen den Flügeln
      open[k] = enc(r);
      open[k + 1] = enc(g);
      open[k + 2] = Math.max(shut[k + 2], 190);
      open[k + 3] = shut[k + 3] * (1 - out * (0.3 + 0.16 * far)); // Tageslicht nur noch von der Seite
    }
    return { light, shut: shut.slice(), open };
  }).filter(Boolean);
  leaf.rotation.y = was;
  leaf.updateWorldMatrix(true, true);
  let last = -1;
  return (angle) => {
    const w = THREE.MathUtils.smoothstep(angle, 0.12, wide * 0.8);
    if (Math.abs(w - last) < 0.004) return;
    last = w;
    for (const { light, shut, open } of parts) {
      for (let i = 0; i < shut.length; i++) light.array[i] = shut[i] + (open[i] - shut[i]) * w;
      light.needsUpdate = true;
    }
  };
}
