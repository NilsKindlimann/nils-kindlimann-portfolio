// Mauszeiger «im» Monitor: Solange die Maus über dem Bildschirm ist, wird der echte Zeiger
// ausgeblendet und ein gezeichneter macOS-artiger Zeiger direkt auf der Bildschirmfläche gezeigt
// (perspektivisch, mit dem Monitor). Pfeil im Normalfall, Hand über anklickbaren Stellen.
// Die Form kommt aus cursor-art.js, gleich wie der Zeiger auf dem MacBook.
import * as THREE from 'three';

import { paintCursor } from './cursor-art.js';

// gleiche Zeichnung wie auf dem MacBook, hier gross als Textur
const HOT = {};
function sprite(kind) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  HOT[kind] = paintCursor(c.getContext('2d'), kind, 256, 0.86);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
const arrowTex = sprite('mac');
const handTex = sprite('machand');

export function createScreenCursor(screen, size = 0.034) {
  const { width, height } = screen.geometry.parameters;
  const mat = new THREE.MeshBasicMaterial({ map: arrowTex, transparent: true, depthWrite: false, toneMapped: false });
  const geo = new THREE.PlaneGeometry(size, size);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'screen-cursor';
  mesh.renderOrder = 10;
  mesh.visible = false;
  mesh.raycast = () => {}; // nicht selbst getroffen werden
  screen.add(mesh);
  let kind = 'mac';

  function show(uv, over = 'arrow') {
    const k = over === 'hand' ? 'machand' : 'mac';
    if (k !== kind) {
      kind = k;
      mat.map = k === 'machand' ? handTex : arrowTex;
    }
    const [hx, hy] = HOT[kind];
    // Plane-Mitte so legen, dass der Hotspot genau auf dem Trefferpunkt liegt
    mesh.position.set((uv.x - 0.5) * width + (0.5 - hx) * size, (uv.y - 0.5) * height - (0.5 - hy) * size, 0.0015);
    mesh.visible = true;
  }
  function hide() { mesh.visible = false; }
  return { show, hide, get visible() { return mesh.visible; } };
}
