// Wirft aus einer .glb alle Bilder, die src/models/finish.js nicht mehr braucht (Rauheit, Metall, Normalen, Farbe bei
// einfarbigen Materialien, alles an Gegenständen, die die Website nicht lädt) und trägt die festen Werte ins Material ein.
// Geometrie, Knoten, Skelett und Animationen bleiben Byte für Byte gleich. Nur Node, keine Pakete.
//
//   node blender/strip-maps.mjs <in.glb> <out.glb> [--ao-from <andere.glb>]
//
// --ao-from: Selbstverschattung aus der Handy-Datei nehmen (sie ist weich, dort reichen kleine Bilder)
import { readFileSync, writeFileSync } from 'node:fs';
import { SURFACE, ruleFor } from '../src/models/finish.js';

const [src, dst, , aoFile] = process.argv.slice(2);
const linear = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));

function read(file) {
  const b = readFileSync(file);
  const n = b.readUInt32LE(12);
  return { json: JSON.parse(b.subarray(20, 20 + n)), bin: b.subarray(28 + n) };
}
const imageOf = (j, t) => (t ? j.textures[t.index].extensions?.EXT_texture_webp?.source ?? j.textures[t.index].source : null);
// Wo die Bytes wirklich liegen: komprimierte Geometrie steht in der Erweiterung, buffer 1 ist nur ein leerer Platzhalter
const placeOf = (v) => v.extensions?.EXT_meshopt_compression ?? v;
const bytesOf = (f, v) => { const p = placeOf(v); return f.bin.subarray(p.byteOffset ?? 0, (p.byteOffset ?? 0) + p.byteLength); };

const file = read(src);
const { json } = file;
const other = aoFile ? read(aoFile) : null;
const otherAo = new Map((other?.json.materials ?? []).map((m) => [m.name, imageOf(other.json, m.occlusionTexture)]));

// ---------- Materialien: nur behalten, was finish.js zeigt ----------
for (const m of json.materials) {
  const pbr = (m.pbrMetallicRoughness ??= {});
  const ext = m.extensions ?? {};
  delete m.normalTexture;
  delete pbr.metallicRoughnessTexture;
  if (ext.KHR_materials_transmission) { // dünner Glasfilm statt echter Lichtbrechung (siehe blender-scene.js)
    m.alphaMode = 'BLEND';
    pbr.baseColorFactor = [...(pbr.baseColorFactor ?? [1, 1, 1]).slice(0, 3), 0.18];
    pbr.roughnessFactor = Math.min(pbr.roughnessFactor ?? 1, 0.08);
  }
  delete m.extensions;
  if (m.name === 'cat body') { delete m.occlusionTexture; delete m.emissiveTexture; delete m.emissiveFactor; pbr.metallicFactor = 0; pbr.roughnessFactor = 1; continue; } // Farbe: daran erkennt der Fell-Shader Haut und Augen
  const [, surface, { color, ao, glow } = {}] = ruleFor(m.name) ?? [];
  if (!ao) delete m.occlusionTexture;
  if (!glow) { delete m.emissiveTexture; delete m.emissiveFactor; }
  if (!surface || color) delete pbr.baseColorTexture;
  if (color) pbr.baseColorFactor = [...linear(color), 1];
  if (surface) [pbr.roughnessFactor, pbr.metallicFactor] = SURFACE[surface];
}

// ---------- Texturen und Bilder neu zählen, Unbenutztes fällt weg ----------
const images = [];
const textures = [];
const known = new Map();
const extra = []; // Bilder aus der anderen Datei: { image, bytes }
function keep(slot, from, img, sampler) {
  const key = `${from === other ? 'o' : ''}${img}|${sampler}`;
  if (!known.has(key)) {
    const old = from.json.images[img];
    const image = { ...old };
    if (from === other) extra.push({ image, bytes: bytesOf(other, other.json.bufferViews[old.bufferView]) });
    images.push(image);
    textures.push({ sampler, extensions: { EXT_texture_webp: { source: images.length - 1 } } });
    known.set(key, textures.length - 1);
  }
  slot.index = known.get(key);
}
for (const m of json.materials) {
  for (const s of [m.pbrMetallicRoughness.baseColorTexture, m.emissiveTexture, m.occlusionTexture]) {
    if (!s) continue;
    const { sampler } = json.textures[s.index];
    const small = s === m.occlusionTexture ? otherAo.get(m.name) : null;
    if (small != null) keep(s, other, small, sampler); else keep(s, file, imageOf(json, s), sampler);
  }
}

// ---------- Datenblock neu packen ----------
const chunks = [];
let at = 0;
const push = (bytes) => { const o = at; const pad = (4 - (bytes.length % 4)) % 4; chunks.push(bytes, Buffer.alloc(pad)); at += bytes.length + pad; return o; };
const imageViews = new Set(json.images.map((i) => i.bufferView));
const usedViews = new Set(images.filter((i) => !extra.some((e) => e.image === i)).map((i) => i.bufferView));
const views = [];
const viewIndex = new Map();
json.bufferViews.forEach((v, i) => {
  if (imageViews.has(i) && !usedViews.has(i)) return;
  placeOf(v).byteOffset = push(bytesOf(file, v));
  viewIndex.set(i, views.push(v) - 1);
});
for (const i of images) if (!extra.some((e) => e.image === i)) i.bufferView = viewIndex.get(i.bufferView);
for (const { image, bytes } of extra) image.bufferView = views.push({ buffer: 0, byteOffset: push(bytes), byteLength: bytes.length }) - 1;
for (const a of json.accessors) {
  if (a.bufferView !== undefined) a.bufferView = viewIndex.get(a.bufferView);
  if (a.sparse) for (const s of [a.sparse.indices, a.sparse.values]) s.bufferView = viewIndex.get(s.bufferView);
}
console.log(`Texturen ${json.textures.length} → ${textures.length}, Daten ${file.bin.length} → ${at} Bytes`);
Object.assign(json, { images, textures, bufferViews: views });
json.buffers[0].byteLength = at;
const inUse = JSON.stringify(json);
for (const k of ['extensionsUsed', 'extensionsRequired']) json[k] = json[k].filter((e) => !e.startsWith('KHR_materials') || inUse.includes(`"${e}":`));

let head = Buffer.from(JSON.stringify(json));
head = Buffer.concat([head, Buffer.alloc((4 - (head.length % 4)) % 4, 0x20)]);
const u32 = (...n) => { const b = Buffer.alloc(n.length * 4); n.forEach((x, i) => b.writeUInt32LE(x, i * 4)); return b; };
writeFileSync(dst, Buffer.concat([u32(0x46546c67, 2, 28 + head.length + at, head.length, 0x4e4f534a), head, u32(at, 0x004e4942), ...chunks]));
