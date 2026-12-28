// PLATZHALTER für src/hope-home.js (Paket 5): Hope steht sofort am richtigen Ort, ohne Weg, Halsband und Ohr.
import * as THREE from 'three';

const FLOOR = -0.75;
const PLACES = { gap: { p: [-4.6, FLOOR, 1.75], yaw: 1.2 }, door: { p: [-4.6, FLOOR, 1.45], yaw: -1.57 }, sill: { p: [-4.86, FLOOR + 0.025, 1.4], yaw: 0 } };

export function createHopeHome({ objects }) {
  const cat = objects.cat;
  const body = cat.children[0]; // die Matte und die Trefferbox bleiben auf dem Tisch
  const home = { p: body.position.clone(), q: body.quaternion.clone(), s: body.scale.clone() };
  const rest = cat.children.filter((c) => c !== body).flatMap((c) => { const l = []; c.traverse((m) => l.push([m, m.raycast])); return l; });
  const head = cat.getObjectByName('ORG-spine006') ?? body;
  const q = new THREE.Quaternion();
  const UP = new THREE.Vector3(0, 1, 0);
  let at = 'mat';
  const hope = {
    /** id: 'mat' | 'out' | 'gap' | 'door' | 'sill' */
    place(id) {
      at = id;
      const spot = PLACES[id];
      body.visible = id !== 'out';
      for (const [m, ray] of rest) m.raycast = id === 'mat' ? ray : () => {};
      if (!spot) { body.position.copy(home.p); body.quaternion.copy(home.q); body.scale.copy(home.s); if (id === 'out') body.position.y -= 50; return; }
      cat.updateMatrixWorld(true);
      body.position.copy(cat.worldToLocal(new THREE.Vector3(...spot.p)));
      body.quaternion.copy(cat.getWorldQuaternion(q).invert()).multiply(new THREE.Quaternion().setFromAxisAngle(UP, spot.yaw));
      body.scale.copy(home.s).divideScalar(cat.scale.x); // am Handy ist sie auf dem Tisch kleiner, an der Tür nicht
    },
    walk: async () => {},
    clip() {},
    flick() {},
    turnAway() {},
    dot() {},
    headAt: () => head.getWorldPosition(new THREE.Vector3()),
    tick() {},
    /** nach einem Wechsel des Layouts */
    relayout() { hope.place(at); },
  };
  return hope;
}
