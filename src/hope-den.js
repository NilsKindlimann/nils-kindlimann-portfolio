// Hopes Versteck: im Dunkeln sieht man nur ihren Umriss und zwei Augen. Sie blinzeln und folgen der Maus.
import * as THREE from 'three';

const W = 0.21; // Breite des Umrisses (m)

function headTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 224;
  const x = c.getContext('2d');
  // Ohren, Kopf, Schultern: fast schwarz, die Ränder laufen weich in die Dunkelheit
  x.filter = 'blur(1.6px)';
  x.fillStyle = '#0a090c';
  const tri = (a, b, d) => { x.beginPath(); x.moveTo(...a); x.quadraticCurveTo((a[0] + b[0]) / 2 - (d[0] > a[0] ? 3 : -3), (a[1] + b[1]) / 2, ...b); x.lineTo(...d); x.fill(); };
  tri([34, 50], [36, 12], [62, 34]);
  tri([94, 50], [92, 12], [66, 34]);
  x.beginPath(); x.ellipse(64, 54, 33, 27, 0, 0, Math.PI * 2); x.fill();
  x.beginPath(); x.ellipse(64, 150, 44, 78, 0, 0, Math.PI * 2); x.fill();
  // Fell: kurze Haare rund um Backen und Schultern, damit der Rand nicht wie ausgeschnitten wirkt
  x.filter = 'none';
  x.strokeStyle = 'rgba(10,9,12,.85)';
  x.lineWidth = 1;
  const fuzz = (cx, cy, rx, ry, from, to, n, len) => {
    for (let i = 0; i < n; i++) {
      const a = from + ((to - from) * i) / n;
      const k = len * (0.5 + 0.5 * Math.abs(Math.sin(i * 12.9)));
      x.beginPath();
      x.moveTo(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry);
      x.lineTo(cx + Math.cos(a) * (rx + k), cy + Math.sin(a) * (ry + k) + k * 0.5);
      x.stroke();
    }
  };
  fuzz(64, 54, 32, 26, -0.3, Math.PI + 0.3, 90, 6);
  fuzz(64, 150, 43, 77, Math.PI * 1.02, Math.PI * 1.98, 130, 6);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function eyeTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const almond = () => { x.beginPath(); x.moveTo(5, 36); x.quadraticCurveTo(26, 6, 59, 28); x.quadraticCurveTo(38, 58, 5, 36); x.closePath(); };
  almond();
  const g = x.createRadialGradient(32, 32, 3, 32, 32, 28);
  g.addColorStop(0, '#e9ffb0');
  g.addColorStop(0.55, '#b7ef5c');
  g.addColorStop(1, '#4f8f3a');
  x.fillStyle = g;
  x.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createDen({ scene, camera, reduced }) {
  const g = new THREE.Group();
  g.name = 'hope-den';
  g.visible = false;
  const flat = (map, o = {}) => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, fog: false, ...o });
  const plane = new THREE.PlaneGeometry(1, 1);
  const add = (m, parent = g) => { m.raycast = () => {}; m.userData.fx = true; m.castShadow = m.receiveShadow = false; parent.add(m); return m; };
  const head = add(new THREE.Mesh(plane, flat(headTexture(), { toneMapped: true })));
  head.scale.set(W, W * 1.75, 1);
  head.position.y = -W * 0.375; // Kopf bleibt oben, der Körper verschwindet nach unten
  head.renderOrder = 3;
  let light = 0;
  const eyeMat = flat(eyeTexture());
  const slitMat = new THREE.MeshBasicMaterial({ color: '#0b0d08', transparent: true, depthWrite: false, fog: false });
  const slitGeo = new THREE.CircleGeometry(0.5, 20);
  const eyes = [-1, 1].map((side) => {
    const e = new THREE.Group();
    e.position.set(side * W * 0.125, W * 0.085, 0.004);
    const iris = add(new THREE.Mesh(plane, eyeMat), e);
    iris.scale.set(-side * W * 0.19, W * 0.18, 1); // aussen höher als innen
    iris.renderOrder = 4;
    const slit = add(new THREE.Mesh(slitGeo, slitMat), e);
    slit.scale.set(W * 0.03, W * 0.14, 1);
    slit.position.z = 0.002;
    slit.renderOrder = 5;
    g.add(e);
    return { e, slit };
  });
  eyeMat.side = THREE.DoubleSide; // gespiegelt für das andere Auge
  const inner = new THREE.Group(); // taucht ab, wenn sie nicht guckt
  while (g.children.length) inner.add(g.children[0]);
  g.add(inner);
  scene.add(g);

  let shown = false;
  let open = 0; // Lidöffnung 0…1
  let wide = 0; // Aufmerksamkeit: Pupillen gross, Augen weit
  let wideFor = 0;
  let duck = 1;
  let seen = 1;
  let t = 0;
  let nextBlink = 2.5;
  const look = new THREE.Vector2();
  const n = new THREE.Vector3();
  return {
    group: g,
    place(p) { g.position.copy(p); g.updateMatrixWorld(true); },
    show(on, instant = false) { shown = on; if (instant) open = on ? 1 : 0; },
    /** etwas raschelt: Augen weit auf */
    perk(sec = 1.6) { wideFor = sec; nextBlink = t + sec; },
    get alert() { return wide; },
    /** wie weit sie sich gerade hervortraut (0 = abgetaucht, 1 = ganz oben) */
    get up() { return 1 - duck; },
    /** lit: Lampenlicht fällt auf sie. Dann verschwinden Umriss und Leuchten, hope-trail.js zeigt die echte Katze */
    tick(dt, { pointer, dark, eye, lit = false }) {
      t += dt;
      wideFor = Math.max(0, wideFor - dt);
      wide += ((wideFor > 0 ? 1 : 0) - wide) * (1 - Math.exp(-dt * 9));
      // Lampe an: sie traut sich nur ab und zu zu gucken; im Dunkeln fast immer
      const peeking = shown && (dark || wideFor > 0 || t % 11 > 4);
      let goal = peeking ? 1 : 0;
      if (t > nextBlink && !reduced()) {
        if (t < nextBlink + 0.13) goal = 0;
        else nextBlink = t + (Math.random() < 0.25 ? 0.25 : 2.4 + Math.random() * 3.5); // manchmal doppelt
      }
      open += (goal - open) * (1 - Math.exp(-dt * (goal ? 13 : 26)));
      duck += ((peeking ? 0 : 1) - duck) * (1 - Math.exp(-dt * 5));
      light += ((lit ? 1 : 0) - light) * (1 - Math.exp(-dt * 5));
      inner.position.y = -duck * W * 0.9;
      g.visible = (shown || open > 0.02) && duck < 0.97;
      if (!g.visible) return;
      g.lookAt(eye); // zur Kamera hin (auch für das Foto aus der Übersicht)
      seen += ((peeking ? 0.95 : 0) - seen) * (1 - Math.exp(-dt * 6));
      head.material.opacity = seen * (1 - light);
      eyeMat.opacity = slitMat.opacity = 1 - light;
      n.copy(g.position).project(camera);
      const gx = pointer ? THREE.MathUtils.clamp((pointer.x - n.x) * 1.4, -1, 1) : 0;
      const gy = pointer ? THREE.MathUtils.clamp((pointer.y - n.y) * 1.4, -1, 1) : 0;
      look.x += (gx - look.x) * (1 - Math.exp(-dt * 7));
      look.y += (gy - look.y) * (1 - Math.exp(-dt * 7));
      for (const { e, slit } of eyes) {
        e.scale.set(1 + wide * 0.12, Math.max(0.001, open * (0.82 + wide * 0.35)), 1);
        slit.scale.set(W * (0.028 + wide * 0.022), W * (0.14 - wide * 0.045), 1); // weit: Pupille rund und grösser
        slit.position.set(look.x * W * 0.028, look.y * W * 0.012, 0.002);
      }
    },
  };
}
