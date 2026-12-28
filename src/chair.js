// Drehstuhl am Desktop: ziehen, Trackpad, A/D (auch Q/E) und Randknöpfe drehen den Blick im ganzen Raum.
// Rechnung: swivel.js · Kamera: camera.js (setFree, derselbe Weg wie der 360°-Blick am Handy) · Handy: look-mode.js
import * as THREE from 'three';
import { createSwivel } from './swivel.js';
import './chair.css';
import { tr } from './i18n.js';

const SEEN = 'nk-stuhl'; // Hinweis schon gesehen

/**
 * usable(): Übersicht am Desktop, nichts anderes läuft · empty(x, y): dort liegt nichts zum Anklicken
 * onTurn(): Drehung beginnt · onRest(): steht wieder · onDragged(): der folgende Klick zählt nicht
 * hint: { show(), hide() } einmaliger Hinweis
 * extra(): zusätzliche Raststelle in rad oder null · veto(x, y): die Hand hält etwas anderes (den Türflügel), der Stuhl bleibt stehen
 */
export function createChair({ canvas, rig, usable, empty, calm, onTurn, onRest, onDragged, hint, extra, veto = () => false }) {
  const sw = createSwivel({ calm, extra });
  const emit = (snap) => rig.setFree(sw.yaw, sw.pitch, snap);

  // ---------- Knöpfe ----------
  const ui = document.createElement('div');
  ui.className = 'chair-ui';
  ui.innerHTML = `
    <button type="button" class="chair-edge left" aria-label="${tr('desk.turnLeft')}" aria-keyshortcuts="A Q" title="${tr('desk.turnLeft')} (A)"><span aria-hidden="true">‹</span></button>
    <button type="button" class="chair-home" hidden>${tr('desk.backToDesk')}</button>
    <button type="button" class="chair-edge right" aria-label="${tr('desk.turnRight')}" aria-keyshortcuts="D E" title="${tr('desk.turnRight')} (D)"><span aria-hidden="true">›</span></button>`;
  document.body.append(ui);
  const [left, home, right] = ui.children;
  const step = (dir) => { if (usable()) { used(); sw.step(dir); } };
  left.addEventListener('click', () => step(1));
  right.addEventListener('click', () => step(-1));
  home.addEventListener('click', () => sw.home());

  // ---------- Ziehen auf leerem Raum ----------
  let grab = null; // { id, x, y, t, on, thing }
  const perPx = () => 2.8 / Math.max(600, innerWidth);
  canvas.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0 || !usable() || veto(e.clientX, e.clientY)) return;
    const thing = !empty(e.clientX, e.clientY); // auf einem Gegenstand dreht nichts
    grab = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, on: false, thing };
    if (!thing && sw.moving) sw.grab(); // Hand auf den drehenden Stuhl: er hält an
  });
  addEventListener('pointermove', (e) => {
    if (e.pointerId !== grab?.id) return;
    if (e.pointerType === 'mouse' && !e.buttons) return drop(e); // ausserhalb des Fensters losgelassen
    if (!usable()) return drop(e);
    if (veto(e.clientX, e.clientY)) { grab = null; if (sw.held) sw.release(1); document.body.classList.remove('chair-drag'); return; }
    const dx = e.clientX - grab.x;
    const dy = e.clientY - grab.y;
    if (grab.thing) { grab.far ||= Math.hypot(dx, dy) > 14; return; }
    if (!grab.on) {
      if (Math.hypot(dx, dy) < (e.pointerType === 'mouse' ? 5 : 9)) return; // noch ein Klick
      Object.assign(grab, { on: true, x: e.clientX, y: e.clientY, t: e.timeStamp }); // ab hier, sonst springt der Blick um die Schwelle
      canvas.setPointerCapture?.(e.pointerId);
      document.body.classList.add('chair-drag');
      used();
      sw.grab();
      return;
    }
    const k = perPx();
    sw.pull(dx * k, -dy * k, (e.timeStamp - grab.t) / 1000); // der Raum folgt der Hand
    Object.assign(grab, { x: e.clientX, y: e.clientY, t: e.timeStamp });
  });
  function drop(e) {
    if (!grab || (e && e.pointerId !== undefined && e.pointerId !== grab.id)) return;
    const g = grab;
    grab = null;
    if (sw.held) sw.release(e?.timeStamp ? (e.timeStamp - g.t) / 1000 : 1);
    document.body.classList.remove('chair-drag');
    if (g.on || g.far) onDragged?.(); // auch von einem Gegenstand weggezogen: das war kein Klick auf das, was am Ende dort liegt
  }
  for (const t of ['pointerup', 'pointercancel', 'blur']) addEventListener(t, drop);
  // Seitlich wischen auf dem Trackpad (oder Rad mit Umschalttaste). preventDefault: sonst blättert der Browser zurück
  canvas.addEventListener('wheel', (e) => {
    if (e.ctrlKey || Math.abs(e.deltaX) <= Math.abs(e.deltaY) || !usable()) return;
    e.preventDefault();
    used();
    sw.roll(-e.deltaX * (e.deltaMode === 1 ? 16 : 1) * perPx() * 0.8);
  }, { passive: false });

  // ---------- Einmaliger Hinweis ----------
  let seen = false;
  try { seen = !!localStorage.getItem(SEEN); } catch { /* privat */ }
  let hintT = 0;
  function used() {
    if (hintT > 2.5 && !seen) hint.hide();
    seen = true;
    try { localStorage.setItem(SEEN, '1'); } catch { /* privat */ }
  }
  function updateHint(dt, ok) {
    if (seen) return;
    if (!ok) { if (hintT > 2.5) { hint.hide(); hintT = 0; } return; }
    const before = hintT;
    hintT += dt;
    if (before <= 2.5 && hintT > 2.5) hint.show();
    if (hintT > 8) used();
  }

  function mark(ok) {
    document.body.classList.toggle('can-turn', ok);
    if (home.hidden !== sw.turned) return;
    home.hidden = !sw.turned;
    document.body.classList.toggle('chair-turned', sw.turned);
    // über den Bereichs-Knöpfen, auch wenn diese in schmalen Fenstern zwei Zeilen brauchen
    if (sw.turned) home.style.bottom = `${Math.round(innerHeight - document.querySelector('#objnav').getBoundingClientRect().top + 12)}px`;
  }
  let was = false;
  const moving = () => sw.moving || rig.lag > 0.002;
  return {
    /** wird gezogen, schwingt aus oder fährt */
    get moving() { return moving(); },
    get dragging() { return !!grab?.on; },
    get turned() { return sw.turned; },
    get yaw() { return sw.yaw; },
    home: () => sw.home(),
    step,
    /** zu einem Winkel drehen und dort bleiben */
    face(yaw, pitch) { if (!usable()) return false; used(); sw.face(yaw, pitch); return true; },
    reset() { drop(); sw.reset(); emit(true); mark(usable()); },
    /** true = Taste gehört dem Stuhl */
    key(e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return false;
      if (e.key === 'Escape') { if (!usable() || !sw.turned) return false; sw.home(); return true; }
      const dir = { a: 1, q: 1, d: -1, e: -1 }[e.key.toLowerCase()];
      if (!dir || !usable()) return false;
      if (!e.repeat) step(dir);
      return true;
    },
    update(dt) {
      const ok = usable();
      sw.tick(dt);
      emit();
      mark(ok);
      const now = moving();
      if (now !== was) { was = now; if (now) onTurn?.(); else onRest?.(); }
      updateHint(dt, ok && !now);
    },
  };
}

// ---------- Sitzplatz ----------
const UP = new THREE.Vector3(0, 1, 0);
/** Abstand (m, höchstens far) vom Punkt bis zum nächsten sichtbaren Möbel, rundherum gemessen */
export function clearance(scene, p, far = 0.6) {
  const ray = new THREE.Raycaster();
  ray.far = far;
  const solid = []; // nur sichtbare Körper: Sprites (Dampf, «z») brauchen beim Strahlen eine Kamera und sind keine Möbel
  scene.traverseVisible((o) => {
    if (!o.isMesh || o.userData.fx || o.userData.hitProxy || o.material?.visible === false || (o.material?.transparent && o.material.opacity < 0.1)) return;
    for (let x = o.parent; x; x = x.parent) if (x.userData.fx) return;
    solid.push(o);
  });
  let min = far;
  const probe = (dir) => {
    ray.set(p, dir);
    const [hit] = ray.intersectObjects(solid, false);
    if (hit) min = Math.min(min, hit.distance);
  };
  for (const tilt of [-0.6, 0, 0.5]) for (let i = 0; i < 12; i++) probe(new THREE.Vector3(Math.cos(tilt), Math.sin(tilt), 0).applyAxisAngle(UP, (i / 12) * Math.PI * 2));
  probe(UP);
  probe(UP.clone().negate());
  return min;
}
/** Augenpunkt im Stuhl: ein Stück hinter der Tischkante, dort wo rundherum am meisten Platz ist */
export function findSeat(scene, { edge = 0.55, height = 0.5, need = 0.35 } = {}) {
  let best = null;
  for (const [x, back] of [[0, 0.72], [0, 0.6], [0, 0.85], [0.15, 0.72], [-0.15, 0.72], [0, 1]]) {
    const pos = new THREE.Vector3(x, height, edge + back);
    const room = clearance(scene, pos);
    if (!best || room > best.room + 0.01) best = { pos, room };
    if (room >= need) break;
  }
  return best;
}
