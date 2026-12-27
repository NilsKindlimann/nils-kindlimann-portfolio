// Schritt 1 von 3: baut die Einrichtung (furniture.mjs) und die Raumflächen und schreibt sie als Rohdaten für bake.py.
// Aufruf: node blender/room/build.mjs <tür.json aus parts.py> <bonsai.glb aus bonsai.py> <Arbeitsordner>
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { ROOM, LIGHTMAP } from '../../src/models/room-size.js';
import { shellGeometry } from '../../src/models/room-shell.js';
import { ROOM_LAMPS } from '../../src/models/room-light.js';
import { createKit } from './kit.mjs';
import { furnish } from './furniture.mjs';

const [doorFile, bonsaiFile, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const { groups } = furnish();

// ---------- Zimmertür (BlenderKit): Vorderseite, gestrichen, Beschläge aus Messing ----------
{
  const d = JSON.parse(readFileSync(doorFile));
  const lists = { 'lacquer-door': [[], []], 'brass-fittings': [[], []] };
  d.part.forEach((part, t) => {
    const pos = d.pos.slice(t * 9, t * 9 + 9);
    if (Math.max(pos[2], pos[5], pos[8]) < 0.002) return; // Rückseite steckt in der Wand
    const [x0, , , x1] = d.parts[part];
    const brass = (x0 >= -0.391 && x1 <= -0.3) || (x0 >= 0.392 && x1 <= 0.411);
    const l = lists[brass ? 'brass-fittings' : 'lacquer-door'];
    l[0].push(...pos); l[1].push(...d.nor.slice(t * 9, t * 9 + 9));
  });
  const kit = createKit({}, {});
  kit.at(2.55, ROOM.FLOOR, ROOM.BACK, Math.PI);
  for (const [name, [pos, nor]] of Object.entries(lists)) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
    kit.add(name, g, name === 'lacquer-door' ? '#e6d9c4' : '#b08a4a', [0, 0, 0], { grain: 'y', edge: 1 });
  }
  groups.push({ name: 'room-door', parts: kit.build() });
}

// ---------- Bonsai (BlenderKit): auf dem Sideboard ----------
{
  const b = readFileSync(bonsaiFile);
  const n = b.readUInt32LE(12);
  const j = JSON.parse(b.subarray(20, 20 + n));
  const bin = b.subarray(28 + n);
  const read = (i) => {
    const a = j.accessors[i];
    const v = j.bufferViews[a.bufferView];
    const T = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array, 5121: Uint8Array }[a.componentType];
    const size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
    const o = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
    const arr = new T(bin.buffer.slice(bin.byteOffset + o, bin.byteOffset + o + a.count * size * T.BYTES_PER_ELEMENT));
    return { arr: a.normalized ? Float32Array.from(arr, (x) => x / (2 ** (8 * T.BYTES_PER_ELEMENT) - 1)) : arr, size, count: a.count };
  };
  const prim = j.meshes.flatMap((m) => m.primitives)[0];
  const pos = read(prim.attributes.POSITION);
  const col = read(prim.attributes.COLOR_0);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos.arr), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(read(prim.attributes.NORMAL).arr), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2));
  g.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: pos.count * 3 }, (_, i) => col.arr[Math.floor(i / 3) * col.size + (i % 3)]), 3));
  g.setIndex([...read(prim.indices).arr]);
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(-0.52, ROOM.FLOOR + 0.7, ROOM.BACK - 0.25), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 2.7, 0)), new THREE.Vector3().setScalar(0.5)));
  groups.push({ name: 'room-bonsai', parts: [{ name: 'plant-bonsai', geometry: g }] });
}

// ---------- Rohdaten: ein Block Zahlen, dazu ein Verzeichnis ----------
const chunks = [];
let offset = 0;
const put = (a) => { const at = offset; chunks.push(Buffer.from(a.buffer, a.byteOffset, a.byteLength)); offset += a.byteLength; return [at, a.length]; };
const meshes = [];
const shell = ['floor', 'ceiling', 'front', 'back', 'left', 'right', 'rug'].map((f) => ({ name: f, geometry: shellGeometry(f) }));
let tris = 0;
for (const { name: group, parts, at } of [{ name: 'shell', parts: shell }, ...groups]) for (const { name, geometry: g } of parts) {
  const m = { group, name, at: at ?? null };
  if (at) g.userData.at = at;
  for (const k of ['position', 'normal', 'uv', 'color', 'aLight']) if (g.attributes[k]) m[k] = put(new Float32Array(g.attributes[k].array));
  m.index = put(new Uint32Array(g.index.array));
  meshes.push(m);
  if (group !== 'shell') tris += g.index.count / 3;
  console.log(group.padEnd(13), name.padEnd(22), String(g.index.count / 3).padStart(6), 'Dreiecke', g.attributes.position.count, 'Punkte');
}
writeFileSync(`${out}/room.bin`, Buffer.concat(chunks));
writeFileSync(`${out}/room.json`, JSON.stringify({ room: ROOM, tile: LIGHTMAP.tile, lamps: ROOM_LAMPS, meshes }));
console.log('Dreiecke ohne Hülle:', tris);
