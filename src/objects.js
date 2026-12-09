// Objekt-Fabrik: erzeugt jeden Gegenstand als eigene Group.
//
// MODELL-KONVENTION (gilt auch für die Blender-Modelle ab M2):
// - Ursprung = Mitte der Unterseite, steht auf y = 0 (Tischoberfläche)
// - Vorderseite zeigt nach +Z (zum Betrachter)
// - Masse in Metern, keine Transformationen auf dem Root (Position/Rotation/Skalierung kommen aus layout.js)
// - Benannte Teile, die der Code animiert: 'screen' (Monitor/MacBook/Phone), 'cap' (Lampe), 'card' (Visitenkarte)
// So kann jedes Objekt später durch ein glTF ersetzt werden, ohne dass Layout oder Interaktion angepasst werden müssen.
import * as THREE from 'three';
import { createWindow } from './window.js';

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra });
const box = (w, h, d, m) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
};

const BUILDERS = {
  monitor() {
    const g = new THREE.Group();
    const frame = box(1.0, 0.58, 0.04, mat('#1d1d1f'));
    frame.position.y = 0.52;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.52), mat('#3d7bd9', { emissive: '#1c3f74', emissiveIntensity: 0.6 }));
    screen.position.set(0, 0.52, 0.021);
    screen.name = 'screen';
    const neck = box(0.05, 0.25, 0.05, mat('#2b2b2e'));
    neck.position.y = 0.13;
    const foot = box(0.28, 0.02, 0.18, mat('#2b2b2e'));
    foot.position.y = 0.01;
    g.add(frame, screen, neck, foot);
    return g;
  },

  macbook() {
    const g = new THREE.Group();
    const alu = mat('#b9bcc2', { metalness: 0.4 });
    const base = box(0.34, 0.015, 0.24, alu);
    base.position.y = 0.008;
    const lid = new THREE.Group();
    const lidBox = box(0.34, 0.012, 0.24, alu);
    lidBox.position.z = -0.12;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.31, 0.2), mat('#e8e2d6', { emissive: '#6e665a', emissiveIntensity: 0.5 }));
    screen.rotation.x = -Math.PI / 2;
    screen.position.set(0, 0.0065, -0.12);
    screen.name = 'screen';
    lid.add(lidBox, screen);
    lid.position.set(0, 0.015, -0.12);
    lid.rotation.x = Math.PI / 2 - 0.25;
    g.add(base, lid);
    return g;
  },

  phone() {
    const g = new THREE.Group();
    const body = box(0.075, 0.009, 0.155, mat('#202024'));
    body.position.y = 0.005;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.068, 0.145), mat('#e05a47', { emissive: '#7a2a1e', emissiveIntensity: 0.6 }));
    screen.rotation.x = -Math.PI / 2;
    screen.position.y = 0.0101;
    screen.name = 'screen';
    g.add(body, screen);
    return g;
  },

  sketchbook() {
    const g = new THREE.Group();
    ['#2f4858', '#a23b2a', '#e2c290'].forEach((c, i) => {
      const b = box(0.24 - i * 0.02, 0.025, 0.32 - i * 0.02, mat(c));
      b.position.y = 0.0125 + i * 0.026;
      b.rotation.y = (i - 1) * 0.12;
      g.add(b);
    });
    return g;
  },

  card() {
    const g = new THREE.Group();
    const card = box(0.085, 0.003, 0.055, mat('#f4efe6'));
    card.position.y = 0.0015;
    card.name = 'card';
    g.add(card);
    return g;
  },

  lamp() {
    const g = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.16, 16), mat('#efe6d8'));
    stem.position.y = 0.08;
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      mat('#f0c080', { emissive: '#ffb866', emissiveIntensity: 0.8 }),
    );
    cap.position.y = 0.15;
    cap.name = 'cap';
    for (const m of [stem, cap]) m.castShadow = true;
    const light = new THREE.PointLight('#ffb866', 1.2, 3, 1.6);
    light.position.set(0, 0.18, 0);
    light.castShadow = true;
    light.shadow.mapSize.set(512, 512);
    light.name = 'light';
    g.add(stem, cap, light);
    return g;
  },

  window: () => createWindow(),

  // Deko (nicht klickbar)
  plant() {
    const g = new THREE.Group();
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.1, 16), mat('#c8744f'));
    pot.position.y = 0.05;
    const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 0), mat('#4f7a4a', { flatShading: true }));
    leaves.position.y = 0.2;
    for (const m of [pot, leaves]) m.castShadow = true;
    g.add(pot, leaves);
    return g;
  },
  mug() {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.09, 16), mat('#e9e2d4'));
    m.position.y = 0.045;
    m.castShadow = true;
    return new THREE.Group().add(m);
  },
  mouse() {
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.05, 4, 8), mat('#2b2b2e'));
    m.rotation.x = Math.PI / 2;
    m.scale.y = 0.5;
    m.position.y = 0.015;
    m.castShadow = true;
    return new THREE.Group().add(m);
  },
};

// Unsichtbare, etwas grössere Trefferbox: kleine Objekte (Phone, Karte) lassen sich so auch auf dem Handy gut antippen.
function addHitProxy(group, pad) {
  const b = new THREE.Box3().setFromObject(group);
  const size = b.getSize(new THREE.Vector3());
  const center = b.getCenter(new THREE.Vector3());
  const proxy = new THREE.Mesh(
    new THREE.BoxGeometry(size.x + pad, Math.max(size.y, 0.02) + pad * 0.5, size.z + pad),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  proxy.position.copy(center);
  proxy.userData.hitProxy = true;
  group.add(proxy);
}

export const INTERACTIVE_IDS = ['monitor', 'macbook', 'phone', 'sketchbook', 'card', 'window', 'lamp'];
export const DECO_IDS = ['plant', 'mug', 'mouse'];

/**
 * Erzeugt ein Objekt. Später: wenn ein glTF für die id geladen ist, wird dieses statt der Greybox verwendet.
 * @param {string} id
 * @param {THREE.Object3D} [model] optionales geladenes Modell (gleiche Konvention)
 */
export function createObject(id, model) {
  const g = new THREE.Group();
  g.name = id;
  const inner = model ?? BUILDERS[id]();
  g.add(inner);
  // Hooks des Modells (z. B. update/setWeather beim Fenster) an der Group verfügbar machen
  for (const k of ['update', 'setWeather', 'setCurtain', 'getCurtain', 'curtains']) if (inner.userData[k]) g.userData[k] = inner.userData[k];
  const interactive = INTERACTIVE_IDS.includes(id);
  if (interactive) {
    g.userData.id = id;
    addHitProxy(g, ['phone', 'card'].includes(id) ? 0.06 : 0.02);
  }
  return g;
}

// Tisch mit variabler Grösse (pro Layout)
export function createDesk() {
  const g = new THREE.Group();
  g.name = 'desk';
  const top = box(1, 0.05, 1, mat('#8a6a4f', { roughness: 0.6 }));
  top.position.y = -0.025;
  const legs = [0, 1, 2, 3].map(() => {
    const l = box(0.06, 0.7, 0.06, mat('#5c4634'));
    l.position.y = -0.4;
    return l;
  });
  g.add(top, ...legs);
  g.userData.setSize = (w, d) => {
    top.scale.set(w, 1, d);
    const x = w / 2 - 0.1;
    const z = d / 2 - 0.1;
    [[-x, -z], [x, -z], [-x, z], [x, z]].forEach(([lx, lz], i) => legs[i].position.set(lx, -0.4, lz));
  };
  return g;
}

// Fokuspunkt und Grösse aus der Bounding Box (ohne Trefferbox) – funktioniert auch nach Modell-Tausch oder Umplatzieren.
export function focusInfo(group) {
  const b = new THREE.Box3();
  group.traverse((m) => {
    if (m.isMesh && !m.userData.hitProxy) b.expandByObject(m);
  });
  return { center: b.getCenter(new THREE.Vector3()), size: b.getSize(new THREE.Vector3()) };
}
