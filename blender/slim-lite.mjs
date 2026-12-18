// Handy-Szene weiter abspecken (ohne neu zu backen):
// 1) Texturen, die praktisch einfarbig sind, werden zu einem Farbwert im Material (kein Bild mehr)
// 2) Rauheit/Metall-Texturen ausserhalb der Helden-Objekte werden zu Mittelwerten
// 3) gleiche Bilder werden zusammengelegt
// Aufruf: node slim.mjs <in.glb> <out.glb> [--report]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

const [src, dst] = process.argv.slice(2);
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(src);
const root = doc.getRoot();
const KEEP_MR = /Desk|Monitor|display|MacBook|Corps|Screan|lamp/i; // hier bleibt die Rauheits-Textur
const s2l = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const stats = async (tex) => {
  const { data, info } = await sharp(tex.getImage()).resize(64, 64, { fit: 'fill' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const n = info.width * info.height; const mean = [0, 0, 0, 0]; const sq = [0, 0, 0, 0];
  for (let i = 0; i < n; i++) for (let c = 0; c < 4; c++) { const v = data[i * 4 + c] / 255; mean[c] += v; sq[c] += v * v; }
  const sd = mean.map((m, c) => Math.sqrt(Math.max(0, sq[c] / n - (m / n) ** 2)));
  return { mean: mean.map((m) => m / n), sd };
};
let flat = 0, mr = 0;
for (const mat of root.listMaterials()) {
  const name = mat.getName();
  const bt = mat.getBaseColorTexture();
  if (bt && mat.getAlphaMode() === 'OPAQUE') {
    const { mean, sd } = await stats(bt);
    if (Math.max(sd[0], sd[1], sd[2]) < 0.02) {
      const f = mat.getBaseColorFactor();
      mat.setBaseColorFactor([f[0] * s2l(mean[0]), f[1] * s2l(mean[1]), f[2] * s2l(mean[2]), f[3]]);
      mat.setBaseColorTexture(null); flat++;
    }
  }
  const mt = mat.getMetallicRoughnessTexture();
  if (mt) {
    const { mean, sd } = await stats(mt);
    if (Math.max(sd[1], sd[2]) < 0.03 || !KEEP_MR.test(name)) {
      mat.setRoughnessFactor(mat.getRoughnessFactor() * mean[1]);
      mat.setMetallicFactor(mat.getMetallicFactor() * mean[2]);
      mat.setMetallicRoughnessTexture(null); mr++;
    }
  }
  const ot = mat.getOcclusionTexture();
  if (ot) { const { mean, sd } = await stats(ot); if (sd[0] < 0.02 && mean[0] > 0.9) mat.setOcclusionTexture(null); }
  const et = mat.getEmissiveTexture();
  if (et) { const { mean, sd } = await stats(et); if (Math.max(...sd.slice(0, 3)) < 0.02) { const f = mat.getEmissiveFactor(); mat.setEmissiveFactor([f[0] * s2l(mean[0]), f[1] * s2l(mean[1]), f[2] * s2l(mean[2])]); mat.setEmissiveTexture(null); } }
  const nt = mat.getNormalTexture();
  if (nt && !KEEP_MR.test(name)) mat.setNormalTexture(null);
}
const before = root.listTextures().length;
await doc.transform(prune(), dedup());
// Selbstverschattung ist weich: 128 px reichen
let aoSmall = 0;
for (const t of root.listTextures()) {
  const slots = doc.getGraph().listParentEdges(t).map((e) => e.getName()).filter((n) => /Texture$/.test(n));
  const size = t.getSize();
  if (slots.length && slots.every((n) => /occlusion/i.test(n)) && size && Math.max(...size) > 128) {
    t.setImage(await sharp(t.getImage()).resize(128, 128, { fit: 'inside' }).webp({ quality: 80 }).toBuffer()).setMimeType('image/webp'); aoSmall++;
  }
}
console.log('Selbstverschattung auf 128 px:', aoSmall);
const texs = root.listTextures();
let gpu = 0;
for (const t of texs) { const [w, h] = t.getSize() ?? [0, 0]; gpu += w * h * 4 * 1.333; }
console.log(`einfarbig → Farbwert: ${flat}, Rauheit/Metall → Wert: ${mr}, Texturen ${before} → ${texs.length}, Grafikspeicher ≈ ${(gpu / 1e6).toFixed(0)} MB`);
await io.write(dst, doc);
