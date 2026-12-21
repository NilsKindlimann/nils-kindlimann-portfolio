// Handy. Der Screen ist eine Canvas-Textur mit dem Sperrbildschirm; in der Nahansicht übernimmt das HTML-iOS
// (src/fake-ios.js). Beim Fokus hebt sich das Handy vom Tisch und dreht sich zur Kamera.
import * as THREE from 'three';
import { std, slab, canvasTex, screenMat, damp, zurichTime, rr } from './util.js';

const W = 360;
const H = 780;
const RADIUS = 0.16; // Eckenradius im Verhältnis zur Breite (iPhone-Display)

// Rechteck mit runden Ecken, UV 0–1 über die ganze Fläche
function roundedPlane(w, h, r) {
  const x = -w / 2, y = -h / 2;
  const s = new THREE.Shape();
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.ShapeGeometry(s, 8);
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) - x) / w, (pos.getY(i) - y) / h);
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
  const wallpaper = () => {
    const gr = ctx.createLinearGradient(0, 0, W, H);
    gr.addColorStop(0, '#f0a45c');
    gr.addColorStop(0.55, '#d4556a');
    gr.addColorStop(1, '#4a2f7a');
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, W, H);
  };
  function draw() {
    ctx.save();
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    rr(ctx, 0, 0, W, H, W * RADIUS);
    ctx.clip();
    wallpaper();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.font = '700 104px system-ui, sans-serif';
    ctx.fillText(zurichTime(), W / 2, 230);
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText(new Intl.DateTimeFormat('de-CH', { timeZone: 'Europe/Zurich', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date()), W / 2, 120);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    rr(ctx, 12, 420, W - 24, 78, 22);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'left';
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillText(notice?.title ?? 'Nils Kindlimann', 70, 452);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(notice?.text ?? 'Hey 👋 Schön, dass du da bist.', 70, 476);
    if (notice) {
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.textAlign = 'right';
      ctx.font = '13px system-ui, sans-serif';
      ctx.fillText('jetzt', W - 28, 452);
    }
    ctx.fillStyle = '#34c759';
    rr(ctx, 24, 440, 36, 36, 9);
    ctx.fill();
    ctx.restore();
    tex.needsUpdate = true;
  }

  // Fläche für das HTML-iOS (src/fake-ios.js) in Koordinaten der Bildschirm-Plane
  g.userData.pageRect = { half: 0.0695 / 2, top: 0.1506 / 2, bottom: -0.1506 / 2 };
  g.userData.tap = () => {}; // Eingaben nimmt das HTML-iOS
  g.userData.setWeather = () => {};
  // Mitteilung auf dem Sperrbildschirm (Quest), null = wieder die normale Begrüssung
  let notice = null;
  g.userData.setNotice = (n) => {
    notice = n ? { title: n.title, text: n.text } : null;
    draw();
  };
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
