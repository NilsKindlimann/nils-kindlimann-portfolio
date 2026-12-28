// Handy. Der Screen ist eine Canvas-Textur mit dem Sperrbildschirm; in der Nahansicht übernimmt das HTML-iOS
// (src/fake-ios.js). Beim Fokus hebt sich das Handy vom Tisch und dreht sich zur Kamera.
import * as THREE from 'three';
import { std, slab, canvasTex, screenMat, damp, zurichTime, rr } from './util.js';
import { WALLS, paintWall } from '../ios-walls.js';
import { tr, locale } from '../i18n.js';

const W = 360;
const H = 780;
const RADIUS = 62 / 390; // Eckenradius im Verhältnis zur Breite (iPhone-Display)

// Umriss mit echten Kreisbögen (rund auch in der Nahansicht)
function outline(w, h, r) {
  const x = w / 2 - r, y = h / 2 - r, q = Math.PI / 2;
  const s = new THREE.Shape();
  s.absarc(x, y, r, 0, q, false);
  s.absarc(-x, y, r, q, 2 * q, false);
  s.absarc(-x, -y, r, 2 * q, 3 * q, false);
  s.absarc(x, -y, r, 3 * q, 4 * q, false);
  s.closePath();
  return s;
}
// Bildfläche, UV 0–1 über die ganze Fläche
function roundedPlane(w, h, r) {
  const g = new THREE.ShapeGeometry(outline(w, h, r), 20);
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) / h + 0.5);
  return g;
}
export function createPhone() {
  const g = new THREE.Group();
  const yaw = new THREE.Group();
  const tilt = new THREE.Group();
  g.add(yaw);
  yaw.add(tilt);
  const body = slab(0.075, 0.155, 0.008, 0.012, std('#1b1b1f', { roughness: 0.35, metalness: 0.6 }));
  const { ctx, tex } = canvasTex(W, H);
  // Bildfläche mit runden Ecken wie das Glas (sonst ragen die eckigen Ecken über den Rahmen)
  const screen = new THREE.Mesh(roundedPlane(0.0695, 0.1506, 0.0695 * RADIUS), screenMat(tex));
  screen.rotation.x = -Math.PI / 2;
  screen.position.y = 0.0083;
  screen.name = 'screen';
  tilt.add(body, screen);

  // Die Canvas zeigt nur den Sperrbildschirm (Übersicht und Kameraflug). In der Nahansicht liegt das
  // HTML-iOS darüber (src/fake-ios.js) und nimmt alle Eingaben.
  // Gezeichnet in denselben Punkten (390 × 844) wie das HTML, damit der Übergang nicht springt.
  let wall = WALLS[0];
  let lampOn = true;
  const dateFmt = new Intl.DateTimeFormat(locale, { timeZone: 'Europe/Zurich', weekday: 'long', day: 'numeric', month: 'long' });
  const UI = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", system-ui, sans-serif';
  const text = (t, x, y, font, align = 'center') => {
    ctx.font = `${font} ${UI}`;
    ctx.textAlign = align;
    ctx.fillText(t, x, y);
  };
  const box = (x, y, w, h, r, fill) => { ctx.fillStyle = fill; rr(ctx, x, y, w, h, r); ctx.fill(); };
  function draw() {
    ctx.save();
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    ctx.scale(W / 390, H / 844);
    rr(ctx, 0, 0, 390, 844, 62);
    ctx.clip();
    paintWall(ctx, wall, 390, 844);
    box(133, 11, 124, 36, 18, '#000');
    // Empfang, Batterie
    for (let i = 0; i < 4; i++) box(286 + i * 5, 32 - (4 + i * 2.6), 3, 4 + i * 2.6, 1, '#fff');
    box(333, 21, 22, 11, 3.5, 'rgba(255,255,255,0.4)');
    box(335, 23, 16, 7, 2, '#fff');
    ctx.fillStyle = '#fff';
    ctx.textBaseline = 'middle';
    text(dateFmt.format(new Date()), 195, 106, '600 21px');
    ctx.font = `700 104px "SF Pro Rounded", ${UI}`;
    ctx.letterSpacing = '-2px';
    ctx.fillText(zurichTime(), 194, 169);
    ctx.letterSpacing = '0px';
    box(12, 420, 366, 66, 22, 'rgba(255,255,255,0.24)');
    box(26, 434, 38, 38, 9, '#34c759');
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.ellipse(45, 452, 11, 9, 0, 0, 7);
    ctx.fill();
    text(notice?.title ?? 'Nils Kindlimann', 76, 444, '700 15px', 'left');
    text(notice?.text ?? tr('phone.hey'), 76, 463, '15px', 'left');
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    text(tr('phone.now'), 364, 444, '13px', 'right');
    for (const x of [72, 318]) { ctx.fillStyle = x === 72 && lampOn ? '#fff' : 'rgba(0,0,0,0.26)'; ctx.beginPath(); ctx.arc(x, 764, 26, 0, 7); ctx.fill(); }
    box(125, 831, 140, 5, 2.5, 'rgba(255,255,255,0.9)');
    ctx.restore();
    tex.needsUpdate = true;
  }

  // Glatter schwarzer Rahmen über den grob gerasterten Ecken des Blender-Modells (blender-scene.js ruft ihn auf)
  g.userData.addBezel = (w, h) => {
    const sw = 0.0695 * screen.scale.x;
    const sh = 0.1506 * screen.scale.y;
    const ring = outline(w, h, sw * RADIUS + (w - sw) / 2);
    ring.holes.push(outline(sw * 0.998, sh * 0.998, sw * RADIUS));
    const m = new THREE.Mesh(new THREE.ShapeGeometry(ring, 24), std('#050506', { roughness: 0.4 }));
    m.rotation.x = -Math.PI / 2;
    m.position.y = screen.position.y + 0.00005;
    tilt.add(m);
  };

  // Fläche für das HTML-iOS (src/fake-ios.js) in Koordinaten der Bildschirm-Plane
  g.userData.pageRect = { half: 0.0695 / 2, top: 0.1506 / 2, bottom: -0.1506 / 2 };
  g.userData.tap = () => {}; // Eingaben nimmt das HTML-iOS
  g.userData.setWeather = () => {};
  // Bildschirm leuchtet hell, solange über dem Tisch eine Mitteilung steht (notice.js)
  g.userData.setLit = (on) => { screen.userData.base = screen.material.emissiveIntensity = on ? 1.9 : 1; };
  // Mitteilung auf dem Sperrbildschirm (Geschichte), null = wieder die normale Begrüssung
  let notice = null;
  g.userData.setNotice = (n) => {
    notice = n ? { title: n.title, text: n.text } : null;
    draw();
  };
  g.userData.setLamp = (on) => { if (on !== lampOn) { lampOn = on; draw(); } };
  g.userData.setWall = (w) => { wall = w; draw(); };
  // Vibrieren: das Handy zittert kurz auf dem Tisch (eigener Kanal, die Fokus-Animation nutzt ihn nicht)
  let buzz = 0;
  g.userData.buzz = () => { buzz = 0.9; };

  let k = 0;
  let wasFocused = false;
  let lastTime = '';
  g.userData.tick = (dt, t, s) => {
    if (s.focused !== wasFocused) wasFocused = s.focused;
    const now = zurichTime();
    if (now !== lastTime) {
      lastTime = now;
      draw();
    }
    k = damp(k, s.focused ? 1 : 0, 5, dt);
    const r = g.parent?.rotation.y ?? 0;
    yaw.position.y = k * 0.2 + (s.hovered && !s.focused ? 0.012 : 0);
    yaw.rotation.y = -r * k;
    tilt.rotation.x = k * (Math.PI / 2 - 0.2);
    buzz = Math.max(0, buzz - dt);
    const env = buzz > 0 && Math.sin(buzz * 10.5) > -0.3 ? Math.min(1, buzz * 3) : 0; // zwei kurze Stösse
    tilt.rotation.y = Math.sin(t * 95) * 0.035 * env;
    tilt.position.x = Math.sin(t * 77) * 0.0012 * env;
  };
  // Nahansicht: auf das angehobene Handy zielen
  g.userData.focusBox = () => {
    const p = g.parent;
    const s = p.scale.x;
    return { center: new THREE.Vector3(p.position.x, p.position.y + 0.2 * s, p.position.z), size: new THREE.Vector3(0.075 * s, 0.155 * s, 0.01), fill: 0.8, hFill: 0.76 };
  };
  draw();
  return g;
}
