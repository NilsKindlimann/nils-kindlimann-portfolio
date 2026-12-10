// Einstieg: Renderer, Szene, Interaktion (Hover/Klick/Tastatur), Panels.
import * as THREE from 'three';
import { buildScene } from './scene.js';
import { createRig, overview, closeup, isMobileLayout } from './camera.js';
import { SECTIONS } from './content.js';

const $ = (s) => document.querySelector(s);
const canvas = $('#scene');
const panel = $('#panel');
const panelBody = $('#panel-body');
const label = $('#label');
const nav = $('#objnav');
const hint = $('#hint');

// ---------- Fallback ohne WebGL ----------
function hasWebGL() {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
}
if (!hasWebGL()) {
  const fb = $('#fallback');
  fb.hidden = false;
  fb.innerHTML = '<h1>Nils Kindlimann – Media Engineer</h1><p>Dein Browser unterstützt kein WebGL. Hier die Inhalte als Liste:</p>' +
    Object.values(SECTIONS).filter((s) => s.title).map((s) => `<section><h2>${s.title}</h2>${s.html}</section>`).join('');
  document.body.classList.add('no-webgl');
  $('#loader').remove();
  throw new Error('WebGL nicht verfügbar – Fallback aktiv');
}

// ---------- Renderer & Szene ----------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#1b1714');
scene.fog = new THREE.Fog('#1b1714', 4, 9);

const camera = new THREE.PerspectiveCamera(42, 1, 0.01, 50);
const rig = createRig(camera);

const hemi = new THREE.HemisphereLight('#fff1dc', '#2a2421', 0.9);
const sun = new THREE.DirectionalLight('#ffe2c0', 1.6);
sun.position.set(-1.5, 3, 2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -1.6, right: 1.6, top: 1.2, bottom: -1.2 });
scene.add(hemi, sun);

const { interactive, lampLight } = buildScene(scene);

// ---------- Navigation (Buttons = Tastatur/Screenreader/Mobile) ----------
for (const obj of interactive) {
  const id = obj.userData.id;
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = SECTIONS[id].label;
  b.dataset.id = id;
  b.addEventListener('click', () => activate(obj));
  b.addEventListener('mouseenter', () => setHover(obj));
  b.addEventListener('mouseleave', () => setHover(null));
  nav.append(b);
}

// ---------- Hover ----------
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2(2, 2);
let hovered = null;
let focused = null;

function setHover(obj) {
  if (hovered === obj) return;
  hovered?.traverse((m) => { if (m.isMesh) m.material.emissiveIntensity = m.userData.base; });
  hovered = obj;
  obj?.traverse((m) => { if (m.isMesh) m.material.emissiveIntensity = m.userData.base + 0.35; });
  canvas.style.cursor = obj ? 'pointer' : 'default';
  nav.querySelectorAll('button').forEach((b) => b.classList.toggle('hot', obj?.userData.id === b.dataset.id));
  label.textContent = obj ? SECTIONS[obj.userData.id].label : '';
  label.classList.toggle('show', !!obj && !focused);
}

// Materialien klonen, damit Hover nur ein Objekt betrifft
// Dunkle Objekte bekommen eine warme Emissive-Farbe, damit Hover überall sichtbar ist.
for (const obj of interactive) obj.traverse((m) => {
  if (!m.isMesh) return;
  m.material = m.material.clone();
  if (m.material.emissive.getHex() === 0) m.material.emissive.set('#6b4a22');
  m.userData.base = m.material.emissiveIntensity === 1 && m.material.emissive.getHex() === 0x6b4a22 ? 0 : m.material.emissiveIntensity;
  m.material.emissiveIntensity = m.userData.base;
});

function pick(clientX, clientY) {
  pointer.set((clientX / innerWidth) * 2 - 1, -(clientY / innerHeight) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.intersectObjects(interactive, true)[0];
  if (!hit) return null;
  let o = hit.object;
  while (o && !o.userData.id) o = o.parent;
  return o;
}

canvas.addEventListener('pointermove', (e) => {
  rig.setParallax((e.clientX / innerWidth) * 2 - 1, -((e.clientY / innerHeight) * 2 - 1));
  if (e.pointerType !== 'mouse' || focused) return;
  setHover(pick(e.clientX, e.clientY));
  label.style.transform = `translate(${e.clientX + 14}px, ${e.clientY + 14}px)`;
});
canvas.addEventListener('pointerleave', () => setHover(null));
canvas.addEventListener('click', (e) => {
  const obj = pick(e.clientX, e.clientY);
  if (obj) activate(obj);
  else if (focused) back();
});

// ---------- Fokus / Panel ----------
async function activate(obj) {
  const id = obj.userData.id;
  if (id === 'lamp') return toggleLamp();
  if (focused === obj || rig.busy) return;
  focused = obj;
  setHover(null);
  label.classList.remove('show');
  document.body.classList.add('is-focused');
  hint.textContent = SECTIONS[id].label;
  nav.querySelectorAll('button').forEach((b) => b.setAttribute('aria-current', b.dataset.id === id ? 'true' : 'false'));
  const s = SECTIONS[id];
  panelBody.innerHTML = `<h2 id="panel-title">${s.title}</h2>${s.html}`;
  if (id === 'card') flipCard(obj);
  await rig.fly(closeup(obj));
  if (focused !== obj) return;
  panel.classList.add('open');
  panel.setAttribute('aria-hidden', 'false');
  panel.focus({ preventScroll: true });
}

async function back() {
  if (!focused) return;
  focused = null;
  panel.classList.remove('open');
  panel.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('is-focused');
  hint.textContent = 'Klick auf einen Gegenstand auf dem Tisch';
  nav.querySelectorAll('button').forEach((b) => b.setAttribute('aria-current', 'false'));
  await rig.fly(overview(), 0.9);
}

$('#panel-back').addEventListener('click', back);
$('#home-btn').addEventListener('click', back);
addEventListener('keydown', (e) => { if (e.key === 'Escape') back(); });

// ---------- Lampe & Visitenkarte ----------
let lampOn = true;
function toggleLamp() {
  lampOn = !lampOn;
  lampLight.intensity = lampOn ? 1.2 : 0;
  const cap = interactive.find((o) => o.userData.id === 'lamp').getObjectByName('cap');
  cap.material.emissiveIntensity = lampOn ? 0.8 : 0.05;
  cap.userData.base = cap.material.emissiveIntensity;
  hemi.intensity = lampOn ? 0.9 : 0.35;
  sun.intensity = lampOn ? 1.6 : 0.5;
  scene.background.set(lampOn ? '#1b1714' : '#0d0b0a');
  scene.fog.color.copy(scene.background);
}

let flip = null;
function flipCard(obj) { flip = { card: obj.getObjectByName('card'), t: 0 }; }

// ---------- Resize & Loop ----------
let wasMobile = null;
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  const mobile = isMobileLayout();
  document.body.classList.toggle('layout-mobile', mobile);
  if (mobile !== wasMobile) {
    wasMobile = mobile;
    if (focused) rig.set(closeup(focused)); else rig.set(overview());
  }
}
addEventListener('resize', resize);
resize();

const timer = new THREE.Timer();
renderer.setAnimationLoop(() => {
  timer.update(); const dt = Math.min(timer.getDelta(), 0.05);
  rig.update(dt, !focused);
  if (flip) {
    flip.t = Math.min(1, flip.t + dt * 1.5);
    flip.card.rotation.z = Math.PI * 2 * flip.t;
    flip.card.position.y = 0.0015 + Math.sin(flip.t * Math.PI) * 0.08;
    if (flip.t >= 1) flip = null;
  }
  renderer.render(scene, camera);
});

// ---------- Loader ----------
const bar = $('#loader-progress');
requestAnimationFrame(() => {
  bar.style.width = '100%';
  setTimeout(() => $('#loader').classList.add('done'), 500);
});

// Test-Hook für Entwicklung
window.__portfolio = { scene, camera, interactive, activate, back };
