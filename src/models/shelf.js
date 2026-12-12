// Bücherregal im Hintergrund (steht auf dem Boden; Ursprung = Mitte der Unterkante).
import * as THREE from 'three';
import { std, rbox, lathe, rng } from './util.js';

const W = 0.86;
const H = 1.95;
const D = 0.27;
const T = 0.025;
const COLORS = ['#b4532f', '#efe4d2', '#d9c3a3', '#7d8b6a', '#5a3d2b', '#c8744f', '#e8dcc8', '#3b2a20', '#a9643f', '#8e9a80'];

export function createShelf() {
  const g = new THREE.Group();
  const wood = std('#9a6238', { roughness: 0.65 });
  const side = (x) => {
    const m = rbox(T, H, D, 0.004, wood);
    m.position.set(x, H / 2, 0);
    return m;
  };
  const backPanel = rbox(W, H, 0.012, 0.002, std('#7a4d2e', { roughness: 0.85 }));
  backPanel.position.set(0, H / 2, -D / 2 + 0.006);
  g.add(side(-W / 2 + T / 2), side(W / 2 - T / 2), backPanel);
  const levels = [0.02, 0.42, 0.8, 1.18, 1.56, H - T / 2];
  for (const y of levels) {
    const b = rbox(W - T * 2, T, D, 0.004, wood);
    b.position.set(0, y, 0);
    g.add(b);
  }

  const r = rng(7);
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const mats = COLORS.map((c) => std(c, { roughness: 0.85 }));
  const inner = W - T * 2 - 0.02;
  const prop = {
    plant(x, y) {
      const pot = lathe([[0, 0], [0.035, 0], [0.045, 0.07], [0, 0.07]], std('#e9e2d4'));
      const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 1), std('#4f7a4a', { flatShading: true }));
      bush.position.y = 0.11;
      bush.scale.y = 1.2;
      const p = new THREE.Group().add(pot, bush);
      p.position.set(x, y, 0.02);
      return p;
    },
    globe(x, y) {
      const base = lathe([[0, 0], [0.04, 0], [0.04, 0.01], [0.008, 0.02], [0.008, 0.05], [0, 0.05]], std('#2b2b2e', { metalness: 0.5 }));
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.07, 20, 14), std('#7d9bb0', { roughness: 0.5 }));
      ball.position.y = 0.12;
      const land = new THREE.Mesh(new THREE.IcosahedronGeometry(0.071, 1), std('#4f7a4a', { flatShading: true, wireframe: true }));
      land.position.y = 0.12;
      const p = new THREE.Group().add(base, ball, land);
      p.position.set(x, y, 0.02);
      p.userData.spin = land;
      return p;
    },
    camera(x, y) {
      const body = rbox(0.13, 0.08, 0.06, 0.008, std('#1f1f23', { roughness: 0.5 }));
      body.position.y = 0.04;
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.05, 20), std('#111114', { metalness: 0.6, roughness: 0.3 }));
      lens.rotation.x = Math.PI / 2;
      lens.position.set(0.01, 0.04, 0.05);
      const glass = new THREE.Mesh(new THREE.CircleGeometry(0.026, 20), std('#31506e', { roughness: 0.1, metalness: 0.8 }));
      glass.position.set(0.01, 0.04, 0.0755);
      const p = new THREE.Group().add(body, lens, glass);
      p.position.set(x, y, 0.03);
      p.rotation.y = -0.3;
      return p;
    },
    frame(x, y) {
      const f = rbox(0.14, 0.18, 0.012, 0.003, std('#e9e2d4'));
      const pic = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.15), std('#e0a23e', { roughness: 0.9 }));
      pic.position.z = 0.0065;
      const p = new THREE.Group().add(f, pic);
      p.position.set(x, y + 0.09, 0);
      p.rotation.x = -0.14;
      return p;
    },
    stack(x, y) {
      const p = new THREE.Group();
      for (let i = 0; i < 3; i++) {
        const b = new THREE.Mesh(boxGeo, mats[Math.floor(r() * mats.length)]);
        b.scale.set(0.2 - i * 0.015, 0.03, 0.15);
        b.position.y = 0.015 + i * 0.03;
        b.rotation.y = (r() - 0.5) * 0.3;
        p.add(b);
      }
      p.position.set(x, y, 0.02);
      return p;
    },
  };
  const propPlan = [['stack', 'right'], ['camera', 'left'], ['globe', 'right'], ['frame', 'left'], ['plant', 'right']];
  let spin = null;
  levels.slice(0, 5).forEach((ly, li) => {
    const y = ly + T / 2;
    const [kind, where] = propPlan[li];
    const reserve = 0.24;
    let x = -inner / 2 + (where === 'left' ? reserve : 0);
    const end = inner / 2 - (where === 'right' ? reserve : 0);
    while (x < end - 0.02) {
      const w = 0.022 + r() * 0.03;
      if (x + w > end) break;
      const h = 0.2 + r() * 0.12;
      const b = new THREE.Mesh(boxGeo, mats[Math.floor(r() * mats.length)]);
      b.scale.set(w, h, 0.15 + r() * 0.04);
      b.position.set(x + w / 2, y + h / 2, -0.02);
      // letztes Buch der Reihe lehnt sich an
      if (x + w + 0.06 > end && r() > 0.3) {
        b.rotation.z = where === 'right' ? -0.22 : 0.22;
        b.position.y -= 0.004;
        b.position.x += where === 'right' ? 0.02 : -0.0;
      }
      g.add(b);
      x += w + 0.002;
    }
    const px = where === 'left' ? -inner / 2 + reserve / 2 : inner / 2 - reserve / 2;
    const p = prop[kind](px, y);
    if (p.userData.spin) spin = p.userData.spin;
    g.add(p);
  });
  g.userData.tick = (dt) => {
    if (spin) spin.rotation.y += dt * 0.25;
  };
  return g;
}
