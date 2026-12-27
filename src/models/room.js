// Hülle des Raums, damit man am Handy 360° schauen kann: Wände, Decke und einfache Platzhalter,
// falls die Einrichtung (room-decor.js) nicht lädt. Boden und Fensterwand: scene.js.
import * as THREE from 'three';
import { plant } from './desk-items.js';
import { ROOM } from './room-size.js';
import { shellGeometry } from './room-shell.js';
import { wallMaterial, WALL_TILE } from './surfaces.js';

const { W, BACK, FLOOR, DOOR } = ROOM;

export function createRoom() {
  const g = new THREE.Group();
  g.name = 'room';
  const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...o });
  const wallMat = wallMaterial('#dcc3a6');
  wallMat.name ||= 'room-plaster-wall';
  for (const face of ['left', 'right', 'back', 'ceiling']) {
    const m = new THREE.Mesh(shellGeometry(face, WALL_TILE), face === 'ceiling' ? mat('#efe3d2', { name: 'room-plaster-ceiling' }) : wallMat);
    m.name = `room-${face}`;
    m.receiveShadow = true;
    g.add(m);
  }
  // Einziges echtes Zusatzlicht: hellt Tisch und Hope von vorn auf. Helligkeit folgt der Tischlampe (room-detail.js)
  const fill = new THREE.PointLight('#ffe2b0', 1.8, 3.2, 2);
  fill.name = 'room-fill';
  fill.position.set(0, 1.45, 1.75);
  g.add(fill);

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

  // geschlossene Läden vor der Öffnung der Fenstertür
  const shutters = new THREE.Mesh(new THREE.BoxGeometry(0.04, DOOR.h, DOOR.w), frameMat);
  shutters.position.set(-W - 0.02, FLOOR + DOOR.h / 2, DOOR.z);
  g.add(shutters);

  // Niedriges Sideboard mit Pflanze
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.5, 0.36), mat('#8a6446', { roughness: 0.7 }));
  board.position.set(0.8, FLOOR + 0.25, BACK - 0.2);
  board.castShadow = board.receiveShadow = true;
  const pot = plant();
  pot.position.set(1.15, FLOOR + 0.5, BACK - 0.2);
  pot.scale.setScalar(1.3);
  g.add(board, pot);

  // Teppich vor dem Sofa
  const rug = new THREE.Mesh(shellGeometry('rug'), mat('#ffffff', { name: 'room-wool-rug-top', vertexColors: true, roughness: 0.95 }));
  rug.name = 'room-rug';
  g.add(rug);

  g.traverse((m) => { if (m.isMesh) m.raycast = () => {}; }); // Deko: fängt keine Klicks
  // Platzhalter, die verschwinden, sobald die Deko aus Blender geladen ist (models/room-decor.js)
  g.userData.placeholders = [door, shutters, board, pot];
  return g;
}
