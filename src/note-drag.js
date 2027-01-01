// Notizwand bedienen: Zettel ziehen, antippen zum Lesen, aufräumen. Maus, Touch und Tastatur.
// Die Zettel selbst (Federn, Schatten, Speichern) stecken in src/models/note-wall.js; Aufrufe kommen über createGuestbook.
import * as THREE from 'three';
import { WN } from './note-layout.js';
import { tr } from './i18n.js';
import { sfx } from './audio/sound.js';

const SLOP = { mouse: 4, touch: 8, pen: 6 }; // so viele px darf ein Tipp wackeln, bevor er ein Ziehen ist
const DIRS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };

export function createWallTouch({ wall, scene, camera, canvas, onWrite }) {
  const papers = wall.userData.papers;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let on = false; // Notizwand im Fokus
  let grab = null; // { id, key, x, y, x0, y0, dx, dy, moved }
  let swipe = null; // Finger in der Leseansicht
  let dead = null; // Zeiger nach Escape: noch gedrückt, sein Loslassen ist kein Klick mehr
  let lastDrag = -1e9;
  let hintEl = null; // Gesten-Hinweis (src/gesture-hint.js), für seine Breite
  let hover = -1;
  let picked = null; // mit der Tastatur gewählter Zettel (Schlüssel)

  // --- Knöpfe ---
  const bar = document.createElement('div');
  bar.className = 'nw-bar';
  bar.hidden = true;
  bar.innerHTML = `
    <button type="button" class="nw-keys" aria-label="${tr('notes.keysLabel')}">${tr('notes.keys')}</button>
    <button type="button" class="nw-tidy" hidden>${tr('notes.tidy')}</button>
    <button type="button" class="nb-write">${tr('notes.write')}</button>
    <div class="nw-read" role="group" aria-label="${tr('notes.read')}" hidden>
      <button type="button" data-turn="-1" aria-label="${tr('notes.prev')}">‹</button>
      <output aria-live="polite"></output>
      <button type="button" data-turn="1" aria-label="${tr('notes.next')}">›</button>
    </div>`;
  document.body.append(bar);
  const [keys, tidy, write, reader] = ['.nw-keys', '.nw-tidy', '.nb-write', '.nw-read'].map((s) => bar.querySelector(s));
  const pageText = reader.querySelector('output');
  write.addEventListener('click', () => onWrite());
  tidy.addEventListener('click', () => {
    const byKey = document.activeElement === tidy && tidy.matches(':focus-visible');
    papers.tidy();
    refresh();
    if (byKey) write.focus({ preventScroll: true });
  });
  reader.addEventListener('click', (e) => { const b = e.target.closest('[data-turn]'); if (b) turn(+b.dataset.turn); });

  function refresh() {
    const open = read.key !== null;
    tidy.hidden = open || !papers.custom;
    write.hidden = open;
    keys.hidden = open || papers.empty;
    reader.hidden = !open;
    document.body.classList.toggle('nw-reading', open); // blendet «Nach oben wischen» aus
    if (open) pageText.textContent = `${papers.index(read.key) + 1} von ${papers.list.length}`;
  }

  // --- Zeiger ---
  const aim = (x, y) => {
    ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    return raycaster.ray;
  };
  const hitAt = (x, y, pad) => papers.hit(aim(x, y), pad);
  const cursor = (c) => { canvas.style.cursor = c; };

  // true = der Zeiger gehört uns (Zettel gefasst oder Leseansicht offen)
  function down(e) {
    if (dead === e.pointerId) dead = null; // Loslassen ging verloren (z. B. ausserhalb des Fensters)
    if (!on || grab || swipe) return false;
    lastDrag = -1e9; // neue Berührung: der nächste Klick zählt wieder
    if (read.key !== null) { swipe = { id: e.pointerId, x: e.clientX, y: e.clientY }; return true; }
    if (papers.empty || (e.button ?? 0) !== 0) return false;
    const i = hitAt(e.clientX, e.clientY, e.pointerType === 'mouse' ? 0 : 0.004);
    if (i < 0) return false;
    unpick();
    grab = { id: e.pointerId, key: papers.list[i].key, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, slop: SLOP[e.pointerType] ?? 6, moved: false };
    return true;
  }
  function move(e) {
    if (grab?.id === e.pointerId) {
      grab.x = e.clientX;
      grab.y = e.clientY;
      if (!grab.moved && Math.hypot(grab.x - grab.x0, grab.y - grab.y0) > grab.slop) lift();
      return;
    }
    if (!on || grab || dead !== null || e.pointerType !== 'mouse' || read.key !== null) return;
    setHover(hitAt(e.clientX, e.clientY));
  }
  function setHover(i) {
    if (hover === i) return;
    if (!papers.empty) { papers.raise(hover, 0); papers.raise(i, 0.14); }
    hover = i;
    cursor(i < 0 ? '' : papers.empty ? 'var(--cur-hand, pointer)' : 'var(--cur-grab, grab)');
  }
  function lift() {
    const i = papers.index(grab.key);
    const o = papers.list[i];
    // genau dort anfassen, wo gedrückt wurde
    const p = papers.at(aim(grab.x0, grab.y0));
    grab.dx = o.goal.x - p.x;
    grab.dy = o.goal.y - p.y;
    grab.from = { ...o.goal };
    grab.moved = true;
    sfx('peel');
    hover = -1;
    papers.top(i);
    papers.hold(i);
    if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(6);
  }
  function drop(cancelled = false) {
    const i = papers.index(grab.key);
    // landen, wo man ihn sieht: auf der Höhe des Bretts neu zielen, sonst rutscht er durch die Perspektive weg
    const p = cancelled ? null : papers.at(aim(grab.x, grab.y));
    if (p) papers.move(i, p.x + grab.dx, p.y + grab.dy);
    if (cancelled) papers.move(i, grab.from.x, grab.from.y);
    papers.drop(i);
    setTimeout(() => sfx('stick'), 110);
    if (!cancelled) papers.save();
    lastDrag = performance.now();
    dead = grab.id; // up() räumt auf; sonst (Escape, Wand verlassen) gilt es bis zum Loslassen
    grab = null;
    cursor('');
    refresh();
  }
  // true = das war ein Ziehen oder Wischen, also kein Klick
  function up(e) {
    if (dead === e.pointerId) { dead = null; lastDrag = performance.now(); return true; }
    if (swipe?.id === e.pointerId) {
      const dx = e.clientX - swipe.x;
      const dy = e.clientY - swipe.y;
      swipe = null;
      if (e.type === 'pointercancel' || Math.hypot(dx, dy) < 24) return false;
      lastDrag = performance.now();
      if (Math.abs(dx) > Math.abs(dy)) turn(dx < 0 ? 1 : -1); else close();
      return true;
    }
    if (grab?.id !== e.pointerId) return false;
    if (!grab.moved) { grab = null; return false; }
    drop();
    dead = null;
    return true;
  }
  // Klick auf der Notizwand; true = verbraucht (sonst gilt «daneben = zurück»)
  function tap(x, y) {
    if (grab || performance.now() - lastDrag < 350) return true;
    if (read.key !== null) { close(); return true; }
    const i = hitAt(x, y, 0.002);
    if (i < 0) return false;
    if (papers.empty) onWrite(); else open(i);
    return true;
  }
  canvas.addEventListener('pointerleave', () => { if (!grab) setHover(-1); });

  // --- Lesen: der Zettel kommt vom Brett vor die Augen, dahinter wird es dunkler ---
  const PX = 768;
  const read = { key: null, k: 0, vk: 0, side: 0, vs: 0, mesh: null, shade: null, ctx: null, tex: null };
  function build() {
    const c = document.createElement('canvas');
    c.width = c.height = PX;
    read.ctx = c.getContext('2d');
    read.tex = new THREE.CanvasTexture(c);
    read.tex.colorSpace = THREE.SRGBColorSpace;
    read.tex.anisotropy = 4;
    const geo = new THREE.PlaneGeometry(1, 1, 12, 12); // Kante 1, nach unten leicht gewölbt
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, 0.075 * Math.max(0, 0.22 - p.getY(i)) ** 2 * (1 + 0.5 * p.getX(i)) * 2);
    geo.computeVertexNormals();
    read.mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: read.tex, roughness: 0.9, emissive: '#ffffff', emissiveMap: read.tex, emissiveIntensity: 0.2 }));
    read.shade = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ color: '#0d0805', transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false }));
    read.shade.renderOrder = 5;
    for (const m of [read.mesh, read.shade]) { m.visible = false; m.raycast = () => {}; m.userData.fx = true; scene.add(m); }
  }
  function show(i) {
    const o = papers.list[i];
    read.key = o.key;
    papers.paint(i, read.ctx, PX);
    read.tex.needsUpdate = true;
    papers.hide(i, true);
    refresh();
  }
  function open(i) {
    if (!read.mesh) build();
    if (read.back !== undefined && read.k > 0) release();
    setHover(-1);
    papers.raise(i, 0);
    Object.assign(read, { k: 0, vk: 0, side: 0, vs: 0 });
    show(i);
    read.mesh.visible = read.shade.visible = true;
    cursor('');
  }
  // Zettel, der gerade in der Leseansicht oder auf dem Rückweg ist, wieder ans Brett hängen
  function release() {
    papers.hide(papers.index(read.back ?? read.key), false);
    read.back = undefined;
  }
  function close(now = false) {
    if (read.key === null) return;
    read.back = read.key;
    read.key = null;
    if (now) { read.k = 0; settle(); }
    refresh();
    if (picked !== null && !now) keys.focus({ preventScroll: true }); // weiter mit der Tastatur
  }
  function settle() {
    release();
    read.mesh.visible = read.shade.visible = false;
  }
  function turn(d) {
    if (read.key === null || papers.list.length < 2) return;
    const i = papers.index(read.key);
    papers.hide(i, false);
    show((i + d + papers.list.length) % papers.list.length);
    read.side = calm.matches ? 0 : d * 0.16;
    read.vs = 0;
  }
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const off = new THREE.Vector3();
  const roll = new THREE.Quaternion();
  const Z = new THREE.Vector3(0, 0, 1);
  function placeReader(dt) {
    const goal = read.key !== null ? 1 : 0;
    if (calm.matches) { read.k = goal; read.side = 0; } else {
      const n = Math.ceil(dt / 0.008);
      for (let i = 0; i < n; i++) {
        const h = dt / n;
        read.vk += ((goal ? 130 : 210) * (goal - read.k) - (goal ? 17 : 26) * read.vk) * h;
        read.k += read.vk * h;
        read.vs += (-170 * read.side - 17 * read.vs) * h;
        read.side += read.vs * h;
      }
    }
    if (!goal && read.k < 0.012) { settle(); return; }
    const i = papers.index(read.key ?? read.back);
    if (i < 0) { read.key = null; read.back = undefined; read.mesh.visible = read.shade.visible = false; refresh(); return; }
    const from = wall.userData.slotPose(i);
    // so nah vor die Kamera, dass der Zettel gut die halbe Bildhöhe füllt
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const share = Math.min(0.56, 0.84 * camera.aspect);
    const d = from.size / (2 * tan * share);
    off.set(0, 0.035 * 2 * d * tan, -d).applyQuaternion(camera.quaternion);
    pos.copy(camera.position).add(off);
    quat.copy(camera.quaternion).multiply(roll.setFromAxisAngle(Z, -0.018 + read.side * 0.5));
    const k = read.k;
    read.mesh.position.lerpVectors(from.p, pos, k);
    off.set(read.side * from.size, 0, 0).applyQuaternion(camera.quaternion);
    read.mesh.position.add(off);
    read.mesh.quaternion.slerpQuaternions(from.q, quat, Math.min(1, Math.max(0, k)));
    read.mesh.scale.setScalar(from.size);
    read.mesh.material.emissiveIntensity = 0.2 + 0.22 * Math.min(1, k);
    read.shade.position.lerpVectors(from.p, camera.position, 0.02);
    read.shade.quaternion.copy(camera.quaternion);
    read.shade.material.opacity = 0.5 * Math.max(0, Math.min(1, k));
  }

  // --- Tastatur: Zettel wählen, lesen, umhängen ---
  function unpick() {
    if (picked === null) return;
    papers.raise(papers.index(picked), 0);
    picked = null;
  }
  function pickKey(i) {
    if (i < 0) return;
    unpick();
    picked = papers.list[i].key;
    papers.raise(i, 0.7);
    keys.setAttribute('aria-label', tr('notes.nth', { i: i + 1, n: papers.list.length }));
  }
  // nächster Zettel in dieser Richtung
  function neighbour(i, [dx, dy]) {
    const a = papers.list[i].goal;
    let best = -1;
    let cost = Infinity;
    papers.list.forEach((o, k) => {
      const x = o.goal.x - a.x;
      const y = o.goal.y - a.y;
      const along = x * dx + y * dy;
      const c = along + 2.2 * Math.abs(x * dy - y * dx);
      if (k !== i && along > WN * 0.25 && c < cost) { cost = c; best = k; }
    });
    return best;
  }
  keys.addEventListener('focus', () => { if (keys.matches(':focus-visible')) pickKey(picked === null ? 0 : papers.index(picked)); });
  keys.addEventListener('blur', () => { if (read.key === null) unpick(); });
  keys.addEventListener('click', () => { const i = papers.index(picked); if (i >= 0) open(i); });
  keys.addEventListener('keydown', (e) => {
    const dir = DIRS[e.key];
    if (!dir) return;
    e.preventDefault();
    e.stopPropagation(); // Pfeile wechseln sonst das Objekt
    const i = papers.index(picked);
    if (i < 0) return pickKey(0);
    if (!e.shiftKey) return pickKey(neighbour(i, dir));
    const { goal } = papers.list[i];
    papers.top(i);
    papers.move(i, goal.x + dir[0] * 0.02, goal.y + dir[1] * 0.02);
    papers.save();
    refresh();
  });
  // capture: Escape und Pfeile gelten zuerst dem Zettel, erst danach der Szene
  addEventListener('keydown', (e) => {
    if (!on) return;
    let used = true;
    if (grab?.moved && e.key === 'Escape') drop(true);
    else if (read.key !== null && e.key === 'Escape') close();
    else if (read.key !== null && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) turn(e.key === 'ArrowLeft' ? -1 : 1);
    else used = false;
    if (used) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);

  return {
    down, move, up, tap, refresh,
    // Liste ändert sich: nichts festhalten, was es gleich nicht mehr gibt
    cancel() { if (grab?.moved) drop(true); grab = null; hover = -1; if (read.key !== null) close(true); else if (read.back !== undefined) settle(); },
    setFocus(v) {
      if (on && !v) { if (grab?.moved) drop(); grab = swipe = null; setHover(-1); unpick(); close(true); }
      on = v;
      bar.hidden = !v;
      if (v) refresh();
    },
    update(dt) {
      if (grab?.moved) {
        const i = papers.index(grab.key);
        const p = papers.at(aim(grab.x, grab.y), papers.list[i].l);
        if (p) papers.move(i, p.x + grab.dx, p.y + grab.dy);
        cursor('var(--cur-grab, grabbing)');
      }
      if (read.mesh?.visible) placeReader(dt);
    },
    // Ort für den Gesten-Hinweis: Punkt auf dem untersten Zettel, Text darunter auf dem freien Kork, immer ganz im Bild
    hint() {
      if (papers.empty || papers.custom || read.key !== null) return null;
      // unterste Reihe, davon der Zettel am nächsten zur Mitte
      const floor = Math.min(...papers.list.map((o) => o.goal.y)) + WN * 0.3;
      let low = -1;
      papers.list.forEach((o, i) => { if (o.goal.y < floor && (low < 0 || Math.abs(o.goal.x) < Math.abs(papers.list[low].goal.x))) low = i; });
      const { p, q, size } = wall.userData.slotPose(low);
      p.add(off.set(0, -size / 2, 0).applyQuaternion(q)).project(camera);
      hintEl ??= document.querySelector('.ghint');
      const half = (hintEl?.offsetWidth ?? 0) / 2 + 14;
      const x = ((p.x + 1) / 2) * innerWidth;
      return { x: Math.max(half, Math.min(innerWidth - half, x)), y: ((1 - p.y) / 2) * innerHeight };
    },
    get busy() { return !!grab || !!swipe || dead !== null; },
    get reading() { return read.key !== null; },
  };
}
