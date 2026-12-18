// Raum rundherum, damit man am Handy 360° schauen kann. Vorerst schlicht mit Platzhaltern;
// was an die Wände kommt, wird später entschieden.
import * as THREE from 'three';
import { canvasTex } from './util.js';
import { plant } from './desk-items.js';

const WALL = '#dcc3a6';
const W = 3.4; // halbe Raumbreite (Seitenwände bei ±W, ausserhalb der Desktop-Ansicht samt Orbit)
const BACK = 2.6; // Wand hinter dem Betrachter
const FLOOR = -0.75;
const CEIL = 2.1;

export function createRoom() {
  const g = new THREE.Group();
  g.name = 'room';
  const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...o });
  const wallMat = mat(WALL);
  const depth = BACK + 0.9;
  const h = CEIL - FLOOR;

  const side = (x) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(depth, h), wallMat);
    m.position.set(x, FLOOR + h / 2, (BACK - 0.9) / 2);
    m.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2;
    m.receiveShadow = true;
    return m;
  };
  const rear = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, h), wallMat);
  rear.position.set(0, FLOOR + h / 2, BACK);
  rear.rotation.y = Math.PI;
  rear.receiveShadow = true;
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, depth), mat('#efe3d2'));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, CEIL, (BACK - 0.9) / 2);
  // Sockelleisten
  const skirtMat = mat('#c4a888');
  const skirt = (w, x, z, ry) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, 0.015), skirtMat);
    m.position.set(x, FLOOR + 0.04, z);
    m.rotation.y = ry;
    return m;
  };
  g.add(side(-W), side(W), rear, ceiling,
    skirt(depth, -W + 0.008, (BACK - 0.9) / 2, Math.PI / 2), skirt(depth, W - 0.008, (BACK - 0.9) / 2, Math.PI / 2), skirt(W * 2, 0, BACK - 0.008, 0));

  // Deckenleuchte: nur leuchtende Scheibe, kein zusätzliches Schattenlicht
  const lampDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.05, 32), mat('#fff3df', { emissive: '#ffe2b0', emissiveIntensity: 0.6 }));
  lampDisc.position.set(0, CEIL - 0.03, 0.9);
  // Weiches Licht für den hinteren Raumteil (ohne Schatten, kurze Reichweite: der Tisch bleibt wie er ist)
  const back = new THREE.PointLight('#ffe2b0', 2.2, 3.2, 2);
  back.position.set(0, 1.5, BACK - 0.7);
  g.add(lampDisc, back);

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

  // Zwei leere Bilderrahmen: Platzhalter für später
  const { ctx, tex } = canvasTex(256, 320);
  ctx.fillStyle = '#f4efe6';
  ctx.fillRect(0, 0, 256, 320);
  ctx.strokeStyle = '#d9cdbd';
  ctx.setLineDash([10, 8]);
  ctx.lineWidth = 4;
  ctx.strokeRect(22, 22, 212, 276);
  ctx.fillStyle = '#9a8f82';
  ctx.font = 'italic 34px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('bald', 128, 170);
  for (const [x, y] of [[0.45, 0.9], [1.15, 1.05]]) {
    const f = new THREE.Group();
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.62, 0.03), mat('#3d3229'));
    const art = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.54), mat('#ffffff', { map: tex }));
    art.position.z = 0.017;
    f.add(back, art);
    f.position.set(x, y, BACK - 0.02);
    f.rotation.y = Math.PI;
    g.add(f);
  }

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
