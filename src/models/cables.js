// Kabel: Monitor und MacBook hängen an (weissen) Kabeln, die über die hintere Tischkante zum Boden laufen.
// Ein einziges Mesh (alle Kabel zusammengeführt = ein Zeichenaufruf), keine Schatten, keine Textur.
// Die Kabel hängen an den Objekten: verschiebt das Layout ein Objekt (Handy-Layout, Fenstergrösse),
// wird das Mesh neu gebaut.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Anschluss am Objekt (lokale Koordinaten, Meter) und seitlicher Versatz des Kabelwegs
const SPECS = [
  { id: 'monitor', at: [0, 0.015, -0.09], drift: 0.06 },
  { id: 'macbook', at: [-0.17, 0.006, -0.02], drift: -0.12, side: true },
];

export function createCables(scene, objects, desk) {
  const mat = new THREE.MeshStandardMaterial({ color: '#e4e1db', roughness: 0.62, metalness: 0 });
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
  mesh.name = 'cables';
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  scene.add(mesh);
  const v = new THREE.Vector3();
  const box = new THREE.Box3();
  let key = '';

  function build() {
    box.setFromObject(desk);
    const top = 0.0125; // Oberfläche der Blender-Tischplatte (Leder) liegt gut 1 cm über 0
    const back = box.min.z;
    const floor = box.min.y + 0.004;
    const parts = [];
    for (const s of SPECS) {
      const o = objects[s.id];
      if (!o || !o.visible || o.scale.x < 0.01) continue;
      o.updateWorldMatrix(true, false);
      const a = o.localToWorld(v.set(...s.at)).clone();
      const x = a.x + s.drift;
      const pts = [a];
      if (s.side) pts.push(new THREE.Vector3(a.x - 0.035, top, a.z - 0.01)); // MacBook: erst seitlich weg
      pts.push(
        new THREE.Vector3((a.x + x) / 2, top, (a.z + back) / 2 + 0.03),
        new THREE.Vector3(x, top, back + 0.025),
        new THREE.Vector3(x + 0.004, top - 0.012, back - 0.008), // über die Kante
        new THREE.Vector3(x + 0.02, floor * 0.45, back - 0.035), // hängt durch
        new THREE.Vector3(x + 0.05, floor + 0.01, back - 0.09),
        new THREE.Vector3(x + 0.12, floor, back - 0.16),
      );
      const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
      parts.push(new THREE.TubeGeometry(curve, 90, 0.0026, 6, false));
    }
    mesh.geometry.dispose();
    mesh.geometry = parts.length ? mergeGeometries(parts) : new THREE.BufferGeometry();
    parts.forEach((g) => g.dispose());
  }

  // Neu bauen, wenn sich ein Objekt bewegt hat (billig: nur Positionen vergleichen)
  let t = 0;
  function update(dt) {
    t += dt;
    if (t < 0.25) return;
    t = 0;
    const k = SPECS.map((s) => {
      const o = objects[s.id];
      return o ? `${o.position.x.toFixed(3)},${o.position.z.toFixed(3)},${o.rotation.y.toFixed(2)},${o.scale.x.toFixed(2)},${o.visible}` : '-';
    }).join('|') + desk.scale.x.toFixed(3) + desk.scale.z.toFixed(3);
    if (k !== key) {
      key = k;
      build();
    }
  }
  return { update, mesh };
}
