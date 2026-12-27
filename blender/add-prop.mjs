// Einzelnes Deko-Modell in room-decor.glb einfügen (oder ersetzen), ohne die anderen neu zu backen.
// Aufruf: node blender/add-prop.mjs <neu.glb> <room-decor.glb> (braucht @gltf-transform/{core,extensions,functions} und meshoptimizer)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { mergeDocuments, meshopt, prune, unpartition, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const [src, dst] = process.argv.slice(2);
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(dst);
const add = await io.read(src);
await add.transform(weld(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
add.createExtension(EXTMeshoptCompression).dispose();
const root = doc.getRoot();
const scene = root.getDefaultScene() ?? root.listScenes()[0];
const names = add.getRoot().listNodes().map((n) => n.getName());
root.listNodes().filter((n) => names.includes(n.getName())).forEach((n) => n.dispose());
mergeDocuments(doc, add);
for (const s of root.listScenes()) if (s !== scene) { s.listChildren().forEach((n) => scene.addChild(n)); s.dispose(); }
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
await doc.transform(prune(), unpartition());
await io.write(dst, doc);
console.log(names, root.listNodes().map((n) => n.getName()));
