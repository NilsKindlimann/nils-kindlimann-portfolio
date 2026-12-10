// Wandregale rechts neben dem Monitor: zwei schwebende Bretter mit Büchern und Deko.
// Ursprung = Mitte der Unterkante des unteren Bretts, Rückseite liegt an der Wand.
import * as THREE from 'three';
import { std, rbox, lathe } from './util.js';

const W = 1.0;
const D = 0.24;

export function createShelf() {
  const g = new THREE.Group();
  const boardMat = std('#e6d8c6', { roughness: 0.7 });
  const chrome = std('#e4e4e8', { metalness: 1, roughness: 0.12 });
  const levels = [0, 0.4];
  for (const y of levels) {
    const b = rbox(W, 0.03, D, 0.006, boardMat);
    b.position.set(0, y + 0.015, 0);
    g.add(b);
  }
  const top = (i) => levels[i] + 0.03;

  // unten: Bücher, Kugellampe, Chrombogen
  const bookCols = ['#3a302c', '#efe6d8', '#b5543c', '#d9cdbd', '#efe6d8', '#6e2f27', '#2f2a28'];
  let x = -W / 2 + 0.06;
  bookCols.forEach((c, i) => {
    const w = 0.026 + (i % 3) * 0.006;
    const h = 0.2 + ((i * 7) % 5) * 0.012;
    const b = rbox(w, h, 0.15, 0.003, std(c, { roughness: 0.8 }));
    b.position.set(x + w / 2, top(0) + h / 2, -0.02);
    if (i === bookCols.length - 1) { b.rotation.z = -0.2; b.position.x += 0.022; }
    g.add(b);
    x += w + 0.003;
  });
  const lampBase = lathe([[0, 0], [0.04, 0], [0.04, 0.075], [0.03, 0.08], [0, 0.08]], chrome);
  lampBase.position.set(0.12, top(0), 0);
  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.075, 28, 18), std('#f7e7cf', { emissive: '#ffcf96', emissiveIntensity: 1.2, roughness: 0.3 }));
  globe.position.set(0.12, top(0) + 0.14, 0);
  globe.userData.noShadow = true;
  const glow = new THREE.PointLight('#ffc27a', 0.5, 1.6, 1.6);
  glow.position.copy(globe.position);
  const arch = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.022, 14, 28, Math.PI), chrome);
  arch.position.set(0.36, top(0) + 0.07, 0.02);
  for (const sx of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.07, 14), chrome);
    leg.position.set(0.36 + sx * 0.06, top(0) + 0.035, 0.02);
    g.add(leg);
  }
  g.add(lampBase, globe, glow, arch);

  // oben: Treppen-Skulptur und dunkle Kugel
  const stone = std('#eadfce', { roughness: 0.9 });
  for (let i = 0; i < 4; i++) {
    const st = rbox(0.06, 0.05 * (i + 1), 0.12, 0.003, stone);
    st.position.set(-0.2 + i * 0.06, top(1) + 0.025 * (i + 1), 0);
    g.add(st);
  }
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.07, 28, 18), std('#141416', { roughness: 0.08, metalness: 0.6 }));
  ball.position.set(0.28, top(1) + 0.07, 0.01);
  g.add(ball);

  g.userData.setGlow = (on) => {
    globe.material.emissiveIntensity = on ? 1.2 : 0.05;
    glow.intensity = on ? 0.5 : 0;
  };
  return g;
}
