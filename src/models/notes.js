// Gästebuch: Zettelstapel mit Stiftehalter (Objekt 'notes'), Notizwand ('notewall') und die Zeichen-Oberfläche.
//
// Datenmodell (gleich wie Server und Admin-Seite): { bg: 0–2, strokes: [{ c: 0–3, w: 0–2, p: [x0, y0, x1, y1, …] }] }
// Koordinaten sind ganze Zahlen 0–255 auf dem quadratischen Zettel, höchstens 80 Striche / 4000 Punkte.
// Gespeichert werden Striche, keine Pixel: klein, und jede Ansicht zeichnet sie in ihrer Grösse neu.
import * as THREE from 'three';
import { loadNotes, sendNote } from '../api.js';
import { createWallTouch } from '../note-drag.js';
import { SLOTS } from '../note-layout.js';
import { tr } from '../i18n.js';
import { sfx, rub } from '../audio/sound.js';

export const INK = ['#1d1d1f', '#1f5fd6', '#d6336c', '#2f9e44'];
export const WIDTHS = [2.5, 5, 10]; // Strichbreite bei 256 px Zettelgrösse
export const PAPER = ['#fff27a', '#ffc4d8', '#b5e8ff'];
export const NOTE_MAX = { strokes: 80, points: 4000, minPoints: 3 };

export const notePoints = (note) => (note.strokes ?? []).reduce((n, s) => n + (Array.isArray(s.p) ? s.p.length / 2 : 0), 0);

// Punkt an einen Strich hängen, nur wenn er sich mindestens `min` Einheiten bewegt hat (dünnt die Punkte aus)
export function addPoint(p, x, y, min = 1.5) {
  x = Math.max(0, Math.min(255, Math.round(x)));
  y = Math.max(0, Math.min(255, Math.round(y)));
  const n = p.length;
  if (n >= 2 && Math.hypot(x - p[n - 2], y - p[n - 1]) < min) return false;
  p.push(x, y);
  return true;
}

// Einen Strich zeichnen; from = ab diesem Punkt (zum Weiterzeichnen während des Ziehens)
export function drawStroke(ctx, s, size, from = 0) {
  const p = s.p;
  if (!Array.isArray(p) || p.length < 2) return;
  const k = size / 256;
  const lw = (WIDTHS[s.w] ?? WIDTHS[1]) * k;
  ctx.strokeStyle = ctx.fillStyle = INK[s.c] ?? INK[0];
  if (p.length === 2) {
    ctx.beginPath();
    ctx.arc((p[0] + 0.5) * k, (p[1] + 0.5) * k, lw / 2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const i0 = Math.max(0, from - 1);
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo((p[i0 * 2] + 0.5) * k, (p[i0 * 2 + 1] + 0.5) * k);
  for (let i = i0 + 1; i < p.length / 2; i++) ctx.lineTo((p[i * 2] + 0.5) * k, (p[i * 2 + 1] + 0.5) * k);
  ctx.stroke();
}

// Ganze Notiz in ein Canvas zeichnen (oben links, size × size)
export function renderNote(ctx, note, size) {
  ctx.save();
  ctx.fillStyle = PAPER[note.bg] ?? PAPER[0];
  ctx.fillRect(0, 0, size, size);
  for (const s of Array.isArray(note.strokes) ? note.strokes : []) drawStroke(ctx, s, size);
  ctx.restore();
}

const S = 0.076; // Kantenlänge eines Zettels (echte Post-it-Grösse)

// ---------- Objekt: Zettelstapel + Stiftehalter ----------
export function createNotes() {
  const g = new THREE.Group();
  const paper = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 });
  // Stapel in den drei Papierfarben, leicht gegeneinander verdreht
  const stack = new THREE.Group();
  stack.position.set(-0.03, 0, 0.004);
  let y = 0;
  for (const [bg, h, r] of [[2, 0.004, 0.06], [1, 0.004, -0.045], [0, 0.005, 0.02]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(S, h, S), paper(PAPER[bg]));
    m.position.y = y + h / 2;
    m.rotation.y = r;
    y += h;
    stack.add(m);
  }
  // Oberster Zettel = Zeichenfläche (Canvas 512 px)
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  // leicht selbstleuchtend, damit die Schrift auch nachts lesbar bleibt (im Fokus heller, siehe tick)
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(S, S), new THREE.MeshStandardMaterial({
    map: tex, roughness: 0.9, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.1,
  }));
  sheet.name = 'sheet';
  sheet.rotation.set(-Math.PI / 2, 0, 0.03);
  sheet.position.y = y + 0.0004;
  stack.add(sheet);
  g.add(stack);

  // Stiftehalter (Becher) mit vier Stiften in den Tintenfarben
  const holder = new THREE.Group();
  holder.position.set(0.048, 0, -0.012);
  const cup = new THREE.Mesh(
    new THREE.LatheGeometry([[0, 0], [0.025, 0], [0.027, 0.002], [0.027, 0.082], [0.0255, 0.082], [0.0245, 0.005], [0, 0.005]].map(([a, b]) => new THREE.Vector2(a, b)), 28),
    new THREE.MeshStandardMaterial({ color: '#34343a', roughness: 0.55, metalness: 0.35, side: THREE.DoubleSide }),
  );
  holder.add(cup);
  const pens = INK.map((c, i) => {
    const a = (i / INK.length) * Math.PI * 2 + 0.5;
    const pivot = new THREE.Group();
    pivot.position.set(Math.cos(a) * 0.011, 0.005, Math.sin(a) * 0.011);
    pivot.rotation.set(Math.sin(a) * 0.13, 0, -Math.cos(a) * 0.13); // nach aussen geneigt
    // Filzstift: Schaft, Fuge, Kappe mit Clip (Ursprung unten)
    const tint = new THREE.Color(c).multiplyScalar(0.75);
    const pen = new THREE.Mesh(
      new THREE.LatheGeometry([[0, 0], [0.0034, 0], [0.0039, 0.0006], [0.0039, 0.0868], [0.0034, 0.0874], [0.0034, 0.0884], [0.0044, 0.089], [0.0044, 0.1275], [0.0038, 0.1296], [0, 0.13]].map(([a, b]) => new THREE.Vector2(a, b)), 24),
      new THREE.MeshStandardMaterial({ color: tint, roughness: 0.38 }),
    );
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.0022, 0.03, 0.0011), pen.material);
    clip.position.set(0, 0.112, 0.0055);
    const hold = new THREE.Mesh(new THREE.BoxGeometry(0.0022, 0.0024, 0.0026), pen.material);
    hold.position.set(0, 0.1258, 0.0044);
    pen.add(clip, hold);
    pen.rotation.y = a * 1.7;
    pivot.add(pen);
    holder.add(pivot);
    return pivot;
  });
  g.add(holder);

  let ink = 0;
  const lift = pens.map(() => 0);
  const plane = new THREE.Plane();
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();

  g.userData.sheet = sheet;
  g.userData.paint = { canvas, ctx, tex };
  g.userData.setInk = (c) => { ink = c; };
  // Ganze Notiz neu zeichnen bzw. nur das neue Stück eines Strichs
  g.userData.render = (note) => { renderNote(ctx, note, 512); tex.needsUpdate = true; };
  g.userData.segment = (stroke, from) => { drawStroke(ctx, stroke, 512, from); tex.needsUpdate = true; };
  // Strahl → Zettel-Koordinaten (0–256). Schnitt mit der Ebene statt mit dem Mesh: Striche über den Rand laufen weiter.
  g.userData.hitSheet = (ray) => {
    sheet.updateWorldMatrix(true, false);
    n.set(0, 0, 1).transformDirection(sheet.matrixWorld);
    plane.setFromNormalAndCoplanarPoint(n, sheet.getWorldPosition(v));
    if (!ray.intersectPlane(plane, v)) return null;
    sheet.worldToLocal(v);
    const x = (v.x / S + 0.5) * 256;
    const y = (0.5 - v.y / S) * 256;
    return { x, y, inside: x > -6 && x < 262 && y > -6 && y < 262 };
  };
  // Kamera schaut leicht von vorne auf den obersten Zettel; Zettel etwas über der Bildmitte (Werkzeugleiste unten)
  g.userData.focusBox = (mobile) => {
    sheet.updateWorldMatrix(true, false);
    const w = S * sheet.getWorldScale(v).x;
    const center = sheet.getWorldPosition(new THREE.Vector3());
    center.z += w * (mobile ? 0.16 : 0.1);
    return { center, size: new THREE.Vector3(w, w, 0.01), fill: 0.62, hFill: 0.5, wFill: 0.86, normal: new THREE.Vector3(0, 1, 0.3).normalize() };
  };
  // Abgezogener Zettel als eigenes Mesh in Weltkoordinaten (mit Kopie des Bildes), für den Flug an die Wand
  g.userData.peel = () => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    c.getContext('2d').drawImage(canvas, 0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(S, S), new THREE.MeshStandardMaterial({
      map: t, roughness: 0.9, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.25, side: THREE.DoubleSide,
    }));
    sheet.updateWorldMatrix(true, false);
    sheet.matrixWorld.decompose(m.position, m.quaternion, m.scale);
    m.position.y += 0.0005;
    m.raycast = () => {};
    m.userData.fx = true;
    return m;
  };
  // Stift der gewählten Farbe hebt sich im Fokus aus dem Becher; der Zettel leuchtet etwas heller
  g.userData.tick = (dt, t, { focused, hovered }) => {
    const k = 1 - Math.exp(-dt * 8);
    pens.forEach((p, i) => {
      lift[i] += ((focused && i === ink ? 1 : 0) - lift[i]) * k;
      p.position.y = 0.005 + lift[i] * 0.045;
    });
    const m = sheet.material;
    const goal = focused ? 0.5 : (sheet.userData.base ?? 0.1) + (hovered ? 0.15 : 0);
    m.emissiveIntensity += (goal - m.emissiveIntensity) * k;
  };
  return g;
}

// Objekt: Notizwand (Korkbrett mit verschiebbaren Zetteln)
export { createNoteWall } from './note-wall.js';

// ---------- Zeichnen, Werkzeugleiste, Speichern, Flug an die Wand ----------
const KEY = 'nk-notes-v1';
const KEEP = 12;
const validNote = (n) => n && Number.isInteger(n.bg) && n.bg >= 0 && n.bg < PAPER.length && Array.isArray(n.strokes);
const loadLocal = () => {
  try {
    const a = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(a) ? a.filter(validNote).slice(0, KEEP) : [];
  } catch { return []; }
};

/**
 * @param {object} o
 * @param {THREE.Object3D} o.notes  Objekt 'notes'
 * @param {THREE.Object3D} o.wall   Objekt 'notewall'
 * @param {THREE.Scene} o.scene
 * @param {THREE.Camera} o.camera
 * @param {HTMLCanvasElement} o.canvas
 * @param {(t: string) => void} o.toast
 * @param {() => void} o.onBack   zurück zum Tisch
 * @param {() => void} o.onWall   Kamera zur Notizwand
 * @param {() => void} o.onWrite  Kamera zum Zettelstapel
 */
export function createGuestbook({ notes, wall, scene, camera, canvas, toast, onBack, onWall, onWrite, onStuck }) {
  let local = loadLocal();
  let approved = [];
  let draft = { bg: 0, strokes: [] };
  let ink = 0;
  let width = 1;
  let open = false;
  let drawing = null;
  let flight = null;
  let cleared = null; // Striche vor «Leeren», damit Rückgängig sie zurückholt
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  // --- Oberfläche ---
  const ui = document.createElement('div');
  ui.className = 'nb';
  ui.hidden = true;
  ui.innerHTML = `
    <div class="nb-top">
      <button type="button" class="nb-btn nb-back" aria-label="${tr('notes.backLabel')}">${tr('notes.back')}</button>
      <strong class="nb-title">${tr('notes.title')}</strong>
      <button type="button" class="nb-btn nb-stick" disabled>${tr('notes.stick')}</button>
    </div>
    <div class="nb-tools" role="toolbar" aria-label="${tr('notes.tools')}">
      <div class="nb-group" role="radiogroup" aria-label="${tr('notes.ink')}">
        ${INK.map((c, i) => `<button type="button" class="nb-ink" data-ink="${i}" role="radio" aria-label="${[tr('notes.black'), tr('notes.blue'), tr('notes.pink'), tr('notes.green')][i]}" style="--c:${c}"></button>`).join('')}
      </div>
      <div class="nb-group" role="radiogroup" aria-label="${tr('notes.width')}">
        ${WIDTHS.map((w, i) => `<button type="button" class="nb-width" data-width="${i}" role="radio" aria-label="${[tr('notes.thin'), tr('notes.medium'), tr('notes.thick')][i]}" style="--d:${[4, 7, 12][i]}px"></button>`).join('')}
      </div>
      <div class="nb-group" role="radiogroup" aria-label="${tr('notes.paper')}">
        ${PAPER.map((c, i) => `<button type="button" class="nb-paper" data-paper="${i}" role="radio" aria-label="${[tr('notes.yellow'), tr('notes.rose'), tr('notes.lightblue')][i]}" style="--c:${c}"></button>`).join('')}
      </div>
      <div class="nb-group">
        <button type="button" class="nb-icon nb-undo" aria-label="${tr('notes.undo')}" title="${tr('notes.undo')}">↶</button>
        <button type="button" class="nb-text nb-clear" title="${tr('notes.clearTitle')}">${tr('notes.clear')}</button>
      </div>
      <button type="button" class="nb-text nb-write-him" data-contact>${tr('story.ui.nachricht')}</button>
    </div>`;
  document.body.append(ui);
  const touch = createWallTouch({ wall, scene, camera, canvas, onWrite });
  const $ = (s) => ui.querySelector(s);

  function refreshUi() {
    ui.querySelectorAll('[data-ink]').forEach((b) => b.setAttribute('aria-checked', String(+b.dataset.ink === ink)));
    ui.querySelectorAll('[data-width]').forEach((b) => b.setAttribute('aria-checked', String(+b.dataset.width === width)));
    ui.querySelectorAll('[data-paper]').forEach((b) => b.setAttribute('aria-checked', String(+b.dataset.paper === draft.bg)));
    ui.style.setProperty('--ink', INK[ink]);
    $('.nb-undo').disabled = !draft.strokes.length && !cleared;
    $('.nb-clear').disabled = !draft.strokes.length;
    $('.nb-stick').disabled = notePoints(draft) < NOTE_MAX.minPoints || !!flight;
  }
  ui.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    if (b.dataset.ink) { ink = +b.dataset.ink; notes.userData.setInk(ink); }
    if (b.dataset.width) width = +b.dataset.width;
    if (b.dataset.paper) { draft.bg = +b.dataset.paper; notes.userData.render(draft); }
    if (b.classList.contains('nb-undo')) undo();
    if (b.classList.contains('nb-clear')) { cleared = draft.strokes; draft.strokes = []; notes.userData.render(draft); }
    if (b.classList.contains('nb-back')) onBack();
    if (b.classList.contains('nb-stick')) stick();
    refreshUi();
  });
  function undo() {
    if (!draft.strokes.length && cleared) { draft.strokes = cleared; cleared = null; } else draft.strokes.pop();
    notes.userData.render(draft);
    refreshUi();
  }
  addEventListener('keydown', (e) => {
    if (open && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
  });

  // --- Wand ---
  function wallList() {
    const ok = new Set(approved.map((a) => a.id));
    const own = local.map((n) => ({ ...n, mark: n.id != null && ok.has(n.id) ? tr('notes.markOk') : tr('notes.markLocal') }));
    const ids = new Set(local.map((n) => n.id).filter((id) => id != null));
    return [...own, ...approved.filter((a) => !ids.has(a.id))].slice(0, SLOTS);
  }
  const refreshWall = (opts) => { touch.cancel(); wall.userData.setNotes(wallList(), opts); touch.refresh(); };
  refreshWall();
  loadNotes().then((list) => {
    if (!list) return;
    approved = list.filter(validNote);
    if (!flight) refreshWall();
  });
  function saveLocal() {
    try { localStorage.setItem(KEY, JSON.stringify(local.slice(0, KEEP))); } catch { /* privat: nur im Speicher */ }
  }

  // --- Zeichnen (Aufrufe kommen aus main.js) ---
  function hit(e) {
    ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    return notes.userData.hitSheet(raycaster.ray);
  }
  function down(e) {
    if (!open) return !flight && touch.down(e);
    if (flight || drawing) return false;
    const h = hit(e);
    if (!h?.inside) return false;
    if (draft.strokes.length >= NOTE_MAX.strokes || notePoints(draft) >= NOTE_MAX.points) {
      toast(tr('notes.full'));
      return true;
    }
    cleared = null;
    const stroke = { c: ink, w: width, p: [] };
    addPoint(stroke.p, h.x, h.y);
    draft.strokes.push(stroke);
    drawing = { id: e.pointerId, stroke, total: notePoints(draft) };
    notes.userData.segment(stroke, 0);
    return true;
  }
  function move(e) {
    touch.move(e);
    if (!drawing || e.pointerId !== drawing.id) return;
    const { stroke } = drawing;
    for (const ev of e.getCoalescedEvents?.() ?? [e]) {
      if (drawing.total >= NOTE_MAX.points) break;
      const h = hit(ev);
      if (!h) continue;
      if (addPoint(stroke.p, h.x, h.y)) {
        drawing.total++;
        rub('pen', Math.hypot(e.movementX, e.movementY) / 14);
        notes.userData.segment(stroke, stroke.p.length / 2 - 1);
      }
    }
  }
  function up(e) {
    if (touch.up(e)) return true;
    if (!drawing || e.pointerId !== drawing.id) return false;
    drawing = null;
    refreshUi();
    return true;
  }

  // --- Ankleben: lokal speichern, an den Server schicken, Zettel fliegt an die Wand ---
  function stick() {
    if (flight || notePoints(draft) < NOTE_MAX.minPoints) return;
    const note = { bg: draft.bg, strokes: draft.strokes };
    const entry = { id: null, ...note, at: Date.now() };
    local = [entry, ...local].slice(0, KEEP);
    saveLocal();
    const sent = sendNote(note).then((r) => {
      if (r.ok && r.data?.id != null) {
        entry.id = r.data.id;
        saveLocal();
      }
      return r;
    });
    // Zettel abziehen, frischer Zettel liegt oben
    const flyer = notes.userData.peel();
    sfx('peel');
    scene.add(flyer);
    draft = { bg: draft.bg, strokes: [] };
    cleared = null;
    notes.userData.render(draft);
    refreshWall({ hideFirst: true });
    const to = wall.userData.slotPose(0);
    const from = { p: flyer.position.clone(), q: flyer.quaternion.clone(), s: flyer.scale.x };
    const lifted = from.q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.5));
    const ctrl = from.p.clone().lerp(to.p, 0.5);
    ctrl.y = Math.max(from.p.y, to.p.y) + 0.35;
    flight = { t: 0, flyer, from, to, lifted, ctrl, sent };
    refreshUi();
    onWall();
  }
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  const _b = new THREE.Vector3();
  function update(dt) {
    touch.update(dt);
    if (!flight) return;
    const f = flight;
    f.t += dt;
    const PEEL = 0.35;
    const FLY = 1.45;
    const m = f.flyer;
    if (f.t < PEEL) {
      // Abziehen: hintere Kante bleibt kurz kleben, vorne hebt sich der Zettel
      const k = f.t / PEEL;
      m.quaternion.slerpQuaternions(f.from.q, f.lifted, k);
      m.position.copy(f.from.p).y += 0.02 * k;
    } else {
      const k = ease(Math.min(1, (f.t - PEEL) / FLY));
      const a = f.from.p.clone().setY(f.from.p.y + 0.02);
      // quadratische Bézierkurve: hoch über den Tisch, dann an die Wand
      _b.copy(a).multiplyScalar((1 - k) ** 2).addScaledVector(f.ctrl, 2 * (1 - k) * k).addScaledVector(f.to.p, k * k);
      m.position.copy(_b);
      m.quaternion.slerpQuaternions(f.lifted, f.to.q, k);
      m.scale.setScalar(f.from.s + (f.to.size / S - f.from.s) * k);
    }
    if (f.t >= PEEL + FLY) {
      scene.remove(m);
      m.geometry.dispose();
      m.material.map.dispose();
      m.material.dispose();
      flight = null;
      refreshWall();
      wall.userData.land();
      onStuck?.(f.to.p);
      refreshUi();
      f.sent.then((r) => {
        if (r.ok && r.data?.id != null) toast(tr('notes.sent'));
        else if (r.status === 429) toast(tr('notes.sentMany'));
        else if (r.status === 503) toast(tr('notes.sentFull'));
        else toast(tr('notes.sentOffline'));
      });
    }
  }

  // Fokus wechselt (id des fokussierten Objekts oder null)
  function setFocus(id) {
    open = id === 'notes';
    if (!open) drawing = null;
    ui.hidden = !open;
    touch.setFocus(id === 'notewall');
    if (open) { notes.userData.render(draft); notes.userData.setInk(ink); refreshUi(); }
  }
  notes.userData.render(draft);
  refreshUi();

  return {
    down, move, up, update, setFocus,
    tap: (x, y) => !flight && touch.tap(x, y), // Klick auf der Notizwand: true = verbraucht
    wallHint: touch.hint,
    get reading() { return touch.reading; },
    get drawing() { return !!drawing || touch.busy; }, // Zeiger gehört dem Zettel: Kamera ruhig, keine Wischgesten
    get count() { return wallList().length; },
  };
}
