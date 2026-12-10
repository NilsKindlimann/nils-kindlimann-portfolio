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
import * as items from './models/desk-items.js';
import { createPhone } from './models/phone.js';
import { createSketchbook } from './models/sketchbook.js';
import { createCat } from './models/cat.js';
import { createShelf } from './models/shelf.js';
import * as props from './models/props.js';
import { canvasTex } from './models/util.js';

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra });
const box = (w, h, d, m) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
};

const BUILDERS = {
  monitor: items.monitor,
  macbook: items.macbook,
  card: items.card,
  lamp: items.lamp,
  plant: items.plant,
  mug: items.mug,
  mouse: items.mouse,
  keyboard: items.keyboard,
  phone: createPhone,
  sketchbook: createSketchbook,
  cat: createCat,
  shelf: createShelf,
  poster: props.poster,
  pencup: props.pencup,
  note: props.note,
  bigbook: props.bigbook,
  box: props.box,
  chair: props.chair,
  window: () => createWindow(),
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

export const INTERACTIVE_IDS = ['monitor', 'macbook', 'phone', 'sketchbook', 'card', 'window', 'lamp', 'cat'];
export const DECO_IDS = ['plant', 'mug', 'mouse', 'keyboard', 'shelf', 'poster', 'pencup', 'note', 'bigbook', 'box', 'chair'];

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
  // Hooks des Modells (tick, tap, setWeather …) an der Group verfügbar machen
  Object.assign(g.userData, inner.userData);
  g.traverse((m) => {
    if (m.isMesh && !m.userData.noShadow) m.castShadow = m.receiveShadow = true;
  });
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
  // Holzmaserung als Canvas-Textur
  const { ctx, tex } = canvasTex(512, 256);
  ctx.fillStyle = '#b48d68';
  ctx.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 90; i++) {
    ctx.strokeStyle = `rgba(${i % 3 ? '70,48,30' : '170,135,100'},${0.06 + (i % 5) * 0.025})`;
    ctx.lineWidth = 1 + (i % 4);
    ctx.beginPath();
    const y = (i * 37) % 256;
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(170, y + ((i * 13) % 14) - 7, 340, y - ((i * 7) % 12) + 6, 512, y + ((i * 5) % 8) - 4);
    ctx.stroke();
  }
  const top = box(1, 0.05, 1, mat('#ffffff', { roughness: 0.55, map: tex }));
  top.position.y = -0.025;
  const legs = [0, 1, 2, 3].map(() => {
    const l = box(0.045, 0.7, 0.045, mat('#8a6a50'));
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
