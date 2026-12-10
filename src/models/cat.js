// Schlafende Katze. Atmet, zuckt mit Ohren und Schwanz; beim Streicheln (Klick) wacht sie kurz auf und schnurrt.
import * as THREE from 'three';
import { std, rbox, canvasTex, damp } from './util.js';

function purr() {
  try {
    const A = new (window.AudioContext || window.webkitAudioContext)();
    const o = A.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = 26;
    const f = A.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 170;
    const gain = A.createGain();
    const t = A.currentTime;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.22, t + 0.3);
    gain.gain.linearRampToValueAtTime(0, t + 2.4);
    o.connect(f).connect(gain).connect(A.destination);
    o.start();
    o.stop(t + 2.5);
    o.onended = () => A.close();
  } catch { /* kein Audio verfügbar */ }
}

export function createCat() {
  const root = new THREE.Group();
  // Strickdecke
  const knit = canvasTex(256, 256);
  knit.ctx.fillStyle = '#808080';
  knit.ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 8) for (let x = (y / 8) % 2 ? 4 : 0; x < 256; x += 8) {
    knit.ctx.fillStyle = '#d8d8d8';
    knit.ctx.beginPath();
    knit.ctx.ellipse(x + 4, y + 4, 3.2, 2.2, 0.5, 0, 7);
    knit.ctx.fill();
  }
  knit.tex.wrapS = knit.tex.wrapT = THREE.RepeatWrapping;
  knit.tex.repeat.set(3, 3);
  const blanket = rbox(0.44, 0.04, 0.31, 0.02, std('#efe4d2', { roughness: 1, bumpMap: knit.tex, bumpScale: 2 }));
  blanket.position.set(0.02, 0.02, 0.02);
  blanket.rotation.y = 0.06;
  root.add(blanket);
  const g = new THREE.Group();
  g.position.y = 0.034;
  root.add(g);
  const { ctx, tex } = canvasTex(256, 128);
  ctx.fillStyle = '#d9884a';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#c4722f';
  ctx.lineWidth = 4;
  for (let x = 8; x < 256; x += 30) {
    ctx.beginPath();
    ctx.moveTo(x, 14);
    ctx.quadraticCurveTo(x + 8, 34, x - 2, 52);
    ctx.stroke();
  }
  const fur = std('#ffffff', { map: tex, roughness: 0.95 });
  const plain = std('#d9884a', { roughness: 0.95 });
  const cream = std('#f1dcc0', { roughness: 0.95 });
  const dark = std('#2e221c', { roughness: 0.6 });
  const sphere = new THREE.SphereGeometry(1, 28, 18);

  const body = new THREE.Mesh(sphere, fur);
  body.scale.set(0.155, 0.092, 0.118);
  body.position.y = 0.078;
  g.add(body);

  // Schwanz legt sich vorne um den Körper
  const tailPivot = new THREE.Group();
  tailPivot.position.set(-0.13, 0, -0.02);
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.01, 0.04, 0), new THREE.Vector3(-0.04, 0.024, 0.09), new THREE.Vector3(0.05, 0.02, 0.15),
    new THREE.Vector3(0.17, 0.02, 0.15), new THREE.Vector3(0.22, 0.022, 0.125),
  ]);
  const tail = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.017, 10), plain);
  const tip = new THREE.Mesh(sphere, cream);
  tip.scale.setScalar(0.018);
  tip.position.set(0.22, 0.022, 0.125);
  tailPivot.add(tail, tip);
  g.add(tailPivot);

  for (const [x, z] of [[0.07, 0.105], [0.125, 0.09]]) {
    const paw = new THREE.Mesh(sphere, cream);
    paw.scale.set(0.024, 0.016, 0.028);
    paw.position.set(x, 0.016, z);
    g.add(paw);
  }

  const head = new THREE.Group();
  head.position.set(0.115, 0.072, 0.06);
  const skull = new THREE.Mesh(sphere, plain);
  skull.scale.set(0.056, 0.05, 0.052);
  const muzzle = new THREE.Mesh(sphere, cream);
  muzzle.scale.set(0.026, 0.018, 0.02);
  muzzle.position.set(0, -0.014, 0.04);
  const nose = new THREE.Mesh(sphere, std('#d9777a'));
  nose.scale.setScalar(0.006);
  nose.position.set(0, -0.006, 0.058);
  head.add(skull, muzzle, nose);
  for (const sx of [-1, 1]) {
    const cheek = new THREE.Mesh(sphere, cream);
    cheek.scale.set(0.02, 0.016, 0.018);
    cheek.position.set(sx * 0.03, -0.014, 0.03);
    head.add(cheek);
  }
  const chest = new THREE.Mesh(sphere, cream);
  chest.scale.set(0.05, 0.04, 0.03);
  chest.position.set(0.08, 0.04, 0.085);
  g.add(chest);
  const ears = [-1, 1].map((sx) => {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.036, 4), plain);
    ear.position.set(sx * 0.032, 0.046, 0.002);
    ear.rotation.z = -sx * 0.25;
    head.add(ear);
    return ear;
  });
  const closed = [];
  const openEyes = [];
  for (const sx of [-1, 1]) {
    const lid = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.0022, 6, 12, Math.PI), dark);
    lid.position.set(sx * 0.023, 0.006, 0.047);
    lid.rotation.z = Math.PI; // Bogen nach unten = schlafend
    const eye = new THREE.Mesh(sphere, std('#8fbf4a', { roughness: 0.2 }));
    eye.scale.set(0.009, 0.01, 0.005);
    eye.position.set(sx * 0.023, 0.008, 0.047);
    const pupil = new THREE.Mesh(sphere, dark);
    pupil.scale.set(0.003, 0.008, 0.003);
    pupil.position.set(sx * 0.023, 0.008, 0.051);
    pupil.visible = eye.visible = false;
    head.add(lid, eye, pupil);
    closed.push(lid);
    openEyes.push(eye, pupil);
  }
  g.add(head);

  // Zzz
  const zs = [0, 1, 2].map((i) => {
    const { ctx: c, tex: t } = canvasTex(64, 64);
    c.fillStyle = '#f4efe6';
    c.font = 'italic 700 48px Georgia, serif';
    c.textAlign = 'center';
    c.fillText('z', 32, 48);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
    g.add(s);
    return { s, ph: i / 3 };
  });

  let awake = 0;
  let lift = 0;
  root.userData.pet = () => {
    awake = 4.5;
    purr();
  };
  root.userData.tick = (dt, t) => {
    awake = Math.max(0, awake - dt);
    const up = awake > 0;
    lift = damp(lift, up ? 1 : 0, 5, dt);
    const breath = Math.sin(t * (up ? 3 : 1.5));
    body.scale.y = 0.085 * (1 + 0.045 * breath);
    head.position.y = 0.072 + lift * 0.03 + breath * 0.002;
    head.rotation.set(0.38 * (1 - lift), 0.25 * lift, 0.28 * (1 - lift));
    for (const m of closed) m.visible = !up;
    for (const m of openEyes) m.visible = up;
    const twitch = Math.sin(t * 0.7) > 0.985 ? Math.sin(t * 40) * 0.25 : 0;
    ears[0].rotation.x = twitch;
    ears[1].rotation.x = up ? Math.sin(t * 9) * 0.08 : 0;
    tailPivot.rotation.y = Math.sin(t * (up ? 5 : 0.8)) * (up ? 0.1 : 0.03);
    for (const z of zs) {
      const k = (t * 0.25 + z.ph) % 1;
      z.s.visible = !up;
      z.s.position.set(0.15 + k * 0.05 + Math.sin(k * 7) * 0.01, 0.16 + k * 0.14, 0.05);
      z.s.scale.setScalar(0.025 + k * 0.035);
      z.s.material.opacity = Math.sin(k * Math.PI) * 0.9;
    }
  };
  return root;
}
