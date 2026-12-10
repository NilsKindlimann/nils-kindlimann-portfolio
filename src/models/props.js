// Deko-Gegenstände (nicht klickbar): Poster, Stiftebecher, Haftnotiz, grosses Buch, Box, Stuhl.
import * as THREE from 'three';
import { std, rbox, slab, lathe, canvasTex } from './util.js';

// Poster an der Wand. Ursprung = Mitte der Unterkante.
export function poster() {
  const g = new THREE.Group();
  const W = 0.5;
  const H = 0.68;
  const { ctx, tex } = canvasTex(500, 680);
  ctx.fillStyle = '#eee3d2';
  ctx.fillRect(0, 0, 500, 680);
  ctx.fillStyle = '#c9675a';
  ctx.beginPath();
  ctx.arc(330, 330, 190, Math.PI, 0);
  ctx.lineTo(520, 480);
  ctx.lineTo(140, 480);
  ctx.fill();
  ctx.fillStyle = '#3b3b40';
  [[60, 330, 100, 220], [160, 380, 70, 170], [230, 430, 70, 120]].forEach((r) => ctx.fillRect(...r));
  ctx.fillStyle = '#2a2623';
  ctx.font = '500 40px system-ui, sans-serif';
  ctx.fillText('nk studios', 50, 90);
  ctx.font = '26px system-ui, sans-serif';
  ctx.fillText('Zürich 2026', 50, 620);
  const frame = rbox(W + 0.03, H + 0.03, 0.02, 0.004, std('#c8a57e', { roughness: 0.6 }));
  frame.position.y = H / 2 + 0.015;
  const print = new THREE.Mesh(new THREE.PlaneGeometry(W, H), std('#ffffff', { map: tex, roughness: 0.85 }));
  print.position.set(0, H / 2 + 0.015, 0.0105);
  g.add(frame, print);
  return g;
}

export function pencup() {
  const g = new THREE.Group();
  const clay = std('#d7a598', { roughness: 0.8 });
  g.add(lathe([[0, 0], [0.058, 0], [0.058, 0.03], [0.05, 0.032], [0.05, 0.062], [0.043, 0.064], [0.043, 0.12], [0.037, 0.12], [0.037, 0.02], [0, 0.02]], std('#d7a598', { roughness: 0.8, side: THREE.DoubleSide })));
  const cols = ['#16161a', '#c9a45a', '#16161a', '#8a8d93'];
  cols.forEach((c, i) => {
    const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.16, 8), std(c, { metalness: 0.6, roughness: 0.3 }));
    const a = (i / cols.length) * Math.PI * 2 + 0.4;
    pen.position.set(Math.cos(a) * 0.016, 0.1, Math.sin(a) * 0.016);
    pen.rotation.set(Math.sin(a) * 0.22, 0, -Math.cos(a) * 0.22);
    g.add(pen);
  });
  clay.dispose();
  return g;
}

export function note() {
  const g = new THREE.Group();
  const { ctx, tex } = canvasTex(128, 128);
  ctx.fillStyle = '#f1d77e';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#4a4238';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(24, 96);
  for (let i = 0; i < 4; i++) { ctx.lineTo(24 + i * 20, 96 - (i + 1) * 16); ctx.lineTo(44 + i * 20, 96 - (i + 1) * 16); }
  ctx.lineTo(104, 96);
  ctx.closePath();
  ctx.stroke();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.076, 0.076), std('#ffffff', { map: tex, roughness: 0.9, side: THREE.DoubleSide }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.0012;
  g.add(m);
  return g;
}

export function bigbook() {
  const g = new THREE.Group();
  const cover = slab(0.25, 0.33, 0.05, 0.006, std('#eadfce', { roughness: 0.75 }));
  const pages = rbox(0.24, 0.04, 0.32, 0.002, std('#f6f0e3'));
  pages.position.set(0.006, 0.025, 0);
  const { ctx, tex } = canvasTex(250, 330);
  ctx.fillStyle = '#eadfce';
  ctx.fillRect(0, 0, 250, 330);
  ctx.fillStyle = '#c9675a';
  ctx.fillRect(110, 0, 110, 170);
  ctx.fillStyle = '#2a2623';
  ctx.font = '600 30px system-ui, sans-serif';
  ctx.fillText('Form & Raum', 26, 250);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.248, 0.328), std('#ffffff', { map: tex, roughness: 0.75 }));
  face.rotation.x = -Math.PI / 2;
  face.position.y = 0.0503;
  g.add(pages, cover, face);
  return g;
}

export function box() {
  const g = new THREE.Group();
  const red = std('#b5543c', { roughness: 0.55 });
  const body = rbox(0.14, 0.085, 0.11, 0.006, red);
  body.position.y = 0.0425;
  const lid = rbox(0.146, 0.022, 0.116, 0.005, red);
  lid.position.y = 0.094;
  g.add(body, lid);
  return g;
}

// Stuhl im Vordergrund. Ursprung = Boden, Lehne zeigt zur Kamera.
export function chair() {
  const g = new THREE.Group();
  const boucle = canvasTex(256, 256);
  boucle.ctx.fillStyle = '#777';
  boucle.ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) {
    boucle.ctx.fillStyle = i % 2 ? '#e2e2e2' : '#3c3c3c';
    boucle.ctx.beginPath();
    boucle.ctx.arc((i * 97) % 256, (i * 57 + (i * i) % 31) % 256, 2.4, 0, 7);
    boucle.ctx.fill();
  }
  boucle.tex.wrapS = boucle.tex.wrapT = THREE.RepeatWrapping;
  boucle.tex.repeat.set(3, 2);
  const fabric = std('#c98f85', { roughness: 1, bumpMap: boucle.tex, bumpScale: 3 });
  const chrome = std('#e4e4e8', { metalness: 1, roughness: 0.14 });
  const back = rbox(0.56, 0.34, 0.1, 0.05, fabric);
  back.position.set(0, 0.84, 0);
  const seat = rbox(0.54, 0.09, 0.48, 0.04, fabric);
  seat.position.set(0, 0.47, -0.26);
  g.add(back, seat);
  // Stahlrohr: Bogen hinter der Lehne und Freischwinger-Gestell
  for (const sx of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.3, 0.8, -0.04), new THREE.Vector3(sx * 0.3, 0.6, -0.03), new THREE.Vector3(sx * 0.3, 0.44, 0.02),
      new THREE.Vector3(sx * 0.3, 0.42, -0.5), new THREE.Vector3(sx * 0.3, 0.03, -0.52), new THREE.Vector3(sx * 0.3, 0.02, 0.0),
    ], false, 'catmullrom', 0.2);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.014, 10), chrome));
  }
  return g;
}
