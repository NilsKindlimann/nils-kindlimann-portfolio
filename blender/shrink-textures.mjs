import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import sharp from 'sharp';
const [src, dst] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(src);
let n = 0, kept = 0;
for (const tex of doc.getRoot().listTextures()) {
  const mats = tex.listParents().map((p) => p.getName?.() ?? '');
  const big = mats.some((m) => /Desk|sketch|card/i.test(m)); // Tisch und Lesbares bleiben scharf
  const color = doc.getGraph().listParentEdges(tex).some((e) => /baseColor/i.test(e.getName()));
  // Farbe braucht Auflösung; Rauheit, Metall, AO, Normalen kaum
  const max = (big ? 1024 : 512) / (color ? 1 : 2);
  const size = tex.getSize();
  if (!size || Math.max(...size) <= max) { kept++; continue; }
  const buf = await sharp(tex.getImage()).resize(max, max, { fit: 'inside' }).toBuffer();
  tex.setImage(buf); n++;
}
console.log('verkleinert', n, 'unverändert', kept);
await io.write(dst, doc);
