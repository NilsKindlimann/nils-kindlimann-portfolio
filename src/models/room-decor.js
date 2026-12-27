// Einrichtung und Kleinteile (public/models/room-decor.glb).
// Der Raum selbst kommt aus blender/room/ (gebaut, in Cycles gebacken, ein Gitter pro Oberfläche) und steht fest in
// Weltkoordinaten, für Desktop und Handy gleich. Kleinteile auf dem Tisch (blender/decor-prep.py) hängen an einem
// Objekt, das mit dem Layout wandert, oder sind nur im Desktop-Layout zu sehen.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DETAIL } from './surfaces.js';
import { shellGeometry } from './room-shell.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const base = import.meta.env.BASE_URL;

const ROOM_PARTS = ['room-static', 'room-door', 'room-bonsai', 'room-cattree', 'room-record'];
const FOLLOW = { 'decor-books': 'shelf', 'decor-mat': 'cat' }; // wandert mit diesem Objekt
// am Handy ist der Tisch schmaler. Den Stiftehalter bringt jetzt das Gästebuch mit (models/notes.js), auch am Handy.
const DESKTOP_ONLY = ['decor-binder'];

export async function loadRoomDecor({ lite = false, onStatus = () => {}, onProgress } = {}) {
  let gltf;
  try {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    gltf = await loader.loadAsync(`${base}models/room-decor.glb`, onProgress);
  } catch (err) {
    console.warn('[decor] nicht geladen', err);
    onStatus(`Deko NICHT geladen: ${err?.message ?? err}`);
    return null;
  }
  const root = gltf.scene;
  root.updateMatrixWorld(true);
  const take = (name) => {
    const o = root.getObjectByName(name);
    if (!o) return null;
    o.updateWorldMatrix(true, false);
    const m = o.matrixWorld.clone();
    o.removeFromParent();
    m.decompose(o.position, o.quaternion, o.scale);
    o.traverse((x) => {
      if (!x.isMesh) return;
      x.castShadow = false; // Deko wirft keine Schatten (die Selbstverschattung ist in der Textur)
      x.receiveShadow = false;
      x.raycast = () => {}; // fängt keine Klicks
      if (x.material.map) x.material.map.anisotropy = lite ? 1 : 4;
    });
    return o;
  };
  const room = new THREE.Group();
  room.name = 'room-decor';
  for (const n of ROOM_PARTS) { const o = take(n); if (o) room.add(o); }
  const rug = new THREE.Mesh(shellGeometry('rug'), new THREE.MeshStandardMaterial({ name: 'room-wool-rug-top', vertexColors: true, roughness: 0.95 }));
  rug.name = 'room-rug';
  rug.raycast = () => {};
  room.add(rug);
  const desktopOnly = new THREE.Group();
  desktopOnly.name = 'desk-decor';
  for (const n of DESKTOP_ONLY) { const o = take(n); if (o) { desktopOnly.add(o); o.traverse((x) => { if (x.isMesh) x.receiveShadow = true; }); } }
  const follow = Object.entries(FOLLOW).map(([n, id]) => ({ id, obj: take(n) })).filter((f) => f.obj);
  for (const f of follow) f.obj.traverse((x) => { if (x.isMesh) { x.userData.fx = true; x.receiveShadow = true; } }); // fx: kein Hover-Umriss
  onStatus(`Deko geladen: ${room.children.length + desktopOnly.children.length + follow.length} Gegenstände`);
  return {
    room,
    desktopOnly,
    // Kleinteile an ihr Objekt hängen; layout = Lage des Objekts in Blender ({ p, r })
    attach(objects, layout) {
      for (const { id, obj } of follow) {
        const host = objects[id];
        const l = layout[id];
        if (!host || !l) continue;
        // Bücher auf echte Grösse: das höchste war 31 cm und stach durch das Brett darüber
        if (DETAIL && obj.name === 'decor-books') {
          const b = new THREE.Box3().setFromObject(obj);
          const k = 0.79;
          obj.applyMatrix4(new THREE.Matrix4().makeTranslation(b.min.x - 0.035, b.min.y + 0.0085, b.min.z + 0.03)
            .scale(new THREE.Vector3(k, k, k)).multiply(new THREE.Matrix4().makeTranslation(-b.min.x, -b.min.y, -b.min.z)));
        }
        const inv = new THREE.Matrix4().makeRotationY(l.r ?? 0).setPosition(...l.p).invert();
        obj.applyMatrix4(inv);
        host.add(obj);
      }
    },
  };
}
