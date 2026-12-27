// Einstieg: Renderer, Szene, Interaktion (Hover/Klick/Tastatur), Panels.
import { createLiveSite } from './live-site.js';
import { createFakeOs } from './fake-os.js';
import { createFakeIos } from './fake-ios.js';
import { createQuest, QUEST_TEXT, DONE, STAGES } from './quest.js';
import { STORY, tempoOf } from './story-clock.js';
import { createHopeTrail } from './hope-trail.js';
import { createHopeScenes } from './hope-scenes.js';
import { createCables } from './models/cables.js';
import { loadVideos, petCat, hopeFound } from './api.js';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutlinePass } from 'three/addons/postprocessing/OutlinePass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildScene } from './scene.js';
import { focusInfo } from './objects.js';
import { createScreenCursor } from './screen-cursor.js';
import { createArcadeInput } from './games/input.js';
import { installCursors } from './cursor-art.js';
import { loadModels } from './models/gltf.js';
import { loadBlenderScene } from './models/blender-scene.js';
import { loadRoomDecor } from './models/room-decor.js';
import { createRig, overview, closeup, isMobileLayout } from './camera.js';
import { createTilt } from './tilt.js';
import { createChair, findSeat } from './chair.js';
import { createCardMotion } from './card-motion.js';
import { createLamp } from './lamp.js';
import { createDeskLife } from './desk-life.js';
import { createGestureHint } from './gesture-hint.js';
import { createChat } from './chat.js';
import { track, settle, loaderOff } from './loader.js';
import { createIntro } from './intro.js';
import { createLookMode } from './look-mode.js';
import { createLayouter, layoutName, LAYOUTS, MOBILE_BLENDER, DESKTOP_TWEAKS } from './layout.js';
import { createPageDrag } from './page-drag.js';
import { SECTIONS, SKETCH_BOOKS, CV, LINKS } from './content.js';
import { createGuestbook } from './models/notes.js';
import './notes.css';
import { fetchWeather, fallbackWeather, daylight, dusk } from './weather.js';
import { createRoomDetail } from './models/room-detail.js';
import { gradeOutput } from './grade.js';
import { createPop } from './fx-pop.js';
import { applyFinish, useDetail } from './models/finish.js';
import { addDetail, bakeDetail } from './models/surface-detail.js';
import { createQuality } from './quality.js';
import { createEnvironment } from './environment.js';
import { softenShadows } from './shadow-care.js';
import { createLook } from './look.js';
import { compileScene, drawInSteps, warmUp } from './warm-up.js';
import { DepthFx } from './post-fx.js';

const $ = (s) => document.querySelector(s);
installCursors(); // eigener Mauszeiger über der ganzen Seite (nur mit Maus), schon während des Ladens
const canvas = $('#scene');
const panel = $('#panel');
const panelBody = $('#panel-body');
const label = $('#label');
const nav = $('#objnav');
const hint = $('#hint');

// ---------- Ansicht ohne 3D (kein WebGL, WebGL-Start scheitert oder ?liste) ----------
function hasWebGL() {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
}
// Alle Inhalte als normale, scrollbare Seite; der Kontakt-Chat funktioniert auch hier.
function showFallback(why) {
  const fb = $('#fallback');
  // intro = false: der erste Absatz erklärt nur das 3D-Gerät («Tabs auf dem Monitor …») und fällt hier weg
  const part = (id, intro = true) => `<section><h2>${SECTIONS[id].title}</h2>${intro ? SECTIONS[id].html : SECTIONS[id].html.replace(/<p>.*?<\/p>/s, '')}</section>`;
  fb.innerHTML = `
    <header class="fb-head">
      <h1>${CV.name}</h1>
      <p class="fb-role">${CV.role} · ${CV.place}</p>
      <p class="fb-why">${why}</p>
    </header>
    <section><h2>Über mich</h2><p>${CV.about}</p>${SECTIONS.card.html}</section>
    ${part('monitor', false)}
    ${part('macbook', false)}
    ${part('phone')}
    <footer><p><a href="${LINKS.github}/nils-kindlimann-portfolio" target="_blank" rel="noopener">Code auf GitHub</a></p></footer>`;
  fb.hidden = false;
  document.body.classList.add('no-webgl');
  loaderOff();
  const dlg = $('#contact');
  const chat = createChat(dlg);
  fb.addEventListener('click', (e) => { if (e.target.closest('[data-contact]')) chat.open(); });
  dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); });
}
const wantsList = new URLSearchParams(location.search).has('liste');
if (wantsList || !hasWebGL()) {
  showFallback(wantsList
    ? 'Das ist die Ansicht ohne 3D. <a href="./">Zum 3D-Schreibtisch</a>'
    : 'Dein Browser unterstützt kein WebGL, darum siehst du die Inhalte hier als Seite statt als 3D-Schreibtisch.');
  throw new Error('Ansicht ohne 3D aktiv');
}

// ---------- Renderer & Szene ----------
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
} catch (err) {
  // WebGL ist da, lässt sich aber nicht starten (Treiber, gesperrte Grafikkarte)
  showFallback('Die 3D-Ansicht lässt sich auf diesem Gerät nicht starten, darum siehst du die Inhalte hier als Seite.');
  throw err;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0; // eher dunkel: Stimmung kommt von Fenster und Lampe

const scene = new THREE.Scene();
scene.background = new THREE.Color('#c9a98a');
scene.fog = new THREE.FogExp2('#c9a98a', 0.08); // Luft im Raum: hinten wird es diesig

const camera = new THREE.PerspectiveCamera(42, 1, 0.01, 50);
const rig = createRig(camera);

const hemi = new THREE.HemisphereLight('#fff1dc', '#2a2421', 0.9);
const sun = new THREE.DirectionalLight('#ffe2c0', 1.6);
sun.position.set(-1.3, 1.5, -2.6); // Sonne steht draussen, scheint durchs Fenster (hinten links)
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -1.8, right: 1.8, top: 1.6, bottom: -1.6, near: 0.5, far: 7 });
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.02;
sun.shadow.radius = 3;
sun.target.position.set(0.1, 0, 0.2);
scene.add(sun.target);
scene.add(hemi, sun);

// Blender-Modelle zuerst laden (klein, parallel); was fehlt, bleibt gecodet
// Neue Szene aus Blender (gebackene Texturen). Fehlt sie, bleibt alles gecodet (+ Lampe als Einzelmodell).
const query = new URLSearchParams(location.search);
// ?debug: kleine Statuszeile (auch am Handy sichtbar), z. B. ob die Blender-Szene geladen wurde
const debugBox = query.has('debug') ? document.body.appendChild(Object.assign(document.createElement('pre'), { id: 'debug-box' })) : null;
if (debugBox) debugBox.style.cssText = 'position:fixed;left:6px;bottom:6px;z-index:99;margin:0;max-width:92vw;padding:6px 8px;font:11px/1.35 ui-monospace,monospace;color:#fff;background:rgba(0,0,0,.72);border-radius:6px;white-space:pre-wrap;pointer-events:none';
const debug = (msg) => { if (debugBox) debugBox.textContent += `${msg}\n`; };
addEventListener('error', (e) => debug(`Fehler: ${e.message}`));
addEventListener('unhandledrejection', (e) => debug(`Fehler: ${e.reason?.message ?? e.reason}`));
canvas.addEventListener('webglcontextlost', () => debug('WebGL-Kontext verloren (zu wenig Grafikspeicher?)'));
// Touch-Geräte bekommen die leichte Szene (kleinere Texturen)
const lite = query.has('lite') || (!query.has('full') && (matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 700));
debug(`Gerät: ${lite ? 'leicht (Touch)' : 'voll'} · max. Textur ${renderer.capabilities.maxTextureSize}px · DPR ${devicePixelRatio}`);
const [blender, decorFile] = query.has('alt') ? [null, null]
  : await Promise.all([
    loadBlenderScene({ lite, onStatus: debug, onProgress: track('scene', lite ? 5.6e6 : 6.4e6) }).finally(() => settle('scene')),
    loadRoomDecor({ lite, onStatus: debug, onProgress: track('decor', 0.95e6) }).finally(() => settle('decor')),
  ]);
const decor = blender ? decorFile : null; // Deko gehört zur Blender-Szene
if (lite) sun.shadow.mapSize.set(1024, 1024);
// Bildqualität: Stufen und einzelne Effekte (src/quality.js)
const quality = createQuality({ lite });
if (quality.on('soft')) softenShadows(); // vor dem ersten Kompilieren
// Umgebung nur für Spiegelungen (Metall, Leder, Glas der Geräte), nicht als Grundlicht: das eigene Zimmer
const env = createEnvironment({ renderer, lite });
env.start();
scene.environment = env.texture;
scene.environmentIntensity = 0.2;
bakeDetail(renderer, { lite });
useDetail(addDetail);
const models = blender ? blender.models : await loadModels(['lamp']);
if (blender) {
  // Desktop: alles steht dort, wo es in Blender steht
  const L = LAYOUTS.desktop;
  for (const [id, l] of Object.entries(blender.layout)) if (id !== 'desk') L.items[id] = { ...l, s: 1, ...DESKTOP_TWEAKS[id] };
  L.desk = { w: blender.deskSize.x, d: blender.deskSize.z };
  Object.assign(LAYOUTS.mobile.items, MOBILE_BLENDER);
  // Fenster am Handy: gleiche Höhe und Wand wie in Blender, nur weiter zur Mitte
  if (blender.layout.window) LAYOUTS.mobile.items.window = { p: [-0.42, blender.layout.window.p[1], blender.layout.window.p[2]], s: 1 };
}
const { objects, interactive, desk, lampLight } = buildScene(scene, models, { lite });
const layouter = createLayouter(objects, desk);
const cables = createCables(scene, objects, desk);
if (decor) {
  // Deko aus Blender ersetzt die Platzhalter im Raum (Tür, Sideboard, Teppich)
  for (const o of scene.getObjectByName('room').userData.placeholders) o.removeFromParent();
  scene.add(decor.room, decor.desktopOnly);
  decor.attach(objects, blender.layout);
}
const roomDetail = createRoomDetail({ scene, objects, desk, lampLight, decor, shelfHome: blender?.layout.shelf, lite });
if (!query.has('nofinish')) applyFinish(scene, { env: env.texture, lite }); // ein Materialstil für Blender-Modelle und Gecodetes

// ---------- Hover-Umriss (nur Geräte mit Maus; Touch rendert direkt und spart Leistung) ----------
const canHover = matchMedia('(hover: hover)').matches;
// Touch: Handy neigen statt Maus bewegen (Nahansicht: leichtes Schwanken)
if (!canHover) createTilt((x, y) => rig.setParallax(x, y));
let composer = null;
let outline = null;
let grade = null;
let depthFx = null;
if (canHover) {
  const rt = new THREE.WebGLRenderTarget(1, 1, { samples: 4, type: THREE.HalfFloatType });
  rt.depthTexture = new THREE.DepthTexture(1, 1);
  composer = new EffectComposer(renderer, rt);
  composer.renderTarget2.depthTexture = new THREE.DepthTexture(1, 1); // geklont teilten sich beide dasselbe Bild und eines behielt nach Resize die alte Grösse
  composer.addPass(new RenderPass(scene, camera));
  const win = objects.window.userData.opening;
  if (win && !query.has('nopost')) composer.addPass(depthFx = new DepthFx(camera, { opening: new THREE.Vector4() }));
  outline = new OutlinePass(new THREE.Vector2(1, 1), scene, camera);
  outline.edgeStrength = 2.2;
  outline.edgeThickness = 1;
  outline.edgeGlow = 0;
  outline.visibleEdgeColor.set('#ffe2b0');
  outline.hiddenEdgeColor.set('#5a4630');
  composer.addPass(outline);
  const output = new OutputPass();
  grade = gradeOutput(output, { camera, fx: depthFx });
  composer.addPass(output);
}
// Nicht in die Spiegelungen: Hope (sie bewegt sich) und Effekte wie Staub, Dampf, Lichtschächte
function sceneFx() {
  const list = [objects.cat];
  scene.traverse((o) => { if (o.userData.fx && (o.isMesh || o.isPoints) && o.material?.transparent) list.push(o); });
  return list;
}
// Umriss nur um sichtbare Meshes (ohne die unsichtbare Trefferbox)
function outlineMeshes(obj) {
  const list = [];
  obj?.traverse((m) => { if (m.isMesh && !m.userData.hitProxy && !m.userData.fx && m.visible) list.push(m); }); // fx: Lichtschächte, Ausblick, Fell
  return list;
}

// ---------- Navigation (Buttons = Tastatur/Screenreader/Mobile) ----------
for (const obj of interactive) {
  const id = obj.userData.id;
  if (SECTIONS[id].nav === false) continue;
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = SECTIONS[id].label;
  b.dataset.id = id;
  b.addEventListener('click', () => { chair.home(); activate(obj); }); // auch Lampe, Fenster und Hope: man soll sehen, was passiert
  // in der Nahansicht nicht hervorheben (sonst leuchtet z. B. der MacBook-Bildschirm unter dem HTML wieder auf)
  b.addEventListener('mouseenter', () => { if (!focused) { setHover(obj); label.classList.remove('show'); } }); // der Name steht schon auf dem Knopf
  b.addEventListener('mouseleave', () => { if (!focused) setHover(null); });
  nav.append(b);
}

// ---------- Hover ----------
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2(2, 2);
let hovered = null;
let focused = null;

// Übersicht: das zuletzt angehoverte Objekt bleibt in der Bildmitte, bis die Maus ein Stück über
// leeren Raum fährt. Sonst würde die Kamera hin und her pendeln, weil das Objekt beim Drehen
// unter dem Mauszeiger wegwandert.
let lookAway = 0;
function lookAt(obj) {
  lookAway = 0;
  rig.setLook(obj ? focusInfo(obj).center : null);
}

function setHover(obj) {
  if (obj && !focused) lookAt(obj);
  if (hovered === obj) return;
  hovered?.traverse((m) => { if (m.userData.base !== undefined) m.material.emissiveIntensity = m.userData.base; });
  hovered = obj;
  if (outline) outline.selectedObjects = obj && SECTIONS[obj.userData.id].outline !== false ? outlineMeshes(obj) : [];
  if (obj && SECTIONS[obj.userData.id].outline !== false) obj.traverse((m) => { if (m.userData.base !== undefined) m.material.emissiveIntensity = m.userData.base + 0.15; });
  canvas.style.cursor = obj ? HAND : '';
  nav.querySelectorAll('button').forEach((b) => b.classList.toggle('hot', obj?.userData.id === b.dataset.id));
  label.textContent = obj ? (obj === objects.cat && hope.shy ? 'Was glänzt da?' : SECTIONS[obj.userData.id].label) : '';
  label.classList.toggle('show', !!obj && !focused);
}

// Materialien klonen, damit Hover nur ein Objekt betrifft
// Dunkle Objekte bekommen eine warme Emissive-Farbe, damit Hover überall sichtbar ist.
// Nur Materialien mit Emissive (Standard/Physical) werden hervorgehoben – andere (z. B. gebackene, unbeleuchtete
// glTF-Materialien oder die unsichtbare Trefferbox) werden übersprungen.
for (const obj of interactive) obj.traverse((m) => {
  if (!m.isMesh || m.userData.hitProxy || m.userData.fx || Array.isArray(m.material) || !m.material.emissive) return; // fx: eigene Shader (Fell), Klonen würde sie verlieren
  const glowing = m.material.emissive.getHex() !== 0;
  m.material = m.material.clone();
  if (!glowing) m.material.emissive.set('#6b4a22');
  m.userData.base = glowing ? m.material.emissiveIntensity : 0;
  m.material.emissiveIntensity = m.userData.base;
});

// tol = Toleranz in Pixeln: liegt der Finger knapp daneben, zählt das nächstliegende Objekt (immer genau eines)
function pick(clientX, clientY, tol = 0) {
  const direct = pickAt(clientX, clientY);
  if (direct || tol <= 0) return direct;
  const votes = new Map();
  for (const [r, w] of [[tol * 0.5, 2], [tol, 1]]) { // innerer Ring zählt doppelt
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const o = pickAt(clientX + Math.cos(a) * r, clientY + Math.sin(a) * r);
      if (o) votes.set(o, (votes.get(o) ?? 0) + w);
    }
  }
  let best = null;
  for (const [o, v] of votes) if (!best || v > votes.get(best)) best = o;
  return best;
}
function pickAt(clientX, clientY) {
  pointer.set((clientX / innerWidth) * 2 - 1, -(clientY / innerHeight) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(interactive, true);
  const owner = (m) => { while (m && !m.userData.id) m = m.parent; return m; };
  // Sichtbare Geometrie gewinnt: was man sieht, tippt man an. Die unsichtbaren, grösseren Trefferboxen
  // helfen nur, wenn der Finger knapp daneben liegt – so kann keine Box ein Objekt dahinter blockieren.
  const seen = hits.find((h) => !h.object.userData.hitProxy);
  if (seen) return owner(seen.object);
  // Nur Boxen getroffen: die kleinste nehmen (kleine Objekte wie Handy und Karte zuerst)
  const vol = (m) => { const p = m.geometry.parameters; return p.width * p.height * p.depth; };
  const box = hits.filter((h) => h.object.userData.hitProxy).sort((a, b) => vol(a.object) - vol(b.object))[0];
  return box ? owner(box.object) : null;
}

// Objekt, dessen sichtbare Geometrie genau an dieser Stelle liegt (ohne Trefferboxen)
function seenAt(x, y) {
  pointer.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  return raycaster.intersectObjects(interactive, true).find((h) => !h.object.userData.hitProxy);
}

// ---------- Vorhang ziehen ----------
let drag = null;
function curtainHit(x, y) {
  pointer.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  return raycaster.intersectObjects(objects.window.userData.curtains, false)[0]?.object ?? null;
}
// Breite des Fensters in Bildschirm-Pixeln, damit ein Zug über die halbe Fensterbreite den Vorhang ganz öffnet
function windowPx() {
  const b = new THREE.Box3().setFromObject(objects.window);
  const a = new THREE.Vector3(b.min.x, b.max.y, b.max.z).project(camera);
  const c = new THREE.Vector3(b.max.x, b.max.y, b.max.z).project(camera);
  return Math.max(60, Math.abs(c.x - a.x) * innerWidth * 0.5);
}
canvas.addEventListener('pointerdown', (e) => {
  if (focused === objects.notes || guestbook.reading) return; // dort wird gezeichnet bzw. ein Zettel gelesen
  if (hope.holding) return; // etwas aus der Quest in der Hand: der Klick legt es zurück
  const m = curtainHit(e.clientX, e.clientY);
  if (!m) return;
  // Liegt etwas anderes Anklickbares davor (Lampe, MacBook), ist das gemeint und nicht der Vorhang
  const front = pickAt(e.clientX, e.clientY);
  if (front && front !== objects.window) return;
  drag = { side: m.userData.curtain, x: e.clientX, start: objects.window.userData.getCurtain(), px: windowPx(), moved: false };
  canvas.setPointerCapture(e.pointerId);
  curtainAnim = null;
});
canvas.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x;
  if (Math.abs(dx) > 4) drag.moved = true;
  // linke Bahn nach links bzw. rechte nach rechts ziehen = öffnen
  objects.window.userData.setCurtain(drag.start + (dx * drag.side) / (drag.px * 0.5));
  updateLighting();
});
canvas.addEventListener('pointerup', () => {
  if (!drag) return;
  if (!drag.moved) animateCurtain(objects.window.userData.getCurtain() > 0.5 ? 0 : 1);
  drag = null;
  swiped = true; // kein Klick / kein Wischen der Tour auslösen
  setTimeout(() => { swiped = false; }, 0);
});
let curtainAnim = null;
function animateCurtain(to) { curtainAnim = { from: objects.window.userData.getCurtain(), to, t: 0 }; }

canvas.addEventListener('pointerdown', (e) => {
  if (!focused && !drag && !hope.holding && pickAt(e.clientX, e.clientY) === objects.lamp) lamp.hold(e); // gedrückt halten = dimmen
});

// Zeiger im Monitor: über dem Bildschirm verschwindet der echte Zeiger, ein gezeichneter erscheint
// auf der Bildschirmfläche. Gibt zurück, ob die Maus gerade auf dem Bildschirm ist.
const HAND = 'var(--cur-hand, pointer)'; // eigener Zeiger (cursor-art.js), sonst die System-Hand
let lastMouse = null;
let cursorKind = 'arrow';
function monitorCursor(e, clickable) {
  const ok = e.pointerType === 'mouse' && !drag && (!focused || focused === objects.monitor) && !rig.busy;
  if (ok) {
    pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObject(monitorScreen, false)[0];
    if (hit) {
      cursorKind = clickable?.(hit.uv) ? 'hand' : 'arrow';
      lastMouse = e;
      screenCursor.show(hit.uv, cursorKind);
      canvas.style.cursor = 'none';
      return hit;
    }
  }
  if (screenCursor.visible || canvas.style.cursor === 'none') {
    screenCursor.hide();
    canvas.style.cursor = focused ? '' : hovered ? HAND : '';
  }
  return null;
}

let lastMove = null; // letzte Mausposition: steht der Drehstuhl wieder, liegt dort vielleicht etwas anderes
canvas.addEventListener('pointermove', onMove);
function onMove(e) {
  lastMove = e;
  if (chair.dragging) return; // die Hand dreht den Stuhl
  if (pageDrag.busy && ghint.key) ghint.hide(); // kein Hinweis über der gehaltenen Seite
  if (guestbook.drawing || pageDrag.busy) return; // beim Zeichnen und Blättern bleibt die Kamera ruhig
  // Touch im Skizzenbuch: der Finger blättert, das Buch bleibt in der Bildmitte
  if (e.pointerType === 'mouse' || focused !== objects.sketchbook) rig.setParallax((e.clientX / innerWidth) * 2 - 1, -((e.clientY / innerHeight) * 2 - 1));
  // Nahansicht Monitor: Karten unter der Maus durchstöbern, Hand über Anklickbarem
  if (e.pointerType === 'mouse' && focused === objects.monitor && !drag) {
    monitorCursor(e, (uv) => objects.monitor.userData.hover(uv.x, uv.y));
    return;
  }
  if (!focused && !isMobileLayout() && chair.moving) return; // unter der Maus zieht der Raum vorbei
  if (e.pointerType !== 'mouse' || focused || drag) { monitorCursor(e); return; }
  const clue = hope.hover(e.clientX, e.clientY); // Spuren der Quest (Stift, Dose, Anhänger …)
  const over = deskLife.over(e.clientX, e.clientY); // Tasse, Maus, Tastatur, Pflanze liegen davor
  const toy = clue !== null ? null : over;
  const hit = clue !== null || toy ? null : pick(e.clientX, e.clientY);
  setHover(hit);
  if (toy === objects.plant) lookAt(toy); // steht ganz am Rand: Kamera holt sie ins Bild wie die anderen Dinge
  if (clue) label.textContent = clue;
  label.classList.toggle('show', !!(clue || hit));
  canvas.style.cursor = hit || toy || clue ? HAND : '';
  if (!hit && (lookAway += Math.hypot(e.movementX, e.movementY)) > 140) rig.setLook(null);
  label.style.transform = `translate(${e.clientX + 14}px, ${e.clientY + 14}px)`;
  monitorCursor(e);
}
// Finger weg: Blick wieder gerade, sonst bliebe das Objekt in der Nahansicht neben der Mitte (Neigen übernimmt weiter)
for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, (e) => {
  if (e.pointerType !== 'mouse' && isMobileLayout()) rig.setParallax(0, 0);
});
canvas.addEventListener('pointerleave', () => {
  lastMove = null;
  setHover(null);
  label.classList.remove('show'); // Name einer Quest-Spur
  screenCursor.hide();
  canvas.style.cursor = '';
});
document.addEventListener('pointerleave', () => lookAt(null));
canvas.addEventListener('click', (e) => {
  if (swiped) { swiped = false; return; }
  if (lamp.held()) return; // gerade gedimmt
  if (focused && deepTap(e.clientX, e.clientY)) return;
  if (!focused && hope.tap(e.clientX, e.clientY, e.pointerType === 'mouse' ? 6 : 14)) { label.classList.remove('show'); return; }
  if (!focused && deskLife.click(e.clientX, e.clientY)) return;
  // Übersicht: knapp daneben zählt auch (Finger grosszügiger als Maus). In der Nahansicht genau, dort heisst daneben «zurück».
  const obj = pick(e.clientX, e.clientY, focused ? 0 : e.pointerType === 'mouse' ? 6 : 26);
  if (obj === objects.sketchbook && !focused) { pickAt(e.clientX, e.clientY); obj.userData.choose(raycaster); } // welches der drei Bücher
  // Notizwand: links vom Brett liegt die unsichtbare Trefferbox des Fensters, dort heisst daneben auch «zurück»
  if (obj && !(focused === objects.notewall && obj === objects.window)) activate(obj);
  else if (focused) back();
});

// ---------- Bedienung im fokussierten Objekt: Handy-Screen antippen, Skizzenbuch blättern ----------
function deepTap(x, y) {
  if (focused === objects.notewall) return !rig.busy && guestbook.tap(x, y); // Zettel lesen
  pointer.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  if (focused === objects.phone) {
    const hit = raycaster.intersectObject(objects.phone.getObjectByName('screen'), false)[0];
    if (!hit) return false;
    objects.phone.userData.tap(hit.uv.x, hit.uv.y);
    return true;
  }
  if (focused === objects.monitor) {
    const hit = raycaster.intersectObject(objects.monitor.getObjectByName('screen'), false)[0];
    if (!hit) return false;
    objects.monitor.userData.tap(hit.uv.x, hit.uv.y);
    return true;
  }
  if (focused === objects.sketchbook) {
    const dir = objects.sketchbook.userData.hitPage(raycaster);
    if (!dir) return false;
    flipPage(dir);
    return true;
  }
  return false;
}
function flipPage(dir) { turnPage(() => objects.sketchbook.userData.page(dir)); }
function turnPage(turn) {
  hintTouched('sketchbook');
  const sb = objects.sketchbook;
  const before = sb.userData.pageInfo();
  turn();
  const now = sb.userData.pageInfo();
  updateSub();
  if (now.key === before.key) return;
  pop('flip', { at: new THREE.Vector3(now.book === before.book && now.step < before.step ? -0.55 : 0.55, isMobileLayout() ? -0.36 : -0.6, 0.9).unproject(camera), near: true }); // an der Ecke, die umgeblättert wird
  checkClue(now);
  if (ghint.key === 'sketch-next') ghint.hide();
  // Die Kamera bleibt auf der Doppelseite stehen; nur das Buch blättert (oder wechselt)
  setTimeout(() => sketchHint(now), now.book !== before.book ? 1600 : 700);
}
// Quest: Doppelseite mit Hopes Anhänger (content.js, clue: true) gesehen
const onCluePage = (info) => !!SKETCH_BOOKS[info.book]?.spreads[info.step]?.clue;
function checkClue(info = objects.sketchbook.userData.pageInfo()) {
  if (!vanish.pending && onCluePage(info)) quest.emit('clue'); // erst, wenn Mira geschrieben hat
}
// Nach dem Blättern zeigt das System die nächste Wischgeste (jede Art einmal):
// «nächste Doppelseite» und am Ende eines Buchs «nächstes Buch»
const sketchHintsShown = new Set();
function sketchHint(info) {
  if (focused !== objects.sketchbook || !info.next || sketchHintsShown.has(info.next) || pageDrag.busy) return;
  // Wurde inzwischen weitergeblättert, meldet sich die neue Seite selbst. Hopes Seite bleibt frei: dort steht der Hinweistext.
  if (info.key !== objects.sketchbook.userData.pageInfo().key || onCluePage(info)) return;
  sketchHintsShown.add(info.next);
  const label = info.next === 'book' ? `${touchWord}: nächstes Buch` : `${touchWord}: nächste Doppelseite`;
  ghint.show('sketch-next', 'swipe', label, atScreen(0.5, 0.76));
  setTimeout(() => { if (ghint.key === 'sketch-next') ghint.hide(); }, 3200);
}
$('#fb-sub').addEventListener('click', () => {
  if (focused !== objects.monitor) return;
  objects.monitor.userData.nextTab();
  hintTouched('monitor');
});
$('#fb-sub').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  e.preventDefault();
  e.currentTarget.click();
});
const liveSite = createLiveSite(camera, objects.monitor);
const monitorScreen = objects.monitor.getObjectByName('screen');
const screenCursor = createScreenCursor(monitorScreen);
// Spiele auf dem Monitor (src/games/): eigene Eingaben, solange der Arcade-Tab offen ist
const { arcade } = objects.monitor.userData;
createArcadeInput({ canvas, camera, monitor: objects.monitor, enabled: () => focused === objects.monitor && !rig.busy, onUse: () => hintTouched('monitor') });
// Quest «Wo ist Hope?» (src/quest.js): Module melden Ereignisse, die Quest schaltet Stufen weiter
const quest = createQuest();
{
  const j = new URLSearchParams(location.search).get('quest');
  if (j === 'reset') quest.reset();
  else if (j && STAGES.includes(j)) quest.jump(STAGES.indexOf(j));
  else if (j) quest.jump(Number(j));
}
// Hope in der Szene: verschwinden, Pfoten, Miauen, Rücksprung (src/hope-trail.js)
const hope = createHopeTrail({
  scene, camera, objects, quest,
  isMobile: () => isMobileLayout(),
  toast: (t) => toast(t),
  isFocused: () => focused?.userData.id ?? '',
  isDark: () => !lampOn,
  eye: () => overview().pos,
  portrait: () => hopePhoto(),
  onHome: () => hopeIsHome(),
  covered: (x, y) => !!(seenAt(x, y) || deskLife.over(x, y)),
  gaze: (p, begin) => questGaze(p, begin),
});
const fakeOs = createFakeOs(camera, objects.macbook, {
  onGo: (id) => activate(byId(id)),
  quest,
  onPing: () => hope.ping(), // «Ton abspielen» in «Wo ist?»
  onBack: () => back(),
});
// Einstieg: das Ladebild wird zum Bildschirmschoner des MacBooks, die Kamera fliegt hinaus (src/intro.js)
const opening = createIntro({ camera, rig, macbook: objects.macbook, os: fakeOs.forIntro, overview });
// iOS auf dem iPhone (echtes HTML in der Nahansicht): Apps bleiben im Handy, Kontakt = Nachrichten-App
const fakeIos = createFakeIos(camera, objects.phone, {
  onPet: async () => {
    if (hope.state !== 'home') return false; // nicht da: sonst würde die App sie verraten
    if (objects.cat.userData.pet() === false) return false;
    return true;
  },
  snapshot: (yaw, lens) => Promise.resolve(snapshot(yaw, lens)),
  hopeInShot: (yaw, lens) => hopeInShot(yaw, lens),
  onHopePhoto: (url, yaw, lens) => hope.keepPhoto(hopePhoto(yaw, url, lens)),
  lamp: { get: () => lampOn, toggle: () => toggleLamp() },
  onInteract: () => hintTouched('phone'),
  quest,
});
// Bild der Szene aus der Übersicht (Sucher und Foto der Kamera-App): kleines eigenes Renderziel,
// damit es nur einen Bruchteil eines normalen Bildes kostet
const snapRT = new THREE.WebGLRenderTarget(390, 520, { samples: 4 });
const snapPx = new Uint8Array(390 * 520 * 4);
const snapCanvas = document.createElement('canvas');
snapCanvas.width = 390;
snapCanvas.height = 520;
function snapCamera(yaw = 0, { pitch = 0, zoom = 1 } = {}) {
  const o = overview();
  const cam = camera.clone();
  cam.position.copy(o.pos);
  cam.fov = o.fov;
  cam.aspect = 390 / 520;
  cam.zoom = zoom;
  cam.updateProjectionMatrix();
  cam.lookAt(o.target);
  cam.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), yaw); // Sucher schwenken (Wischen in der Kamera-App)
  cam.rotateX(pitch);
  cam.updateMatrixWorld();
  return cam;
}
// Ist Hope auf dem Foto der Kamera-App? Ihr Mittelpunkt muss gut im Bild liegen, egal ob auf der Matte oder im Regal.
// (Kein Verdeckungstest: im Regal steht nichts vor ihr.)
const sightRay = new THREE.Raycaster();
function hopeInShot(yaw = 0, lens) {
  const cam = snapCamera(yaw, lens);
  const p = hope.center();
  const ndc = p.clone().project(cam);
  if (!(Math.abs(ndc.x) < 0.85 && Math.abs(ndc.y) < 0.85 && ndc.z < 1)) return false;
  if (hope.shy) return 'eyes'; // sie sitzt noch im Dunkeln
  // Sichtlinie: steht etwas Sichtbares zwischen Kamera und Hope (z. B. die Seitenwand des Regals)?
  const dir = p.clone().sub(cam.position);
  const dist = dir.length();
  sightRay.set(cam.position, dir.normalize());
  sightRay.far = dist - 0.12;
  const blocked = sightRay.intersectObjects(scene.children, true).find(({ object: o }) => {
    if (!o.isMesh || o.isSkinnedMesh || o.userData.hitProxy || o.userData.fx || !o.material || o.material.visible === false || o.material.transparent) return false;
    for (let x = o; x; x = x.parent) if (!x.visible || x === objects.cat) return false;
    return true;
  });
  return !blocked;
}
// Ausschnitt um Hope fürs Sofortbild (hope-trail.js); ohne Foto des Besuchers wird eines aufgenommen
function hopePhoto(yaw, url, lens) {
  const c = hope.center();
  const o = overview();
  const ang = (v) => Math.atan2(v.x - o.pos.x, v.z - o.pos.z);
  yaw ??= ang(c) - ang(o.target);
  const n = c.clone().project(snapCamera(yaw, lens));
  const r = ((0.26 * (lens?.zoom ?? 1)) / (c.distanceTo(o.pos) * Math.tan(THREE.MathUtils.degToRad(o.fov / 2)))) * 260;
  return { url: url ?? snapshot(yaw), x: ((n.x + 1) / 2) * 390, y: ((1 - n.y) / 2) * 520, r };
}
const SNAP_LUT = Uint8Array.from({ length: 256 }, (_, v) => Math.round(255 * (v / 255) ** 0.55));
function snapshot(yaw = 0, lens) {
  const cam = snapCamera(yaw, lens);
  const prev = renderer.getRenderTarget();
  renderer.setRenderTarget(snapRT);
  renderer.render(scene, cam);
  renderer.readRenderTargetPixels(snapRT, 0, 0, 390, 520, snapPx);
  renderer.setRenderTarget(prev);
  const ctx = snapCanvas.getContext('2d');
  const img = ctx.createImageData(390, 520);
  for (let y = 0; y < 520; y++) img.data.set(snapPx.subarray((519 - y) * 390 * 4, (520 - y) * 390 * 4), y * 390 * 4); // Zeilen von unten nach oben
  // Handykamera hellt auf: dunkle Töne anheben, damit Hope auch nachts auf dem Foto zu sehen ist
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) { d[i] = SNAP_LUT[d[i]]; d[i + 1] = SNAP_LUT[d[i + 1]]; d[i + 2] = SNAP_LUT[d[i + 2]]; }
  ctx.putImageData(img, 0, 0);
  return snapCanvas.toDataURL('image/jpeg', 0.85);
}
// Monitor: Klick auf die Seite öffnet die Website, Tab-Wechsel aktualisiert die Leiste
objects.monitor.userData.onAction = (type, v) => {
  if (type === 'link' && v) window.open(v, '_blank', 'noopener');
};
objects.monitor.userData.onChange = () => updateSub();
// Aktionen aus den Handy-Apps
objects.phone.userData.onAction = (type, v) => {
  if (type === 'section') activate(byId(v));
  if (type === 'contact') openContact();
  if (type === 'cat') objects.cat.userData.pet();
  if (type === 'photo') takePhoto();
};
// ---------- Daten vom eigenen Server (Node.js + PostgreSQL) ----------
// Videos für den Monitor kommen aus der Datenbank; ohne Server bleiben die aus content.js.
loadVideos().then((list) => list && objects.monitor.userData.setVideos(list));

// Katze: jedes Streicheln wird gezählt, die Gesamtzahl aller Besucher erscheint kurz oben
const toastEl = $('#toast');
let toastTimer = 0;
function toast(text) {
  toastEl.textContent = text;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toastEl.hidden = true), Math.max(2600, text.length * 65)); // längere Texte bleiben länger
}
// Comic-Effekte in 2D über der Szene (src/fx-pop.js)
const pop = createPop({ camera, quiet: () => !!focused || opening.active });
const catHead = objects.cat.getObjectByName('ORG-spine006') ?? objects.cat;
const PHONE_CORNER = new THREE.Vector3(0.036, 0.012, -0.078);
function popPurr() {
  const p = catHead.getWorldPosition(new THREE.Vector3()); // fest an diesem Ort: springt Hope weg, wandert das Herz nicht mit
  pop('purr', { at: p, up: 0.1 });
  setTimeout(() => pop('heart', { at: p, up: 0.15 }), 450);
}
const petLocal = objects.cat.userData.pet;
objects.cat.userData.showOff = petLocal; // putzt sich oder gähnt, ohne Zähler (hope-trail.js)
objects.cat.userData.pet = () => {
  if (hope.shy) { // nur zwei Augen: gefunden, aber sie braucht noch ein Leckerli
    hope.ping();
    const st = quest.stage;
    quest.emit('spot');
    toast('👀 Hope! Sie traut sich nicht raus. Leckerli gefällig?');
    return true;
  }
  if (hope.state === 'hidden') { // im Versteck entdeckt: Abkürzung in der Quest
    petLocal();
    quest.emit('pet');
    const first = quest.stage < 4;
    quest.emit('spot');
    toast(first ? '🐾 Da bist du ja, Hope! Schick Mira ein Beweisfoto 📸' : '🐾 Hope schaut dich an. Jetzt ein Foto für Mira 📸');
    return true;
  }
  if (petLocal() === false) return false; // Katze ist noch beschäftigt: nicht zählen
  popPurr();
  quest.emit('pet');
  const { name, breed } = SECTIONS.cat;
  petCat().then((n) => toast(n ? `🐾 ${name} (${breed}) · schon ${n.toLocaleString('de-CH')}× gestreichelt` : `🐾 ${name} · ${breed}`));
  return true;
};

// ---------- Gästebuch: auf den obersten Zettel zeichnen, ankleben, Notizwand (src/models/notes.js) ----------
const guestbook = createGuestbook({
  notes: objects.notes,
  wall: objects.notewall,
  scene,
  camera,
  canvas,
  toast,
  onBack: () => back(),
  onWall: () => activate(objects.notewall),
  onWrite: () => activate(objects.notes),
  onStuck: (p) => pop('puff', { at: p, text: 'PAPP!', near: true }),
});
canvas.addEventListener('pointerdown', (e) => {
  if (!focused || rig.busy || !guestbook.down(e)) return;
  canvas.setPointerCapture(e.pointerId);
  hintTouched(focused.userData.id);
});
canvas.addEventListener('pointermove', (e) => guestbook.move(e));
const endStroke = (e) => {
  if (!guestbook.up(e)) return;
  swiped = true; // ein Strich ist kein Klick (sonst «daneben = zurück») und keine Wischgeste
  setTimeout(() => { swiped = false; }, 0);
};
canvas.addEventListener('pointerup', endStroke);
canvas.addEventListener('pointercancel', endStroke);

// Kontakt: Chat im Stil der Nachrichten-App (src/chat.js), geöffnet vom MacBook, Handy oder Info-Panel
const contactDlg = $('#contact');
const chat = createChat(contactDlg);
// Kontakt läuft im Handy: hinfliegen und die Nachrichten-App öffnen (das Popup bleibt nur als Rückfall)
function openContact() {
  if (focused !== objects.phone) activate(objects.phone);
  fakeIos.openMessages();
}
contactDlg.addEventListener('click', (e) => {
  if (e.target === contactDlg || e.target.closest('[data-close]')) contactDlg.close();
});
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-contact]')) openContact();
});

// Kamera-App: Blitz und Screenshot der Szene als PNG
function takePhoto() {
  renderer.render(scene, camera);
  canvas.toBlob((blob) => {
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'nils-schreibtisch.png';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });
  const f = document.createElement('div');
  f.className = 'flash';
  document.body.append(f);
  setTimeout(() => f.remove(), 500);
}
// Easter Egg: Konami-Code lässt die Lampe in allen Farben leuchten
const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
let konami = 0;
let party = 0;
addEventListener('keydown', (e) => {
  konami = e.key === KONAMI[konami] ? konami + 1 : e.key === KONAMI[0] ? 1 : 0;
  if (konami === KONAMI.length) {
    konami = 0;
    party = 12;
    setLamp(true);
    objects.cat.userData.pet();
  }
});

// ---------- Quest «Wo ist Hope?» auf dem Schreibtisch ----------
// Zählt nur aktive Zeit: Tab sichtbar und in den letzten 20 s eine Eingabe (Zeiger, Touch, Taste, Rad).
// Capture auf window, damit auch Eingaben in den HTML-Oberflächen (MacBook, iPhone) zählen.
let lastInput = -Infinity;
for (const t of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart']) {
  addEventListener(t, () => { lastInput = performance.now(); }, { capture: true, passive: true });
}
// Auch wer nur zuschaut, erlebt die Geschichte zu Ende (STORY.away); im verborgenen Tab steht die Uhr
const visitorActive = () => document.visibilityState === 'visible' && performance.now() - lastInput < STORY.away * 1000;
lastInput = performance.now();
const tempo = tempoOf(query);
// Wann hat der Besucher zuletzt etwas angefasst? Solange er dran ist, nimmt ihm die Geschichte nichts ab
const touch = { down: false, at: -Infinity };
for (const t of ['pointerdown', 'keydown']) addEventListener(t, () => { touch.down = t === 'pointerdown'; touch.at = performance.now(); }, { capture: true, passive: true });
for (const t of ['pointerup', 'pointercancel', 'blur']) addEventListener(t, () => { touch.down = false; }, { capture: true, passive: true });
const QUEST_NOTICE = { title: QUEST_TEXT.sender, text: QUEST_TEXT.notice };
// Hope verschwindet, die Nachricht kommt erst kurz nach der Rückkehr zur Übersicht (erst die leere Matte sehen)
const vanish = { pending: false, t: 0 };
function buzzPhone() {
  objects.phone.userData.buzz?.();
  pop('buzz', { at: objects.phone, offset: new THREE.Vector3(-0.1, 0, 0.05) });
  if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.([70, 60, 70]); // vor der ersten Eingabe verboten
}
function questNotice() {
  vanish.pending = false;
  objects.phone.userData.setNotice?.(QUEST_NOTICE);
  buzzPhone();
  if (focused !== objects.phone) toast(`📱 ${QUEST_TEXT.sender}: ${QUEST_TEXT.notice}`);
}
const running = (st) => st >= 1 && st < DONE;
// «Bewegung reduzieren»: das jetzige Bild bleibt als Foto stehen und blendet aus, darunter steht schon die neue Ansicht
let still = null;
function holdStill() {
  still ??= document.body.appendChild(Object.assign(document.createElement('canvas'), { className: 'film-still' }));
  if (composer) composer.render(0); else renderer.render(scene, camera);
  still.width = canvas.width;
  still.height = canvas.height;
  still.getContext('2d').drawImage(canvas, 0, 0);
  still.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, easing: 'ease-in-out' });
}
// Zwischenszenen (src/hope-scenes.js): solange eine läuft, gehört ihr die Kamera
const films = createHopeScenes({
  hope, quest, objects,
  portrait: () => isMobileLayout(),
  reduced: () => calmMotion.matches,
  live: rig.view,
  camera(v) {
    camera.position.fromArray(v.pos);
    camera.fov = v.fov;
    camera.updateProjectionMatrix();
    camera.lookAt(...v.target);
  },
  begin() { rig.lend(true); setHover(null); lookAt(null); label.classList.remove('show'); toggleWeatherCard(false); toggleInfo(false); if (ghint.key) ghint.hide(); hope.putBack(); lookMode.glideTo(null); },
  end: () => rig.lend(false),
  fade: holdStill,
  state: () => ({
    focus: focused?.userData.id ?? '',
    dialog: $('#contact').open,
    flight: rig.busy,
    held: hope.holding,
    drag: !!drag || lookMode.dragging,
    turn: !isMobileLayout() && chair.moving,
    finger: touch.down,
    ask: motionPending,
    intro: opening.active || (!$('#loader')?.hidden && getComputedStyle($('#loader')).opacity > 0.01),
    hidden: document.visibilityState !== 'visible',
  }),
  notice: () => (vanish.pending ? questNotice() : buzzPhone()),
  light: (on) => setLamp(on),
  tell: (t) => toast(t),
  pop,
});
quest.on((m) => {
  if (m.type === 'lured') {
    if (m.reason === 'treat') objects.phone.userData.setNotice?.({ title: QUEST_TEXT.sender, text: QUEST_TEXT.react.lured });
    return;
  }
  if (m.type === 'find') return objects.phone.userData.setNotice?.({ title: QUEST_TEXT.sender, text: QUEST_TEXT.react[m.id] });
  if (m.type === 'hint') {
    buzzPhone();
    if (focused !== objects.phone) toast(`📱 ${QUEST_TEXT.sender}: ${quest.hintText(m.stage, m.n)}`);
    return;
  }
  const { stage, prev, reason } = m;
  if (!(stage === 1 && prev === 0)) vanish.pending = false;
  // Zustand: gilt immer, auch beim Laden ('restore') und Zurücksetzen
  if (stage === 1 && reason === 'vanish' && !focused && !calmMotion.matches) hope.slipAway(); // vor den Augen des Besuchers (Szene 1)
  else if (running(stage) && (hope.state === 'home' || reason === 'debug')) hope.hide(); // Testsprung zurück: wieder scheu
  if (reason === 'help' && stage === 2) { lamp.press(); setLamp(false); pop('click', { at: objects.lamp, up: 0.24, text: 'KLACK' }); } // Mira schaltet die Lampe über die App aus
  if (reason === 'help' && stage === DONE) pop('click', { at: objects.phone, up: 0.1 }); // Selbstauslöser
  solved = reason === 'photo';
  const live = reason !== 'restore' && reason !== 'debug' && reason !== 'reset';
  // Schluss: Hope springt in der Szene «Heimkehr» zurück, sobald der Besucher wieder am Tisch ist
  if (!running(stage) && hope.state !== 'home' && !(stage === DONE && live)) hope.goHome();
  hope.showPaws(running(stage) && !lampOn);
  if (!running(stage)) objects.phone.userData.setNotice?.(null);
  if (reason === 'restore' || reason === 'reset') {
    if (running(stage)) objects.phone.userData.setNotice?.(QUEST_NOTICE);
    return;
  }
  // Effekte: nur bei einem echten Wechsel
  if (stage === 1 && prev === 0) {
    if (reason === 'debug') questNotice();
    else { vanish.pending = true; vanish.t = 0; } // kommt nach back() oder spätestens nach 25 s
    return;
  }
  if (focused !== objects.phone) { // im Handy zeigt iOS selbst ein Banner
    if (stage === 3) toast(reason === 'help' ? '🏷️ Aus dem Buch rutscht Hopes Anhänger! Mit Tracker-Nummer …' : '🏷️ Hopes Anhänger! Mit Tracker-Nummer …');
    if (stage === 4 && (reason === 'locate' || reason === 'help')) toast('📍 «Wo ist?» hat Hope geortet: beim Bücherregal');
  }
  if (running(stage) && stage > 1) { objects.phone.userData.setNotice?.({ title: QUEST_TEXT.sender, text: QUEST_TEXT.lines[stage][0] }); buzzPhone(); }
});
// Handy: der Blick gleitet mit dem Geschehen mit und danach zurück (null). Wischen beendet das sofort.
// Bei «Bewegung reduzieren» steht die Kamera in der Übersicht fest: dann ein Schnitt statt der Fahrt.
let gazeCut = false;
const calmMotion = matchMedia('(prefers-reduced-motion: reduce)');
function questGaze(p, begin) {
  if (!isMobileLayout() || films.active) return;
  if (calmMotion.matches) {
    if (focused || (p && !begin && !gazeCut)) { gazeCut = false; return; }
    const view = overview();
    if (p) {
      const a = new THREE.Spherical().setFromVector3(p.clone().sub(view.pos));
      const b = new THREE.Spherical().setFromVector3(view.target.clone().sub(view.pos));
      view.target.setFromSpherical(b.set(b.radius, (a.phi + b.phi) / 2, a.theta)).add(view.pos);
    } else if (!gazeCut) return;
    gazeCut = !!p;
    rig.set(view);
    return;
  }
  if (!p || focused) return lookMode.glideTo(null);
  const o = overview();
  const a = new THREE.Spherical().setFromVector3(p.clone().sub(o.pos));
  const b = new THREE.Spherical().setFromVector3(o.target.clone().sub(o.pos));
  lookMode.glideTo({ yaw: a.theta - b.theta, pitch: (a.phi - b.phi) * 0.5 }, begin); // Höhe nur halb: der Tisch bleibt im Bild
}
// Hope ist wieder auf ihrer Matte: der Zähler «die wievielte Person», aber nur, wenn der Besucher sie gefunden hat
let solved = false;
function hopeIsHome() {
  popPurr();
  if (!solved) { setTimeout(() => toast('🧡 Hope ist wieder da.'), 900); return; }
  hopeFound().then((n) => setTimeout(() => toast(n ? `🧡 Hope ist gefunden! Du bist die ${n.toLocaleString('de-CH')}. Person, die sie gefunden hat.` : '🧡 Hope ist gefunden. Danke!'), 900));
}
function updateQuest(dt) {
  if (films.active || opening.active) return;
  // Hope verschwindet, sobald die Quest bereit ist und weder ihre Matte noch das Versteck im Bild ist
  // (also während man etwas anderes anschaut). Nicht in der Handy-Nahansicht: dort käme die Nachricht ohne Grund.
  // Ist ihre Zeit um und der Besucher sitzt am Tisch, springt sie vor seinen Augen davon.
  const calm = films.calm && !films.pending;
  if (quest.ready && hope.state === 'home' && (focused ? focused !== objects.phone && !rig.busy && hope.canVanish() : quest.due && calm && hope.places().den)) {
    quest.emit('vanish');
  }
  if (vanish.pending) { // die Uhr läuft erst, wenn Mira geschrieben hat
    vanish.t += dt;
    if (vanish.t > 25 && !rig.busy) questNotice(); // Besucher kehrt nicht zur Übersicht zurück
    return;
  }
  if (films.pending) return; // eine fällige Szene hält die Uhr an
  // schon dunkel (tagsüber ist die Lampe aus): kurz nach Miras Nachricht geht es am Tisch von selbst weiter
  if (quest.stage === 1 && !lampOn && calm && quest.inStage > STORY.dark) quest.emit('lamp', { on: false });
  if (!visitorActive()) return;
  const doing = Math.max(touch.at, closed.id === TOOL[quest.stage] ? closed.at : -Infinity);
  quest.emit('tick', { dt, tempo, free: calm && performance.now() - doing > STORY.busy * 1000 });
  // Zeit um, aber der Besucher schaut etwas an: ein leiser Hinweis, sonst nichts
  if (!focused || !quest.late) lateT = 0;
  else if (lateT < 6 && (lateT += dt) >= 6) toast('🐾 Am Tisch geht die Geschichte weiter, wann du magst.');
}
// Womit der Besucher in einer Stufe beschäftigt ist: eben noch offen heisst, er ist gerade dabei
const TOOL = { 1: 'phone', 2: 'sketchbook', 3: 'macbook', 4: 'phone' };
const closed = { id: '', at: -Infinity };
let lateT = 0;

// ---------- Mobile: Wisch-Tour ----------
// Reihenfolge der Tour. Die Lampe ist kein Inhalt, sie hat oben einen eigenen Button.
const TOUR = ['monitor', 'macbook', 'phone', 'sketchbook', 'card', 'notes'];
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
function onSwipeStart(e) {
  if (focused === objects.notes || guestbook.drawing) { swipe = null; return; } // Striche und gezogene Zettel sind keine Gesten
  swipe = { x: e.clientX, y: e.clientY, t: performance.now(), onCanvas: e.currentTarget === canvas };
}
function onSwipeEnd(e) {
  if (!swipe || drag || pageDrag.claimed) { swipe = null; return; }
  const dx = e.clientX - swipe.x;
  const dy = e.clientY - swipe.y;
  const fast = performance.now() - swipe.t < 600;
  const onCanvas = swipe.onCanvas;
  const swipe0y = swipe.y;
  const spinMoved = spin.drag?.moved > 6 && Math.abs(dx) > Math.abs(dy); // Karte drehen ist kein Zurück
  swipe = null;
  // Handy: in der Nahansicht nach oben wischen = zurück zum Tisch (wie die Home-Geste am iPhone).
  // Nicht vom untersten Rand aus, dort gehört die Geste dem System.
  if (focused && isMobileLayout() && onCanvas && fast && dy < -70 && Math.abs(dy) > Math.abs(dx) * 1.3 && swipe0y < innerHeight - 40 && !spinMoved) {
    swiped = true;
    setTimeout(() => { swiped = false; }, 0);
    return back();
  }
  // Handy: kein Wischen zwischen Objekten mehr – zurück zum Tisch und den nächsten antippen
}
// Im offenen Skizzenbuch folgt die Seite dem Finger (auch am Desktop mit der Maus)
const pageDrag = createPageDrag({
  canvas, camera, book: objects.sketchbook.userData, turn: turnPage,
  active: () => focused === objects.sketchbook && !drag,
  onDragged: () => { swiped = true; setTimeout(() => { swiped = false; }, 0); hintTouched('sketchbook'); },
});
canvas.addEventListener('pointerdown', onSwipeStart);
canvas.addEventListener('pointerup', onSwipeEnd);


// ---------- Fokus-Leiste + Info-Panel (nur auf Wunsch) ----------
// Der Inhalt steht auf dem Objekt selbst. Die Leiste unten bleibt schmal; «i» öffnet Zusatztext.
const bar = $('#focusbar');
function toggleInfo(force) {
  const show = force ?? !panel.classList.contains('open');
  panel.classList.toggle('open', show);
  panel.classList.add('full');
  panel.setAttribute('aria-hidden', String(!show));
  $('#fb-info').setAttribute('aria-expanded', String(show));
  if (show) panel.focus({ preventScroll: true });
}
const setSheet = () => {}; // früher: Vorschau/Voll – nicht mehr nötig
$('#sheet-handle').addEventListener('click', () => toggleInfo(false));
$('#fb-info').addEventListener('click', () => toggleInfo());
$('#fb-close').addEventListener('click', () => back());
bar.addEventListener('click', (e) => {
  const t = e.target.closest('[data-step]');
  if (t) step(Number(t.dataset.step));
  const d = e.target.closest('[data-go]');
  if (d) activate(byId(d.dataset.go));
});
function updateBar(id) {
  const i = TOUR.indexOf(id);
  $('#fb-title').textContent = SECTIONS[id].label;
  $('#fb-dots').innerHTML = TOUR.map((t, k) => `<button type="button" class="dot" data-go="${t}" aria-label="${SECTIONS[t].label}"${k === i ? ' aria-current="true"' : ''}></button>`).join('');
  $('#fb-next').disabled = i === TOUR.length - 1;
  updateSub();
}
function updateSub() {
  let sub = '';
  if (focused === objects.sketchbook) {
    const { label, n, book, books } = objects.sketchbook.userData.pageInfo();
    const pages = isMobileLayout() ? label.replace(/^Seiten? /, 'S. ') : `${label} / ${n}`; // Handy: schmale Leiste
    sub = `${books > 1 ? `Buch ${book + 1}/${books} · ` : ''}${pages}`;
  } else if (focused === objects.phone) sub = 'Wischen und Apps antippen';
  else if (focused === objects.monitor) sub = objects.monitor.userData.tabInfo().hint;
  else if (focused === objects.macbook) sub = 'Fenster ziehen, Dock antippen';
  else if (focused === objects.notewall) sub = `${guestbook.count} ${guestbook.count === 1 ? 'Notiz' : 'Notizen'}`;
  if ($('#fb-sub').textContent !== sub) $('#fb-sub').textContent = sub; // gleicher Text neu gesetzt würde einen laufenden Klick darauf schlucken
  // Monitor: Zeile ist ein Knopf zum Tab-Wechsel (auf dem Handy sind die Tabs zu klein zum Antippen)
  $('#fb-sub').classList.toggle('tabs', focused === objects.monitor);
  for (const [k, v] of [['role', 'button'], ['tabindex', '0']]) if (focused === objects.monitor) $('#fb-sub').setAttribute(k, v); else $('#fb-sub').removeAttribute(k);
  if (focused !== objects.monitor) canvas.style.cursor = '';
}

// ---------- Browser-Zurück ----------
// Jede Nahansicht ist ein Eintrag im Verlauf: «Zurück» im Browser (oder die Wischgeste am Handy) führt
// zum Tisch statt von der Seite weg, «Vorwärts» öffnet die Nahansicht wieder.
let skipPop = 0; // popstate, das wir mit history.back() selbst ausgelöst haben
if (history.state?.focus) history.replaceState(null, ''); // nach Neuladen startet man am Tisch
function histEnter(id) {
  if (skipPop) return; // ein eigenes Zurück ist noch unterwegs: der Eintrag entsteht, wenn es ankommt
  if (history.state?.focus) history.replaceState({ focus: id }, '');
  else history.pushState({ focus: id }, '');
}
let popGuard = 0;
function histLeave() {
  if (!history.state?.focus || skipPop) return;
  skipPop++;
  history.back();
  // Wurde in einer eingebetteten Website (Monitor) geklickt, geht dieses Zurück nur im iframe einen Schritt
  // zurück und hier kommt kein popstate an. Dann den Eintrag von Hand entwerten, sonst zählt der Verlauf falsch.
  clearTimeout(popGuard);
  popGuard = setTimeout(() => {
    if (!skipPop) return;
    skipPop = 0;
    if (focused) history.replaceState({ focus: focused.userData.id }, '');
    else if (history.state?.focus) history.replaceState(null, '');
  }, 600);
}
addEventListener('popstate', (e) => {
  films.skip();
  if (skipPop) {
    skipPop--;
    clearTimeout(popGuard);
    if (focused) history.pushState({ focus: focused.userData.id }, ''); // inzwischen wurde etwas Neues geöffnet
    return;
  }
  const target = e.state?.focus && objects[e.state.focus];
  if ($('#contact').open) $('#contact').close();
  toggleWeatherCard(false);
  if (target) activate(target);
  else back();
});

// ---------- Fokus / Panel ----------
async function activate(obj) {
  const id = obj.userData.id;
  opening.skip();
  if (id === 'lamp') return toggleLamp();
  // Handy: keine Karte über der Szene, das Fenster öffnet/schliesst direkt den Vorhang (Wetter gibt es oben im Knopf)
  if (id === 'window') return isMobileLayout() ? animateCurtain(objects.window.userData.getCurtain() > 0.5 ? 0 : 1) : toggleWeatherCard();
  if (id === 'cat') return obj.userData.pet();
  if (focused === obj) return id === 'card' ? spin.flip() && pop('flip', { at: obj, up: 0.1, text: 'WUSCH', near: true }) : undefined; // Antippen oder Enter wendet die Karte
  stopPulse();
  pageDrag.drop();
  focused = obj;
  if (id === 'sketchbook' && !canHover) rig.setParallax(0, 0); // Rest vom Antippen löschen
  histEnter(id);
  guestbook.setFocus(id);
  quest.emit('open', { id }); // erst nach focused: öffnet man gerade das Handy, braucht es keinen Hinweis
  setHover(null);
  label.classList.remove('show');
  document.body.classList.add('is-focused');
  document.body.dataset.focus = obj.userData.id; // z. B. Handy: eigener Home-Balken statt «nach oben wischen»
  hint.textContent = SECTIONS[id].label;
  nav.querySelectorAll('button').forEach((b) => b.setAttribute('aria-current', b.dataset.id === id ? 'true' : 'false'));
  const s = SECTIONS[id];
  panelBody.innerHTML = `
    <h2 id="panel-title">${s.title}</h2>
    <p class="teaser">${s.teaser}</p>
    <div class="panel-full">${s.html}</div>`;
  toggleInfo(false);
  updateBar(id);
  bar.hidden = false;
  if (id === 'card') spin.open();
  if (ghint.key) ghint.hide();
  const flight = rig.fly(closeup(obj));
  chair.reset(); // die Fahrt dreht vom jetzigen Blick auf dem kurzen Weg zurück, danach sitzt man wieder vor dem Tisch
  await flight;
  showHint(obj);
  if (id === 'sketchbook' && focused === obj) checkClue();
}

async function back() {
  if (!focused) return;
  pageDrag.drop();
  Object.assign(closed, { id: focused.userData.id, at: performance.now() });
  focused = null;
  histLeave();
  guestbook.setFocus(null);
  lookAt(null);
  toggleInfo(false);
  bar.hidden = true;
  ghint.hide();
  lookMode.reset(); // zurück am Tisch: Blick wieder nach vorn (Gyro nimmt die aktuelle Haltung als Mitte)
  document.body.classList.remove('is-focused');
  delete document.body.dataset.focus;
  hint.textContent = 'Klick auf einen Gegenstand auf dem Tisch';
  nav.querySelectorAll('button').forEach((b) => b.setAttribute('aria-current', 'false'));
  await rig.fly(overview(), 0.9);
}

$('#panel-back').addEventListener('click', () => toggleInfo(false));
$('#home-btn').addEventListener('click', () => (focused ? back() : chair.home()));
addEventListener('keydown', (e) => {
  // Beim Tippen im Kontaktformular keine Tastenkürzel (Escape schliesst dort nur den Dialog)
  if ($('#contact').open || e.target.closest?.('input, textarea')) return;
  if (e.key === 'Escape' && hope.holding) return hope.putBack();
  if (e.key === 'Escape' && !card.hidden) return toggleWeatherCard(false), back();
  if (party < 12 && chair.key(e)) return; // party: das «a» am Ende des Konami-Codes dreht nicht
  if (e.key === 'Escape') back();
  if (pageDrag.busy) { if (e.key.startsWith('Page')) e.preventDefault(); return; } // Seite ist gerade in der Hand
  if (focused === objects.sketchbook && (e.key === 'PageDown' || e.key === 'PageUp')) { e.preventDefault(); flipPage(e.key === 'PageDown' ? 1 : -1); }
  if (e.key === 'ArrowRight') step(1);
  if (e.key === 'ArrowLeft') step(-1);
});
$('#light-btn').addEventListener('click', () => toggleLamp());

// ---------- Lampe & Visitenkarte ----------
let lampOn = true;
const lamp = createLamp({ object: objects.lamp, light: lampLight, isOn: () => lampOn, turnOn: () => toggleLamp(false) });
function toggleLamp(press = true) {
  if (press) lamp.press();
  setLamp(!lampOn);
  if (press) pop('click', { at: objects.lamp, up: 0.24, text: lampOn ? 'KLICK' : 'KLACK' });
  if (!vanish.pending) quest.emit('lamp', { on: lampOn }); // nur der Besucher zählt, nicht die Automatik bei Tag
}
function setLamp(on) {
  lampOn = on;
  hope.showPaws(running(quest.stage) && !on); // Katzenminze leuchtet nur im Dunkeln
  $('#light-btn').setAttribute('aria-pressed', String(lampOn));
  objects.phone.userData.setLamp?.(on);
  const cap = objects.lamp.getObjectByName('cap');
  if (cap?.material?.emissive) {
    cap.material.emissiveIntensity = lampOn ? 0.8 : 0.05;
    cap.userData.base = cap.material.emissiveIntensity;
  }
  lamp.sync();
  updateLighting();
}

// ---------- Live-Wetter, Tageszeit & Licht ----------
// Fenster-Licht (Tageslicht von hinten links), Stärke je nach Tageszeit, Bewölkung und Vorhang
const windowLight = new THREE.DirectionalLight('#cfe3ff', 0);
windowLight.position.set(-0.5, 1.2, -0.7);
windowLight.target.position.set(0.1, 0, 0.3);
windowLight.name = 'window-light'; // room-detail.js liest Farbe und Stärke für das gebackene Tageslicht
scene.add(windowLight, windowLight.target);
let weather = fallbackWeather();

// Bildschirme als Lichtquellen (für die dunkle Szene bei ausgeschalteter Lampe)
const screenLights = [
  ['monitor', '#bfd0ff', 1.1, 2.6, [0, 0.5, 0.3]],
  ['macbook', '#9fd8ff', 0.35, 1.1, [0, 0.14, 0.04]],
  ['phone', '#ffb3a6', 0.07, 0.6, [0, 0.06, 0]],
].map(([id, color, power, dist, p]) => {
  const l = new THREE.PointLight(color, 0, dist, 1.6);
  l.position.set(...p);
  l.userData.power = power;
  objects[id].add(l);
  return l;
});

// Mondstrahl durchs Fenster: Lichtschacht aus halbtransparenten Flächen, hängt am Fenster
const moonBeam = (() => {
  // Öffnung des Fensters (Blender-Fenster: Rundbogen; gecodetes Fenster: Rechteck)
  const o = objects.window.userData.opening ?? { cx: 0, y0: 0.02, y1: 0.62, halfW: 0.45, z: 0.03 };
  const w = o.halfW * 2 * 0.94;
  const h = o.y1 - o.y0;
  const end = new THREE.Vector3(0.42, -0.62, 1.25).multiplyScalar(Math.max(1, h / 0.62) * 0.95); // Richtung und Länge des Strahls
  // Weiche Lichtschächte: mehrere übereinander liegende, fast durchsichtige Schichten vom Fenster in den Raum.
  // Jede Schicht ist zum Rand hin weich, wird mit der Entfernung schwächer und hat langsam ziehenden Dunst.
  const K = 16;
  const pos = [];
  const uvs = [];
  const wgt = [];
  const idx = [];
  for (let k = 0; k < K; k++) {
    const f = (k + 0.5) / K;
    const y = o.y0 + f * h;
    // oben im Bogen ist die Öffnung schmaler
    const half = (w / 2) * (y > (o.archY ?? 1e9) ? Math.sqrt(Math.max(0.05, 1 - ((y - o.archY) / o.halfW) ** 2)) : 1);
    const i0 = pos.length / 3;
    pos.push(-half, y, 0, half, y, 0, -half + end.x, y + end.y, end.z, half + end.x, y + end.y, end.z);
    uvs.push(0, 1, 1, 1, 0, 0, 1, 0);
    const wk = Math.sin(Math.PI * f) * 0.75 + 0.25;
    wgt.push(wk, k * 1.37, wk, k * 1.37, wk, k * 1.37, wk, k * 1.37);
    idx.push(i0, i0 + 2, i0 + 1, i0 + 1, i0 + 2, i0 + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aLayer', new THREE.Float32BufferAttribute(wgt, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const uni = { uColor: { value: new THREE.Color('#a9c0ff') }, uOpacity: { value: 0 }, uTime: { value: 0 } };
  const shaft = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms: uni,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: `
      attribute vec2 aLayer;
      varying vec2 vUv;
      varying vec2 vLayer;
      varying float vFacing;
      void main() {
        vUv = uv; vLayer = aLayer;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        // flach von der Seite gesehen würde eine Schicht als Strich erscheinen → dort ausblenden
        vFacing = abs(dot(normalize(normalMatrix * normal), normalize(mv.xyz)));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity, uTime;
      varying vec2 vUv;
      varying vec2 vLayer;
      varying float vFacing;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      void main() {
        float side = smoothstep(0.0, 0.32, vUv.x) * (1.0 - smoothstep(0.68, 1.0, vUv.x)); // weiche Ränder
        float along = pow(max(vUv.y, 0.0001), 1.6) * (1.0 - smoothstep(0.94, 1.0, vUv.y)); // pow(0) ist undefiniert → schwarze Linie am Ende             // wird in den Raum hinein schwächer
        // breite Bahnen (Sprossen, Vorhangfalten) plus langsam ziehender Dunst
        float bands = 0.55 + 0.45 * noise(vec2(vUv.x * 5.0 + vLayer.y * 0.15, vLayer.y));
        float haze = 0.6 + 0.4 * noise(vec2(vUv.x * 2.5 + vLayer.y, vUv.y * 3.0 - uTime * 0.04));
        gl_FragColor = vec4(uColor, side * along * bands * haze * vLayer.x * smoothstep(0.03, 0.3, vFacing) * uOpacity);
      }`,
  }));
  shaft.raycast = () => {};
  shaft.userData.fx = true;
  shaft.frustumCulled = false;
  const grp = new THREE.Group();
  grp.add(shaft);
  grp.position.set(o.cx, 0, o.z + 0.03);
  grp.visible = false;
  objects.window.add(grp);
  // gleiche Schnittstelle wie vorher: mat.color und mat.opacity
  const mat = { color: uni.uColor.value, get opacity() { return uni.uOpacity.value; }, set opacity(v) { uni.uOpacity.value = v * 0.55; } };
  const y0 = o.y0;
  // Staub im Lichtstrahl: langsam schwebende Punkte, nur im Strahl sichtbar
  const N = 260;
  const dpos = new Float32Array(N * 3);
  const seed = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const t = Math.random();
    dpos[i * 3] = (Math.random() - 0.5) * w * 0.9 + end.x * t;
    dpos[i * 3 + 1] = y0 + 0.05 + Math.random() * (h - 0.1) + end.y * t;
    dpos[i * 3 + 2] = end.z * t;
    seed[i] = Math.random() * 100;
  }
  const dgeo = new THREE.BufferGeometry();
  dgeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  const base = dpos.slice();
  const dotC = document.createElement('canvas');
  dotC.width = dotC.height = 32;
  const dc = dotC.getContext('2d');
  const rg = dc.createRadialGradient(16, 16, 0, 16, 16, 16);
  rg.addColorStop(0, 'rgba(255,255,255,1)');
  rg.addColorStop(1, 'rgba(255,255,255,0)');
  dc.fillStyle = rg;
  dc.fillRect(0, 0, 32, 32);
  const dmat = new THREE.PointsMaterial({ size: 0.006, map: new THREE.CanvasTexture(dotC), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, color: '#fff2dc' });
  const dust = new THREE.Points(dgeo, dmat);
  dust.raycast = () => {};
  grp.add(dust);
  const tick = (t) => {
    if (!grp.visible) return;
    uni.uTime.value = t;
    const a = dgeo.attributes.position.array;
    for (let i = 0; i < N; i++) {
      const s0 = seed[i];
      a[i * 3] = base[i * 3] + Math.sin(t * 0.13 + s0) * 0.03;
      a[i * 3 + 1] = base[i * 3 + 1] + Math.sin(t * 0.09 + s0 * 1.7) * 0.025;
      a[i * 3 + 2] = base[i * 3 + 2] + Math.cos(t * 0.11 + s0 * 0.6) * 0.03;
    }
    dgeo.attributes.position.needsUpdate = true;
  };
  return { grp, mat, dmat, tick, shaft };
})();
let warming = true;
const look = createLook({ scene, renderer, quality, env, sun, lampLight, objects, beam: moonBeam, depthFx, grade, lite });

const C = (h) => new THREE.Color(h);
const PAL = {
  hemiNight: C('#56618a'), hemiDusk: C('#e0a27a'), hemiDay: C('#fff1dc'),
  winNight: C('#6d7fb8'), winDusk: C('#ff9a55'), winDay: C('#d8ebff'), winGrey: C('#d9dde2'),
  bgBlack: C('#020203'),
  bgNight: C('#0b1020'), bgDusk: C('#4a2e22'), bgDay: C('#a88a6e'), // A tagsüber/abends, C nachts
  sunDay: C('#ffe6c4'), sunDusk: C('#ff8a45'),
  rayNight: C('#a9c0ff'), rayDusk: C('#ffab66'), rayDay: C('#fff0d6'),
};
const tmp = new THREE.Color();
function tone(night, duskC, day, d, k) {
  return tmp.copy(night).lerp(duskC, Math.max(k, d)).lerp(day, d).clone();
}

let lampBase = 0;
// Ein Ort für alles Licht: Tageszeit (Zürich) + Bewölkung + Vorhang + Schreibtischlampe
function updateLighting() {
  const d = daylight(weather);
  const k = dusk(weather) * (1 - (weather.cloud ?? 0.5) * 0.6);
  const grey = Math.min(1, (weather.cloud ?? 0.5) * 0.8);
  const curtain = 0.2 + 0.8 * objects.window.userData.getCurtain();

  hemi.color.copy(tone(PAL.hemiNight, PAL.hemiDusk, PAL.hemiDay, d, k));
  // Stimmung: eher dunkel und warm, das Licht kommt vom Fenster und von der Lampe
  hemi.intensity = 0.1 + d * 0.55 * (1 - grey * 0.25) * (0.6 + 0.4 * curtain) + 0.12 * lamp.k;
  sun.color.copy(tone(PAL.winNight, PAL.sunDusk, PAL.sunDay, d, k));
  sun.intensity = (d * 1.6 * (1 - grey * 0.7) + k * 1.4) * curtain;
  windowLight.color.copy(d > 0.6 && grey > 0.5 ? PAL.winGrey : tone(PAL.winNight, PAL.winDusk, PAL.winDay, d, k));
  windowLight.intensity = (0.15 + d * 1.5 + k * 0.8) * (1 - grey * 0.45) * curtain;
  // Nachts ist die Lampe die Hauptlichtquelle
  lampBase = (1.0 + (1 - d) * 1.0) * lamp.k; // k = Helligkeit 0…1 (Überblenden, Dimmen)
  lampLight.intensity = lampBase * hope.lamp;
  scene.background.copy(tone(PAL.bgNight, PAL.bgDusk, PAL.bgDay, d * 0.8, k * 0.6));

  // Dunkelheit: Nacht und Lampe aus. Dann leuchten nur noch Bildschirme, Tastaturen und der Mond.
  const night = Math.min(1, Math.max(0, 1 - d * 1.8));
  const dark = night * (1 - lamp.k);
  hemi.intensity *= 1 - 0.9 * dark;
  sun.intensity *= 1 - 0.95 * dark;
  scene.background.lerp(PAL.bgBlack, dark);
  for (const l of screenLights) l.intensity = l.userData.power * night * (1 - 0.75 * lamp.k);
  for (const id of ['keyboard', 'macbook']) {
    const keys = objects[id].getObjectByName('keys');
    if (keys) keys.material.emissiveIntensity = night * (1.4 - 1.15 * lamp.k);
  }
  objects.cat.userData.setDark?.(dark);
  // Mondstrahl: nur nachts, breiter je weiter der Vorhang offen ist, bei Wolken schwächer
  const open = objects.window.userData.getCurtain();
  // Vorhang zu = kein Strahl; vorher blieb ein Rest sichtbar und schien durch den Stoff
  // Lichtstrahlen durchs Fenster: tagsüber warm-weiss, in der Dämmerung orange, nachts Mondlicht.
  // Bei Wolken schwächer (diffuses Licht wirft kaum Strahlen), Vorhang zu = kein Strahl.
  const sunRay = (d * 0.09 * (1 - grey * 0.85) + k * 0.2) * open;
  const moonRay = night * 0.14 * open * (1 - 0.55 * lamp.k) * (1 - grey * 0.4);
  moonBeam.grp.visible = sunRay + moonRay > 0.004 && open > 0.02;
  moonBeam.grp.scale.x = 0.2 + 0.8 * open;
  moonBeam.mat.color.copy(tone(PAL.rayNight, PAL.rayDusk, PAL.rayDay, d, k));
  moonBeam.mat.opacity = sunRay + moonRay;
  moonBeam.dmat.opacity = Math.min(0.8, (sunRay + moonRay) * 5);
  windowLight.intensity += dark * 0.55 * (0.15 + 0.85 * open) * (1 - grey * 0.4);
  scene.fog.color.copy(scene.background);
  look.light({ day: d * (1 - grey * 0.4), dusk: k, lamp: lamp.k, curtain: open });
}

// ---------- Wetter-Karte (statt Panel; das Fenster ist kein Tour-Punkt) ----------
const card = $('#weather-card');
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function renderWeatherCard() {
  const w = weather;
  const open = objects.window.userData.getCurtain() > 0.5;
  const rows = w.ok
    ? `<p class="wc-temp">${w.temp}°<span>${esc(w.text)}</span></p>
       <p class="wc-meta">Gefühlt ${w.feels}° · Wind ${w.wind} km/h · Bewölkung ${Math.round(w.cloud * 100)} %</p>
       <p class="wc-meta">☀ ${esc(w.sunriseText)} – ${esc(w.sunsetText)}</p>`
    : '<p class="wc-meta">Gerade keine Live-Daten – Himmel und Licht folgen der Zürcher Uhrzeit.</p>';
  card.innerHTML = `
    <button type="button" class="wc-close" aria-label="Schliessen">×</button>
    <p class="wc-place">📍 Zürich</p>
    ${rows}
    <button type="button" class="wc-curtain">${open ? 'Vorhang schliessen' : 'Vorhang öffnen'}</button>
    <p class="credit">Wetterdaten: <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo.com</a> (CC BY 4.0)</p>`;
}
function toggleWeatherCard(force) {
  const show = force ?? card.hidden;
  if (show) renderWeatherCard();
  card.hidden = !show;
}
card.addEventListener('click', (e) => {
  if (e.target.closest('.wc-close')) toggleWeatherCard(false);
  if (e.target.closest('.wc-curtain')) {
    animateCurtain(objects.window.userData.getCurtain() > 0.5 ? 0 : 1);
    setTimeout(renderWeatherCard, 650);
  }
});
$('#weather-btn').addEventListener('click', () => toggleWeatherCard());
function updateWeatherChip() {
  $('#weather-btn').textContent = weather.ok ? `📍 Zürich ${weather.temp}°` : '📍 Zürich';
}

async function loadWeather() {
  try {
    weather = await fetchWeather();
  } catch {
    weather = fallbackWeather();
  }
  applyWeather();
}
function applyWeather() {
  objects.window.userData.setWeather(weather);
  objects.phone.userData.setWeather(weather);
  fakeIos.setWeather(weather);
  updateLighting();
  updateWeatherChip();
  if (!card.hidden) renderWeatherCard();
}
// Testen / Screenshots: ?zeit=19:30 simuliert eine Uhrzeit in Zürich
const testTime = new URLSearchParams(location.search).get('zeit');
function setTime(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  weather = { ...weather, minutes: h * 60 + (m || 0), fetchedAt: Date.now() };
  applyWeather();
}
if (testTime) setTime(testTime); else applyWeather();
setLamp(daylight(weather) < 0.5); // tagsüber Lampe aus, abends an
loadWeather().then(() => {
  if (!testTime) return;
  setTime(testTime);
  setLamp(daylight(weather) < 0.5);
});
setInterval(loadWeather, 15 * 60 * 1000);
setInterval(updateLighting, 60 * 1000);

// ---------- Visitenkarte: mit Schwung drehen, antippen wendet (src/card-motion.js) ----------
const spin = createCardMotion({
  canvas,
  camera,
  object: objects.card,
  isFocused: () => focused === objects.card,
  isHovered: () => hovered === objects.card,
  onDragEnd: () => { swiped = true; setTimeout(() => { swiped = false; }, 0); hintTouched('card'); },
});

// ---------- Kleine Reaktionen auf dem Tisch: Tasse, Maus, Tastatur, Pflanze, Stifte, Hopes Blick (src/desk-life.js) ----------
const deskLife = createDeskLife({
  canvas, camera, objects, interactive, desk, lite,
  isFree: () => !focused && !rig.busy && !drag && !hope.holding,
  catHome: () => hope.state === 'home',
  onTap: (obj, p) => {
    if (obj === objects.mug) pop('puff', { at: obj, up: 0.15, text: 'SCHLÜRF' });
    else if (obj === objects.plant) pop('puff', { at: p, text: 'RASCHEL' });
    else pop('click', { at: p, up: 0.03, text: obj === objects.keyboard ? 'TIPP' : 'KLICK' });
  },
});

// ---------- Handy: ein Gegenstand leuchtet, damit klar ist, was man antippen kann ----------
// Ein warmer Lichtfleck flach auf dem Tisch unter dem Objekt (wie ein Spot), atmet ruhig.
// Pro Besuch ein zufälliger Gegenstand; nach dem ersten Antippen ist die Einladung erledigt.
const GLOW_IDS = ['monitor', 'macbook', 'phone', 'sketchbook', 'card'];
const glowTex = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,220,160,1)');
  r.addColorStop(0.45, 'rgba(255,200,130,.55)');
  r.addColorStop(1, 'rgba(255,190,120,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
})();
const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
  map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0,
  polygonOffset: true, polygonOffsetFactor: -2,
}));
glow.rotation.x = -Math.PI / 2;
glow.renderOrder = 5;
glow.visible = false;
scene.add(glow);
let glowObj = null;
let glowDone = false;
let glowT = 0;
function stopPulse() { glowDone = true; glow.visible = false; } // erstes Antippen: Einladung vorbei
function updatePulse(dt) {
  const show = !glowDone && !focused && !films.moving && !hope.holding && !lookMode.gliding && !gazeCut && !opening.active && isMobileLayout() && !rig.busy && !motionPending;
  if (!show) { glow.visible = false; overviewHint(null); if (ghint.key === 'look') ghint.hide(); return; }
  // Zuerst zeigen, wie man sich umschaut, danach «Antippen» beim leuchtenden Gegenstand
  if (!lookHintDone) {
    lookHintT += dt;
    const gyro = lookMode.mode === 'gyro';
    if (ghint.key !== 'look') ghint.show('look', gyro ? 'tilt' : 'swipe', gyro ? 'Handy drehen zum Umschauen' : 'Wischen zum Umschauen', atScreen(0.5, 0.42));
    if (lookHintT > 4.5) { lookHintDone = true; ghint.hide(); }
  }
  if (!glowObj) glowObj = byId(GLOW_IDS[Math.floor(Math.random() * GLOW_IDS.length)]);
  if (!glowObj) return;
  if (lookHintDone) overviewHint(glowObj);
  const { center, size } = focusInfo(glowObj);
  const s = Math.max(size.x, size.z) * 2.2;
  glow.position.set(center.x, 0.004, center.z);
  glow.scale.set(s, s, 1);
  glowT += dt;
  glow.material.opacity = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(glowT * 2.2)); // ruhiges Atmen
  glow.visible = true;
}

// ---------- Gesten-Hinweise: zeigen neben dem Objekt, was man tun kann ----------
// Einmal pro Objekt und Besuch; verschwindet, sobald man das Objekt berührt.
const ghint = createGestureHint();
const touchWord = canHover ? 'Ziehen' : 'Wischen';
const tapWord = canHover ? 'anklicken' : 'antippen';
const hintDone = new Set();
const atScreen = (fx, fy) => () => ({ x: innerWidth * fx, y: innerHeight * fy });
const nearEl = (sel, dy) => () => {
  const r = $(sel)?.getBoundingClientRect();
  return r && r.width ? { x: r.left + r.width / 2, y: r.top + dy } : null;
};
const HINTS = {
  card: () => ['swipe', `${touchWord} zum Drehen`, atScreen(0.5, 0.7)],
  sketchbook: () => ['swipe', `${touchWord}: weiter`, atScreen(0.5, 0.76)],
  // Handy: kein eigener Hinweis, der Sperrbildschirm zeigt «nach oben wischen» (src/fake-ios.js)
  macbook: () => ['drag', 'Fenster ziehen', atScreen(0.5, isMobileLayout() ? 0.4 : 0.45)],
  // Handy: Tabs sind zu klein, gewechselt wird über die Zeile in der Leiste unten
  notes: () => ['drag', canHover ? 'Ziehen zum Zeichnen' : 'Mit dem Finger zeichnen', atScreen(0.5, 0.42)],
  notewall: () => ['drag', 'Ziehen: Zettel umhängen', guestbook.wallHint],
  monitor: () => (isMobileLayout() ? ['tap', 'Tab wechseln', nearEl('#fb-sub', -54)] : ['tap', `Tab ${tapWord}`, atScreen(0.5, 0.3)]),
};
function showHint(obj) {
  const id = obj.userData.id;
  if (hintDone.has(id) || !HINTS[id] || focused !== obj || (id === 'monitor' && arcade.live)) return;
  const [kind, label, anchor] = HINTS[id]();
  ghint.show(id, kind, label, anchor);
}
function hintTouched(id) {
  hintDone.add(id);
  if (ghint.key === id) ghint.hide();
}
// Erste Berührung in der Nahansicht (auch auf dem HTML-macOS oder der Website) = Hinweis erledigt
addEventListener('pointerdown', (e) => {
  if (!focused || e.target.closest?.('#focusbar')) return;
  if (ghint.key === focused.userData.id) setTimeout(() => hintTouched(focused?.userData.id), 400);
}, true);
// Handy, Nahansicht: Nach ein paar Sekunden ohne Berührung macht der Punkt die Geste nochmals still vor
// (ohne Text). Jede Berührung beendet das; so bleibt es eine leise Einladung und kein Tutorial.
let idleT = 0;
const nudges = new Map(); // höchstens zweimal pro Objekt: in eingebetteten Seiten sieht man Berührungen nicht
function nudge(dt) {
  if ((canHover && !isMobileLayout()) || arcade.running) return;
  if (ghint.touching || !focused || rig.busy) { idleT = 0; if (ghint.key === 'nudge') ghint.hide(); return; }
  idleT += dt;
  const id = focused.userData.id;
  if (idleT < 7 || ghint.key || !HINTS[id] || panel.classList.contains('open') || (nudges.get(id) ?? 0) >= 2) return;
  nudges.set(id, (nudges.get(id) ?? 0) + 1);
  const [kind, , anchor] = HINTS[id]();
  ghint.show('nudge', kind, '', anchor);
  setTimeout(() => { if (ghint.key === 'nudge') { ghint.hide(); idleT = -10; } }, 4200); // danach länger Ruhe
}
// Übersicht am Handy: beim leuchtenden Gegenstand «Antippen»
function overviewHint(obj) {
  if (!obj) { if (ghint.key === 'overview') ghint.hide(); return; }
  if (ghint.key === 'overview') return;
  ghint.show('overview', 'tap', 'Antippen', () => {
    const { center, size } = focusInfo(obj);
    const p = center.clone().setY(center.y + size.y * 0.6).project(camera);
    return p.z < 1 ? { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight } : null;
  });
}

// ---------- Handy: Umschauen per Gyro (360°) oder Wischen, mit grossem Umschalter ----------
let lookHintDone = false;
let lookHintT = 0;
const lookToggle = $('#look-toggle');
const lookMode = createLookMode({
  canvas,
  active: () => isMobileLayout() && !focused && !rig.busy, // auch während einer Szene: der Blick folgt dem Handy, zu sehen ist es danach
  onLook: (yaw, pitch) => rig.setFree(yaw, pitch),
  onMode: (m) => {
    lookToggle.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === m)));
    lookHintDone = false; // Hinweis zum neuen Modus kurz zeigen
    lookHintT = 0;
  },
  onDragged: () => { swiped = true; setTimeout(() => { swiped = false; }, 0); lookHintDone = true; },
});
// Ohne Bewegungssensor (Maus, Desktop-Browser) direkt mit Ziehen starten
if (canHover || typeof window.DeviceOrientationEvent === 'undefined') lookMode.setMode('drag');

// iPhone: beim Start fragen, ob der Blick der Handy-Bewegung folgen darf.
// Erlaubt → Handy bewegen; abgelehnt oder «Lieber wischen» → sofort Wischen (wird gemerkt).
const motionAsk = $('#motion-ask');
let motionPending = false;
const LOOK_KEY = 'nk-look';
function closeMotionAsk(mode) {
  motionAsk.hidden = true;
  motionPending = false;
  lookMode.setMode(mode);
  try { localStorage.setItem(LOOK_KEY, mode); } catch { /* privat: egal */ }
}
if (!canHover && lookMode.needsPermission) {
  let saved = null;
  try { saved = localStorage.getItem(LOOK_KEY); } catch { /* privat */ }
  if (saved === 'drag') lookMode.setMode('drag');
  else {
    motionPending = true;
    opening.done.then(() => { // erst nach dem Einstieg, nicht mitten im Kameraflug
      motionAsk.hidden = false;
      motionAsk.querySelector('.motion-yes').focus({ preventScroll: true });
    });
  }
}
motionAsk.querySelector('.motion-yes').addEventListener('click', async () => {
  const r = await lookMode.request();
  closeMotionAsk(r === 'granted' ? 'gyro' : 'drag');
});
motionAsk.querySelector('.motion-no').addEventListener('click', () => closeMotionAsk('drag'));
lookToggle.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-mode]');
  if (b) lookMode.setMode(b.dataset.mode);
});

// ---------- Desktop: Drehstuhl (src/chair.js) ----------
const chair = createChair({
  canvas, rig,
  calm: () => calmMotion.matches,
  usable: () => !isMobileLayout() && !focused && !drag && !rig.busy && !films.active && !opening.active && !hope.holding && !motionPending && !$('#contact').open,
  empty: (x, y) => hope.hover(x, y) === null && !deskLife.over(x, y) && !pickAt(x, y) && !curtainHit(x, y),
  onTurn() { setHover(null); lookAt(null); label.classList.remove('show'); screenCursor.hide(); canvas.style.cursor = ''; },
  onRest() { if (lastMove?.pointerType === 'mouse' && !focused && !films.active) onMove(lastMove); },
  onDragged() { swiped = true; setTimeout(() => { swiped = false; }, 0); },
  hint: { show: () => ghint.show('chair', 'swipe', `${touchWord}, um dich umzudrehen`, atScreen(0.5, 0.3)), hide: () => { if (ghint.key === 'chair') ghint.hide(); } },
});

// ---------- Resize & Loop ----------
// Beim Wechsel über den Breakpoint (Fenster schmal ziehen, Tablet drehen) stellt sich der Tisch um.
let currentLayout = null;
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  composer?.setPixelRatio(renderer.getPixelRatio());
  composer?.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  const name = layoutName();
  document.body.classList.toggle('layout-mobile', name === 'mobile');
  if (name !== currentLayout) {
    if (currentLayout) { films.cut(); chair.reset(); lookMode.sync(); }
    currentLayout = name;
    layouter.apply(name);
    if (decor) decor.desktopOnly.visible = name === 'desktop';
    scene.updateMatrixWorld(true);
    if (name === 'desktop') rig.setSeat(findSeat(scene).pos);
    hope.relayout(); // Versteck im Regal und Pfoten passen sich dem neuen Tisch an
    // Ausblick auf den Blickpunkt dieser Ansicht ausrichten (von dort sieht das Foto unverzerrt aus)
    objects.window.userData.setEye?.(objects.window.worldToLocal(overview().pos));
    if (focused) {
      rig.set(closeup(focused));
      setSheet(name === 'mobile' ? 'peek' : 'full');
    } else rig.set(overview());
  } else if (focused === objects.notewall) rig.set(closeup(focused)); // Brett bleibt über den Knöpfen
}
addEventListener('resize', resize);
resize();

const timer = new THREE.Timer();
let elapsed = 0;
// Beim allerersten Besuch dauert das Übersetzen der Shader Sekunden. Gleichzeitig und im Hintergrund statt im ersten Bild:
// der Ladebildschirm lebt weiter, und Zettel, Wetter und Videos laufen nicht in ihre Zeitgrenze.
let drawable = false;
const firstLook = compileScene({ renderer, scene, camera, target: composer?.readBuffer })
  .then(() => drawInSteps({ scene, draw: () => (composer ? composer.render(0) : renderer.render(scene, camera)) }))
  .catch((err) => console.warn('[start]', err)) // Vorbereitung gescheitert: trotzdem zeigen, nicht im Ladebild hängen bleiben
  .then(() => { drawable = true; });
renderer.setAnimationLoop(() => {
  timer.update(); const dt = Math.min(timer.getDelta(), 0.05);
  elapsed += dt;
  updateQuest(dt);
  hope.tick(dt);
  if (hope.holding && hovered) setHover(null);
  lampLight.intensity = lampBase * hope.lamp;
  layouter.update(dt);
  objects.window.userData.update(dt);
  for (const o of Object.values(objects)) o.userData.tick?.(dt, elapsed, { focused: focused === o, hovered: hovered === o });
  moonBeam.tick(elapsed);
  if (party > 0) {
    party -= dt;
    lampLight.color.setHSL((elapsed * 0.9) % 1, 1, 0.6);
    if (party <= 0) lampLight.color.set('#ffb866');
  }
  if (curtainAnim) {
    curtainAnim.t = Math.min(1, curtainAnim.t + dt * 1.6);
    const k = 1 - Math.pow(1 - curtainAnim.t, 3);
    objects.window.userData.setCurtain(curtainAnim.from + (curtainAnim.to - curtainAnim.from) * k);
    updateLighting();
    if (curtainAnim.t >= 1) curtainAnim = null;
  }
  if (!isMobileLayout()) chair.update(dt);
  rig.update(dt, !focused, isMobileLayout() && focused !== objects.notes); // Zeichnen: kein Schwanken
  films.tick(dt); // legt die Szene über die Übersicht, die im Hintergrund weiterläuft
  guestbook.update(dt);
  updatePulse(dt);
  // Kamera bewegt sich (Orbit, Hover-Gleiten): gezeichneten Zeiger unter der echten Maus halten
  if (screenCursor.visible && lastMouse) {
    pointer.set((lastMouse.clientX / innerWidth) * 2 - 1, -(lastMouse.clientY / innerHeight) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObject(monitorScreen, false)[0];
    if (hit && arcade.live) cursorKind = objects.monitor.userData.hover(hit.uv.x, hit.uv.y) ? 'hand' : 'arrow'; // Knöpfe wechseln auch unter ruhender Maus
    if (hit && !rig.busy && !arcade.hideCursor) screenCursor.show(hit.uv, cursorKind);
    else { screenCursor.hide(); canvas.style.cursor = arcade.hideCursor ? 'none' : focused ? '' : hovered ? HAND : ''; }
  }
  opening.update(dt);
  fakeOs.update(dt, focused === objects.macbook);
  fakeIos.update(dt, focused === objects.phone);
  cables.update(dt);
  liveSite.update(dt, focused === objects.monitor ? objects.monitor.userData.tabInfo().url ?? null : null);
  spin.update(dt);
  if (lamp.update(dt, party > 0)) updateLighting();
  deskLife.update(dt, elapsed);
  lookMode.update(dt);
  nudge(dt);
  ghint.update();
  roomDetail.update(dt);
  pop.hold('zzz', hope.state === 'home' && objects.cat.userData.mood?.() === 'sleep', { at: catHead, up: 0.07 });
  pop.hold('badge', (!films.active || films.id === 1) && running(quest.stage) && !vanish.pending && focused !== objects.phone && fakeIos.questUnread(), { at: objects.phone, offset: PHONE_CORNER });
  pop.update(dt);
  look.update(dt, { focused: !!focused, flying: (rig.busy || films.active) && !chair.moving, opening: opening.close, intro: opening.active, busy: rig.busy || films.active || opening.active || warming });
  if (!drawable) return; // Shader werden noch übersetzt, der Ladebildschirm liegt darüber
  if (composer) composer.render(dt); else renderer.render(scene, camera);
  debugStats();
});
// ?debug: einmal pro Sekunde Bildrate, Zeichenaufrufe, Dreiecke und Texturen (zum Testen am Handy)
let statN = 0;
let statT = performance.now();
const statLine = debugBox ? debugBox.parentNode.insertBefore(Object.assign(document.createElement('pre'), { id: 'debug-stats' }), debugBox) : null;
if (statLine) renderer.info.autoReset = false;
if (statLine) statLine.style.cssText = 'position:fixed;left:6px;top:6px;z-index:99;margin:0;padding:4px 8px;font:11px/1.35 ui-monospace,monospace;color:#fff;background:rgba(0,0,0,.72);border-radius:6px;pointer-events:none';
function debugStats() {
  if (!statLine) return;
  statN++;
  const now = performance.now();
  const r = { ...renderer.info.render }; // über alle Durchgänge des Bildes gezählt (Umriss-Effekt am Desktop)
  renderer.info.reset();
  if (now - statT < 1000) return;
  statLine.textContent = `${Math.round((statN * 1000) / (now - statT))} fps · ${r.calls} Aufrufe · ${Math.round(r.triangles / 1000)}k Dreiecke · ${renderer.info.memory.textures} Texturen · DPR ${renderer.getPixelRatio()}`;
  statN = 0;
  statT = now;
}

// ---------- Loader ----------
// Die Szene steht: vom Bildschirmschoner auf dem MacBook hinaus zum Schreibtisch (src/intro.js)
firstLook.then(() => opening.run());

// Test-Hook für Entwicklung
// Quest: alle Module sind verdrahtet, jetzt den gespeicherten Stand einmal an alle melden
quest.restore();

window.__portfolio = { scene, camera, hope, snapshot, objects, interactive, activate, back, layouter, setTime, animateCurtain, flipPage, deepTap, spin, pick, quest, films, hopeInShot, snapCamera, opening, pop, chair, rig, quality, env, depthFx };
// Bilder während des Vorbereitens zählen nicht für die Qualitätsstufe. __portfolio.warm(objekt) bereitet später Erzeugtes vor.
const warm = (root) => warmUp({ renderer, scene, camera, root, lite, target: composer?.readBuffer });
window.__portfolio.warm = warm;
opening.done.then(() => warm()).then(() => { warming = false; env.useScene(scene, sceneFx()); });
// ?cut=1…5: Zwischenszene ansehen (sobald Ladebildschirm und Startfahrt vorbei sind)
const cut = Number(query.get('cut'));
if (cut) films.preview(cut);
if (import.meta.env.DEV) import('./dev-export.js').then((m) => m.installSceneExport(window.__portfolio));
