// Handy. Der Screen ist eine Canvas-Textur mit dem Sperrbildschirm; in der Nahansicht übernimmt das HTML-iOS
// (src/fake-ios.js). Beim Fokus hebt sich das Handy vom Tisch und dreht sich zur Kamera.
import * as THREE from 'three';
import { std, slab, canvasTex, screenMat, damp, zurichTime, rr } from './util.js';

const W = 360;
const H = 780;


export function createPhone() {
  const g = new THREE.Group();
  const yaw = new THREE.Group();
  const tilt = new THREE.Group();
  g.add(yaw);
  yaw.add(tilt);
  const body = slab(0.075, 0.155, 0.008, 0.012, std('#1b1b1f', { roughness: 0.35, metalness: 0.6 }));
  const { ctx, tex } = canvasTex(W, H);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.0695, 0.1506), screenMat(tex));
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
    rr(ctx, 0, 0, W, H, 46);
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
    ctx.fillText('Nils Kindlimann', 70, 452);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('Hey 👋 Schön, dass du da bist.', 70, 476);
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
