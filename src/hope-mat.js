// Was auf der Schneidematte von Hope bleibt, wenn sie weg ist: ein paar Haare und ein warmer, etwas matter Fleck.
import * as THREE from 'three';
import { canvasTex, rng } from './models/util.js';

function hairTexture(seed) {
  const { ctx, tex } = canvasTex(256, 256);
  const R = rng(seed);
  ctx.lineCap = 'round';
  for (let i = 0; i < 24; i++) { // ein paar, kein Büschel
    const a = R() * Math.PI * 2;
    const d = R() ** 0.5 * 104;
    const x = 128 + Math.cos(a) * d;
    const y = 128 + Math.sin(a) * d * 0.7;
    const dir = R() * Math.PI * 2;
    const len = 16 + R() * 30;
    const curl = (R() - 0.5) * 34;
    ctx.strokeStyle = `rgba(${R() < 0.3 ? '150,146,144' : '236,230,222'},${0.4 + R() * 0.45})`;
    ctx.lineWidth = 0.7 + R() * 0.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.cos(dir) * len * 0.5 - Math.sin(dir) * curl, y + Math.sin(dir) * len * 0.5 + Math.cos(dir) * curl, x + Math.cos(dir) * len, y + Math.sin(dir) * len);
    ctx.stroke();
  }
  return tex;
}
function warmTexture() {
  const { ctx, tex } = canvasTex(128, 128);
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  g.addColorStop(0, 'rgba(178,150,122,.13)');
  g.addColorStop(0.55, 'rgba(178,150,122,.08)');
  g.addColorStop(1, 'rgba(178,150,122,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return tex;
}

/** cat: Objektgruppe der Katze (die Matte wandert mit ihr) · top: Höhe der Matte · c: Mitte des Flecks, beides in der Gruppe */
export function createMatTrace({ cat, top, c }) {
  const g = new THREE.Group();
  g.name = 'hope-trace';
  const flat = (w, d, map, lift, order) => {
    // matt: raue Fläche ohne Glanz, darum hebt sich der Fleck von der glatten Matte ab
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.position.y = lift;
    m.renderOrder = order;
    m.raycast = () => {};
    m.userData.fx = true;
    m.receiveShadow = true;
    g.add(m);
    return m;
  };
  flat(0.23, 0.3, warmTexture(), 0.0005, 0.6);
  flat(0.15, 0.15, hairTexture(4711), 0.0009, 0.7).position.set(0.02, 0.0009, 0.03);
  g.position.set(c.x, top, c.z);
  g.rotation.y = 0.35;
  g.visible = false;
  cat.add(g);
  return { group: g, show(on) { g.visible = on; } };
}
