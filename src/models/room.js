// Hülle des Raums, damit man am Handy 360° schauen kann: Wände, Decke, Sockelleisten und einfache Platzhalter,
// falls die Deko aus Blender nicht lädt. Die Einrichtung steht in room-decor.js (Blender) und room-props.js (gecodet).
import * as THREE from 'three';
import { plant } from './desk-items.js';
import { wallMaterial, metricUV, skirting, DETAIL, WALL_TILE } from './surfaces.js';

const WALL = '#dcc3a6';
const W = 3.4; // halbe Raumbreite (Seitenwände bei ±W, ausserhalb der Desktop-Ansicht samt Orbit)
const BACK = 2.6; // Wand hinter dem Betrachter
const FLOOR = -0.75;
const CEIL = 2.1;

export function createRoom() {
  const g = new THREE.Group();
  g.name = 'room';
  const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...o });
  const wallMat = wallMaterial(WALL);
  const depth = BACK + 0.9;
  const h = CEIL - FLOOR;

  const side = (x) => {
    const m = new THREE.Mesh(metricUV(new THREE.PlaneGeometry(depth, h), depth, h, WALL_TILE), wallMat);
    m.position.set(x, FLOOR + h / 2, (BACK - 0.9) / 2);
    m.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2;
    m.receiveShadow = true;
    return m;
  };
  const rear = new THREE.Mesh(metricUV(new THREE.PlaneGeometry(W * 2, h), W * 2, h, WALL_TILE), wallMat);
  rear.position.set(0, FLOOR + h / 2, BACK);
  rear.rotation.y = Math.PI;
  rear.receiveShadow = true;
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, depth), mat('#efe3d2'));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, CEIL, (BACK - 0.9) / 2);
  // Sockelleisten
  const skirtMat = mat('#c4a888', { roughness: DETAIL ? 0.6 : 0.9 });
  const skirt = (w, x, z, ry) => {
    if (DETAIL) {
      const m = skirting(w, skirtMat);
      m.position.set(x, FLOOR, z);
      m.rotation.y = ry === 0 ? Math.PI : x < 0 ? Math.PI / 2 : -Math.PI / 2; // Vorderseite zum Raum
      return m;
    }
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, 0.015), skirtMat);
    m.position.set(x, FLOOR + 0.04, z);
    m.rotation.y = ry;
    return m;
  };
  g.add(side(-W), side(W), rear, ceiling,
    skirt(depth, -W + 0.008, (BACK - 0.9) / 2, Math.PI / 2), skirt(depth, W - 0.008, (BACK - 0.9) / 2, Math.PI / 2), skirt(W * 2, 0, BACK - 0.008, 0));

  // Deckenleuchte: Scheibe, die mit den anderen Lampen mitleuchtet (room-light.js). Kein echtes Licht
  const lampDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.05, 32), mat('#fff3df', { emissive: '#ffe2b0', emissiveIntensity: 0.12 }));
  lampDisc.position.set(0, CEIL - 0.03, 0.9);
  // Einziges echtes Zusatzlicht: hellt Tisch und Hope von vorn auf. Helligkeit folgt der Tischlampe (room-detail.js)
  const fill = new THREE.PointLight('#ffe2b0', 1.8, 3.2, 2);
  fill.name = 'room-fill';
  fill.position.set(0, 1.45, 1.75);
  g.add(lampDisc, fill);

  // Tür hinter dem Betrachter
  const door = new THREE.Group();
  const frameMat = mat('#efe6d8');
  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.86, 2.0, 0.04), mat('#b98d63', { roughness: 0.7 }));
  panel.position.y = 1.0;
  const fl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.06, 0.06), frameMat);
  fl.position.set(-0.46, 1.03, 0);
  const fr = fl.clone();
  fr.position.x = 0.46;
  const ft = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.06, 0.06), frameMat);
  ft.position.y = 2.06;
  const handle = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 12), mat('#d8c39a', { metalness: 0.8, roughness: 0.3 }));
  handle.position.set(0.32, 1.0, -0.04);
  door.add(panel, fl, fr, ft, handle);
  door.position.set(-1.2, FLOOR, BACK - 0.03);
  g.add(door);

  // Die zwei leeren «bald»-Bilderrahmen sind der Notizwand gewichen (models/notes.js, an der Fensterwand:
  // diese Wand hier liegt hinter dem Betrachter und ist in der Übersicht nie zu sehen).

  // Niedriges Sideboard mit Pflanze
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.5, 0.36), mat('#8a6446', { roughness: 0.7 }));
  board.position.set(0.8, FLOOR + 0.25, BACK - 0.2);
  board.castShadow = board.receiveShadow = true;
  const pot = plant();
  pot.position.set(1.15, FLOOR + 0.5, BACK - 0.2);
  pot.scale.setScalar(1.3);
  g.add(board, pot);

  // Teppich unter Tisch und Stuhl
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.6), mat('#a65f43', { roughness: 1 }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0, FLOOR + 0.004, 0.55);
  rug.receiveShadow = true;
  g.add(rug);

  g.traverse((m) => { if (m.isMesh) m.raycast = () => {}; }); // Deko: fängt keine Klicks
  // Platzhalter, die verschwinden, sobald die Deko aus Blender geladen ist (models/room-decor.js)
  g.userData.placeholders = [door, board, pot, rug];
  return g;
}
