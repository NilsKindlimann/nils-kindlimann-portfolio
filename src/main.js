// Einstieg: Renderer, Szene, Interaktion (Hover/Klick/Tastatur), Panels.
import * as THREE from 'three';
import { buildScene } from './scene.js';
import { createRig, overview, closeup, isMobileLayout } from './camera.js';
import { createLayouter, layoutName } from './layout.js';
import { SECTIONS } from './content.js';
import { fetchWeather, fallbackWeather, daylight } from './weather.js';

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

const { objects, interactive, desk, lampLight } = buildScene(scene);
const layouter = createLayouter(objects, desk);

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
  hovered?.traverse((m) => { if (m.userData.base !== undefined) m.material.emissiveIntensity = m.userData.base; });
  hovered = obj;
  obj?.traverse((m) => { if (m.userData.base !== undefined) m.material.emissiveIntensity = m.userData.base + 0.35; });
  canvas.style.cursor = obj ? 'pointer' : 'default';
  nav.querySelectorAll('button').forEach((b) => b.classList.toggle('hot', obj?.userData.id === b.dataset.id));
  label.textContent = obj ? SECTIONS[obj.userData.id].label : '';
  label.classList.toggle('show', !!obj && !focused);
}

// Materialien klonen, damit Hover nur ein Objekt betrifft
// Dunkle Objekte bekommen eine warme Emissive-Farbe, damit Hover überall sichtbar ist.
// Nur Materialien mit Emissive (Standard/Physical) werden hervorgehoben – andere (z. B. gebackene, unbeleuchtete
// glTF-Materialien oder die unsichtbare Trefferbox) werden übersprungen.
for (const obj of interactive) obj.traverse((m) => {
  if (!m.isMesh || m.userData.hitProxy || Array.isArray(m.material) || !m.material.emissive) return;
  const glowing = m.material.emissive.getHex() !== 0;
  m.material = m.material.clone();
  if (!glowing) m.material.emissive.set('#6b4a22');
  m.userData.base = glowing ? m.material.emissiveIntensity : 0;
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
  if (swiped) { swiped = false; return; }
  const obj = pick(e.clientX, e.clientY);
  if (obj) activate(obj);
  else if (focused) back();
});

// ---------- Mobile: Wisch-Tour ----------
// Reihenfolge der Tour. Die Lampe ist kein Inhalt, sie hat oben einen eigenen Button.
const TOUR = ['monitor', 'macbook', 'phone', 'sketchbook', 'card', 'window'];
const byId = (id) => interactive.find((o) => o.userData.id === id);

function step(dir) {
  const i = focused ? TOUR.indexOf(focused.userData.id) : -1;
  const next = i + dir;
  if (next < 0) return back();
  if (next >= TOUR.length) return;
  activate(byId(TOUR[next]));
}

// Horizontales Wischen (Canvas und Sheet) wechselt das Objekt
let swipe = null;
let swiped = false;
function onSwipeStart(e) { swipe = { x: e.clientX, y: e.clientY, t: performance.now() }; }
function onSwipeEnd(e) {
  if (!swipe) return;
  const dx = e.clientX - swipe.x;
  const dy = e.clientY - swipe.y;
  const fast = performance.now() - swipe.t < 600;
  swipe = null;
  if (!isMobileLayout() || !fast || Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
  swiped = true;
  step(dx < 0 ? 1 : -1);
}
canvas.addEventListener('pointerdown', onSwipeStart);
canvas.addEventListener('pointerup', onSwipeEnd);
panel.addEventListener('pointerdown', (e) => { if (panel.classList.contains('peek')) onSwipeStart(e); });
panel.addEventListener('pointerup', onSwipeEnd);

$('#tour-start-btn').addEventListener('click', () => activate(byId(TOUR[0])));

// Sheet: Vorschau (peek) ↔ ganzer Inhalt (full)
function setSheet(mode) {
  panel.classList.toggle('peek', mode === 'peek');
  panel.classList.toggle('full', mode === 'full');
  $('#sheet-handle').setAttribute('aria-label', mode === 'full' ? 'Inhalt verkleinern' : 'Inhalt vergrössern');
}
$('#sheet-handle').addEventListener('click', () => setSheet(panel.classList.contains('full') ? 'peek' : 'full'));
panelBody.addEventListener('click', (e) => {
  if (e.target.closest('.sheet-more')) setSheet('full');
  const t = e.target.closest('[data-step]');
  if (t) step(Number(t.dataset.step));
  const d = e.target.closest('[data-go]');
  if (d) activate(byId(d.dataset.go));
});

function tourControls(id) {
  const i = TOUR.indexOf(id);
  if (i < 0) return '';
  const dots = TOUR.map((t, k) => `<button type="button" class="dot" data-go="${t}" aria-label="${SECTIONS[t].label}"${k === i ? ' aria-current="true"' : ''}></button>`).join('');
  return `<div class="tour-ctrl">
    <button type="button" class="tour-arrow" data-step="-1" aria-label="Zurück">←</button>
    <div class="dots">${dots}</div>
    <button type="button" class="tour-arrow" data-step="1" aria-label="Weiter"${i === TOUR.length - 1 ? ' disabled' : ''}>→</button>
  </div>`;
}

// ---------- Fokus / Panel ----------
async function activate(obj) {
  const id = obj.userData.id;
  if (id === 'lamp') return toggleLamp();
  if (focused === obj) return;
  focused = obj;
  setHover(null);
  label.classList.remove('show');
  document.body.classList.add('is-focused');
  hint.textContent = SECTIONS[id].label;
  nav.querySelectorAll('button').forEach((b) => b.setAttribute('aria-current', b.dataset.id === id ? 'true' : 'false'));
  const s = id === 'window' ? weatherSection() : SECTIONS[id];
  panelBody.innerHTML = `
    <h2 id="panel-title">${s.title}</h2>
    <p class="teaser">${s.teaser}</p>
    <button type="button" class="sheet-more">Mehr anzeigen</button>
    <div class="panel-full">${s.html}</div>
    ${tourControls(id)}`;
  if (id === 'card') flipCard(obj);
  const mobile = isMobileLayout();
  if (mobile) {
    // Sheet bleibt beim Wischen offen, Inhalt wechselt sofort
    setSheet('peek');
    panel.classList.add('open');
    panel.setAttribute('aria-hidden', 'false');
  }
  await rig.fly(closeup(obj));
  if (focused !== obj) return;
  if (!mobile) setSheet('full');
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
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') back();
  if (e.key === 'ArrowRight') step(1);
  if (e.key === 'ArrowLeft') step(-1);
});
$('#light-btn').addEventListener('click', toggleLamp);

// ---------- Lampe & Visitenkarte ----------
let lampOn = true;
function toggleLamp() {
  lampOn = !lampOn;
  $('#light-btn').setAttribute('aria-pressed', String(lampOn));
  lampLight.intensity = lampOn ? 1.2 : 0;
  const cap = objects.lamp.getObjectByName('cap');
  if (cap?.material?.emissive) {
    cap.material.emissiveIntensity = lampOn ? 0.8 : 0.05;
    cap.userData.base = cap.material.emissiveIntensity;
  }
  updateLighting();
}

// ---------- Live-Wetter (Fenster) ----------
// Eine Funktion für alles Licht: Lampe + Tageslicht/Bewölkung aus dem Fenster
const windowLight = new THREE.DirectionalLight('#cfe3ff', 0);
windowLight.position.set(-0.5, 1.2, -0.7);
windowLight.target.position.set(0.1, 0, 0.3);
scene.add(windowLight, windowLight.target);
let weather = fallbackWeather();

function updateLighting() {
  const d = daylight(weather);
  const grey = Math.min(1, (weather.cloud ?? 0.5) * 0.8);
  hemi.intensity = (lampOn ? 0.7 : 0.22) + d * 0.45 * (1 - grey * 0.4);
  sun.intensity = (lampOn ? 1.35 : 0.35) + d * 0.4;
  windowLight.intensity = d * 1.1 * (1 - grey * 0.5);
  windowLight.color.set(d > 0.6 ? (grey > 0.5 ? '#d9dde2' : '#cfe3ff') : '#ffc48a');
  const night = new THREE.Color(lampOn ? '#1b1714' : '#0d0b0a');
  scene.background.copy(night.lerp(new THREE.Color('#2b2a2c'), d * 0.35));
  scene.fog.color.copy(scene.background);
}

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function weatherSection() {
  const w = weather;
  const credit = '<p class="credit">Wetterdaten: <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo.com</a> (CC BY 4.0)</p>';
  if (!w.ok) {
    return {
      title: 'Blick nach Zürich',
      teaser: 'Gerade keine Live-Daten – der Himmel folgt der Zürcher Uhrzeit.',
      html: credit,
    };
  }
  return {
    title: `Zürich: ${w.temp} °C, ${esc(w.text)}`,
    teaser: `Gefühlt ${w.feels} °C · Wind ${w.wind} km/h`,
    html: `<ul>
      <li>Bewölkung: ${Math.round(w.cloud * 100)} %</li>
      <li>Niederschlag: ${w.precipitation} mm</li>
      <li>Sonnenaufgang ${esc(w.sunriseText)} · Sonnenuntergang ${esc(w.sunsetText)}</li>
    </ul>
    <p>Das Fenster ist echt: Himmel, Wolken, Regen oder Schnee und Tag/Nacht kommen live von der Open-Meteo API. Aktualisiert alle 15 Minuten.</p>
    ${credit}`,
  };
}

async function loadWeather() {
  try {
    weather = await fetchWeather();
  } catch {
    weather = fallbackWeather();
  }
  objects.window.userData.setWeather(weather);
  updateLighting();
  if (focused === objects.window) {
    const s = weatherSection();
    const t = document.getElementById('panel-title');
    if (t) t.textContent = s.title;
  }
}
objects.window.userData.setWeather(weather);
updateLighting();
loadWeather();
setInterval(loadWeather, 15 * 60 * 1000);
setInterval(updateLighting, 60 * 1000);

let flip = null;
function flipCard(obj) {
  const card = obj.getObjectByName('card');
  if (card) flip = { card, t: 0, y: card.position.y };
}

// ---------- Resize & Loop ----------
// Beim Wechsel über den Breakpoint (Fenster schmal ziehen, Tablet drehen) stellt sich der Tisch um.
let currentLayout = null;
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  const name = layoutName();
  document.body.classList.toggle('layout-mobile', name === 'mobile');
  if (name !== currentLayout) {
    currentLayout = name;
    layouter.apply(name);
    scene.updateMatrixWorld(true);
    if (focused) {
      rig.set(closeup(focused));
      setSheet(name === 'mobile' ? 'peek' : 'full');
    } else rig.set(overview());
  }
}
addEventListener('resize', resize);
resize();

const timer = new THREE.Timer();
renderer.setAnimationLoop(() => {
  timer.update(); const dt = Math.min(timer.getDelta(), 0.05);
  layouter.update(dt);
  objects.window.userData.update(dt);
  rig.update(dt, !focused);
  if (flip) {
    flip.t = Math.min(1, flip.t + dt * 1.5);
    flip.card.rotation.z = Math.PI * 2 * flip.t;
    flip.card.position.y = flip.y + Math.sin(flip.t * Math.PI) * 0.08;
    if (flip.t >= 1) flip = null;
  }
  renderer.render(scene, camera);
});

// ---------- Loader ----------
const bar = $('#loader-progress');
requestAnimationFrame(() => {
  bar.style.width = '100%';
  setTimeout(() => $('#loader')?.classList.add('done'), 500);
});

// Test-Hook für Entwicklung
window.__portfolio = { scene, camera, objects, interactive, activate, back, layouter };
