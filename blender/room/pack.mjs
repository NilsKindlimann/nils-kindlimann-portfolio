// Schritt 3 von 3: Gitter und gebackenes Licht → public/models/room-decor.glb und public/wall/room-light.webp.
// Aufruf: node blender/room/pack.mjs <Arbeitsordner> <Projektordner>
// Braucht @gltf-transform/{core,extensions,functions}, meshoptimizer und sharp (nur beim Bauen, nicht auf der Website).
// Kleinteile auf dem Tisch (Bücher, Matte, Ordner) bleiben aus der bestehenden room-decor.glb erhalten.
import { readFileSync } from 'node:fs';
import { NodeIO, Primitive } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { meshopt, prune, unpartition } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

const [dir, root] = process.argv.slice(2);
const { LIGHTMAP, LIGHT_RECTS } = await import(`${root}/src/models/room-size.js`);
const KEEP = ['decor-books', 'decor-mat', 'decor-binder'];
// Oberfläche → [Rauheit, Metall]. finish.js auf der Website hat das letzte Wort
const SURFACE = { brass: [0.32, 0.55], steel: [0.3, 0.55], walnut: [0.5, 0], lacquer: [0.45, 0], stone: [0.45, 0], ceramic: [0.4, 0], leather: [0.5, 0], glass: [0.12, 0], vinyl: [0.3, 0], iron: [0.55, 0.4], opal: [0.6, 0] };

const info = JSON.parse(readFileSync(`${dir}/room.json`));
const bin = readFileSync(`${dir}/room.bin`);
const light = JSON.parse(readFileSync(`${dir}/light.json`));
const lbin = readFileSync(`${dir}/light.bin`);
const slice = (b, T, [at, n]) => new T(b.buffer.slice(b.byteOffset + at, b.byteOffset + at + n * T.BYTES_PER_ELEMENT));
const baked = (key) => { const [at, n] = light[key]; return slice(lbin, Float32Array, [at, n * 3]); };
const enc = (v, max = 1) => Math.round(255 * Math.sqrt(Math.min(1, Math.max(0, v / max))));

// ---------- Lichtkarte ----------
{
  const T = LIGHTMAP.tile;
  // leicht weichzeichnen, aber nie über den Rand einer Fläche hinaus
  const blur = (src, ch) => {
    const out = new Float32Array(T * T);
    for (const [x0, y0, w, h] of Object.values(LIGHT_RECTS)) for (let y = y0 - 3; y < y0 + h + 3; y++) for (let x = x0 - 3; x < x0 + w + 3; x++) {
      let s = 0;
      let k = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const X = Math.min(x0 + w - 1, Math.max(x0, x + dx));
        const Y = Math.min(y0 + h - 1, Math.max(y0, y + dy));
        const g = (dx ? 1 : 2) * (dy ? 1 : 2);
        s += g * src[((T - 1 - Y) * T + X) * 3 + ch]; // Blender zählt Zeilen von unten
        k += g;
      }
      out[y * T + x] = s / k;
    }
    return out;
  };
  const [lamp, day, ao] = ['LAMP', 'DAY', 'AO'].map((k) => baked(`${k}/map`));
  const px = Buffer.alloc(T * 2 * T * 3);
  const [r, g, b, a, d] = [blur(lamp, 0), blur(lamp, 1), blur(lamp, 2), blur(ao, 0), blur(day, 0)];
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const i = y * T + x;
    const L = (y * T * 2 + x) * 3;
    px.set([enc(r[i], LIGHTMAP.lampMax), enc(g[i], LIGHTMAP.lampMax), enc(b[i], LIGHTMAP.lampMax)], L);
    px.set([enc(a[i]), enc(d[i], LIGHTMAP.dayMax), 0], L + T * 3);
  }
  const top = (v) => v.reduce((m, x) => Math.max(m, x), 0).toFixed(2);
  const f = await sharp(px, { raw: { width: T * 2, height: T, channels: 3 } }).webp({ quality: 92, smartSubsample: true }).toFile(`${root}/public/wall/room-light.webp`);
  console.log('Lichtkarte', f.size, 'Bytes, Lampe max', top(r), 'Tag max', top(d));
}

// ---------- Gitter ----------
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const file = `${root}/public/models/room-decor.glb`;
const doc = await io.read(file);
const scene = doc.getRoot().getDefaultScene() ?? doc.getRoot().listScenes()[0];
for (const n of doc.getRoot().listNodes()) if (!KEEP.includes(n.getName())) n.dispose();
const buffer = doc.getRoot().listBuffers()[0] ?? doc.createBuffer();
const mats = new Map();
const material = (name) => {
  if (!mats.has(name)) {
    const [rough, metal] = SURFACE[name.split('-')[0]] ?? [0.88, 0];
    mats.set(name, doc.createMaterial(`room-${name}`).setRoughnessFactor(rough).setMetallicFactor(metal).setDoubleSided(!/^(plaster|lacquer|walnut|paper|wool)/.test(name)));
  }
  return mats.get(name);
};
let tris = 0;
const groups = new Map();
for (const m of info.meshes) {
  if (m.group === 'shell') continue;
  if (!groups.has(m.group)) { const n = doc.createNode(m.group); scene.addChild(n); if (m.at) n.setTranslation(m.at); groups.set(m.group, n); }
  const count = m.position[1] / 3;
  const [lamp, ao, day] = ['LAMP', 'AO', 'DAY'].map((k) => baked(`${k}/${m.group}/${m.name}`));
  const L = new Uint8Array(count * 4);
  for (let i = 0; i < count; i++) L.set([enc(lamp[i * 3], LIGHTMAP.lampMax), enc(lamp[i * 3 + 1], LIGHTMAP.lampMax), enc(Math.max(ao[i * 3], 0.04)), enc(day[i * 3], LIGHTMAP.dayMax)], i * 4);
  const color = Uint16Array.from(slice(bin, Float32Array, m.color), (v) => Math.round(Math.min(1, v) * 65535));
  const acc = (type, arr, norm = false) => doc.createAccessor().setBuffer(buffer).setType(type).setArray(arr).setNormalized(norm);
  const prim = doc.createPrimitive().setMode(Primitive.Mode.TRIANGLES).setMaterial(material(m.name))
    .setIndices(acc('SCALAR', slice(bin, Uint32Array, m.index)))
    .setAttribute('POSITION', acc('VEC3', slice(bin, Float32Array, m.position)))
    .setAttribute('NORMAL', acc('VEC3', slice(bin, Float32Array, m.normal)))
    .setAttribute('TEXCOORD_0', acc('VEC2', slice(bin, Float32Array, m.uv)))
    .setAttribute('COLOR_0', acc('VEC3', color, true))
    .setAttribute('_LIGHT', acc('VEC4', L, true));
  tris += m.index[1] / 3;
  const node = doc.createNode(`${m.group}-${m.name}`).setMesh(doc.createMesh(`${m.group}-${m.name}`).addPrimitive(prim));
  groups.get(m.group).addChild(node);
}
await doc.transform(prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }), unpartition());
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
await io.write(file, doc);
console.log('Dreiecke', tris, '·', readFileSync(file).length, 'Bytes');
