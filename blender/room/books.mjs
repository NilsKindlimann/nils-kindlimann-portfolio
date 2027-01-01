// Tauscht die Bücher (decor-books) in room-decor.glb gegen die aus decor-prep.py. Ohne "write" nur Masse vergleichen.
// Aufruf: node blender/room/books.mjs <books.glb> <Projektordner> [write]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { meshopt, prune, unpartition, mergeDocuments, getBounds } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
const [src, root] = process.argv.slice(2);
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const file = `${root}/public/models/room-decor.glb`;
const doc = await io.read(file), add = await io.read(src);
const find = (d) => d.getRoot().listNodes().filter((n) => /^decor-books/.test(n.getName()));
console.log('alt', JSON.stringify(getBounds(find(doc)[0])), 'neu', JSON.stringify(getBounds(find(add)[0])));
if (process.argv[4] === 'write') {
  const scene = doc.getRoot().listScenes()[0];
  for (const n of find(doc)) n.dispose();
  const map = mergeDocuments(doc, add);
  const n = map.get(find(add)[0]);
  scene.addChild(n);
  for (const s of doc.getRoot().listScenes()) if (s !== scene) s.dispose();
  const [buf, ...rest] = doc.getRoot().listBuffers();
  for (const a of doc.getRoot().listAccessors()) a.setBuffer(buf);
  for (const b of rest) b.dispose();
  const m = n.getMesh().listPrimitives()[0].getMaterial(); m.setName('decor-books');
  const t = m.getBaseColorTexture();
  t.setImage(new Uint8Array(await sharp(Buffer.from(t.getImage())).modulate({ saturation: 0.8 }).webp({ quality: 86 }).toBuffer())).setMimeType('image/webp');
  await doc.transform(prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }), unpartition());
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  await io.write(file, doc);
}
