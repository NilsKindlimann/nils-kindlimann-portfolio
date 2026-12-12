// Mauszeiger «im» Monitor: Solange die Maus über dem Bildschirm ist, wird der echte Zeiger
// ausgeblendet und ein gezeichneter macOS-artiger Zeiger direkt auf der Bildschirmfläche gezeigt
// (perspektivisch, mit dem Monitor). Pfeil im Normalfall, Hand über anklickbaren Stellen.
import * as THREE from 'three';

function sprite(draw) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  draw(ctx);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Pfeil: schwarz mit weissem Rand und weichem Schatten, Spitze oben links (0, 0)
const ARROW = [[0, 0], [0, 17], [4, 13.2], [6.8, 19.6], [9.4, 18.5], [6.7, 12.2], [12, 12.2]];
const arrowTex = sprite((ctx) => {
  ctx.translate(14, 10);
  ctx.scale(4.6, 4.6);
  ctx.beginPath();
  ARROW.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.shadowColor = 'rgba(0,0,0,.45)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = '#fff';
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = '#fff';
  ctx.stroke();
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = '#111';
  ctx.fill();
});

// Zeigehand: Zeigefinger oben, Spitze oben in der Mitte des Fingers
const handTex = sprite((ctx) => {
  ctx.translate(30, 10);
  ctx.scale(4.4, 4.4);
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(4, 2);
    ctx.arcTo(4, 0, 6, 0, 2);
    ctx.arcTo(8, 0, 8, 2, 2);
    ctx.lineTo(8, 9);
    ctx.lineTo(10.5, 8.6);
    ctx.lineTo(13, 9.2);
    ctx.lineTo(15.5, 10.4);
    ctx.quadraticCurveTo(17, 11, 17, 13);
    ctx.lineTo(16.4, 18);
    ctx.quadraticCurveTo(15.6, 21.5, 12, 22);
    ctx.lineTo(7.5, 22);
    ctx.quadraticCurveTo(5, 21.6, 3.6, 19);
    ctx.lineTo(0.6, 13.6);
    ctx.quadraticCurveTo(0, 12, 1.4, 11.4);
    ctx.quadraticCurveTo(2.8, 11, 4, 12.6);
    ctx.closePath();
  };
  ctx.shadowColor = 'rgba(0,0,0,.45)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;
  shape();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = '#111';
  ctx.stroke();
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.lineWidth = 0.9;
  [[10.5, 8.8, 13], [13, 9.4, 13.5]].forEach(([x, y0, y1]) => {
    ctx.beginPath();
    ctx.moveTo(x, y0 + 0.4);
    ctx.lineTo(x, y1);
    ctx.stroke();
  });
});

const HOT = { arrow: [14 / 128, 10 / 128], hand: [(30 + 6 * 4.4) / 128, 10 / 128] }; // Hotspot im Sprite

export function createScreenCursor(screen, size = 0.03) {
  const { width, height } = screen.geometry.parameters;
  const mat = new THREE.MeshBasicMaterial({ map: arrowTex, transparent: true, depthWrite: false, toneMapped: false });
  const geo = new THREE.PlaneGeometry(size, size);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'screen-cursor';
  mesh.renderOrder = 10;
  mesh.visible = false;
  mesh.raycast = () => {}; // nicht selbst getroffen werden
  screen.add(mesh);
  let kind = 'arrow';

  function show(uv, k = 'arrow') {
    if (k !== kind) {
      kind = k;
      mat.map = k === 'hand' ? handTex : arrowTex;
    }
    const [hx, hy] = HOT[kind];
    // Plane-Mitte so legen, dass der Hotspot genau auf dem Trefferpunkt liegt
    mesh.position.set((uv.x - 0.5) * width + (0.5 - hx) * size, (uv.y - 0.5) * height - (0.5 - hy) * size, 0.0015);
    mesh.visible = true;
  }
  function hide() { mesh.visible = false; }
  return { show, hide, get visible() { return mesh.visible; } };
}
