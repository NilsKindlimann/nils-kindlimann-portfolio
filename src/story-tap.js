// Was man in der Geschichte antippt: ein Verzeichnis für alle, niemand sonst hängt sich an Klicks. Die Dinge sind klein oder
// liegen hinter dem Besucher, darum zählt der Abstand auf dem Bildschirm und kein Strahl. Jedes Ding kann dazu ein echter Knopf
// in der Leiste unten sein (Finger, Tastatur, Vorleseprogramme).
//   tap.add({ id, at(), radius, label, enabled(), onTap(), drag: null | { start(e), move(e), end(e) }, button: null | Textschlüssel }) → { remove() }
//   hit(x, y, tol)  statt Kreis: eigene Form auf dem Bildschirm (der Türflügel); kleine Dinge davor gewinnen
//   loose: true  gross und fest: ein Zug darüber dreht den Stuhl, nur der Klick zählt · quiet: true  Knopf nur für die Tastatur
//   on: Objekt, auf dem es sitzt: dieses verdeckt es nicht
//   front: true  steht vor den grossen Dingen (Foto vor dem Monitor): was dahinter liegt, verdeckt es nicht
//   at()   Punkt im Raum (THREE.Vector3) · radius in m · label Textschlüssel fürs Schildchen oder null
import * as THREE from 'three';
import { tr } from './i18n.js';

/** Abstand / Reichweite in Pixeln, unter 1 = getroffen. Hinter der Kamera Infinity (rein, getestet) */
export function reach({ x, y, z }, dist, { radius, tol, fov, w, h, px, py }) {
  if (z > 1) return Infinity;
  const r = (radius / (dist * Math.tan((fov * Math.PI) / 360))) * (h / 2) + tol;
  return Math.hypot(((x + 1) / 2) * w - px, ((1 - y) / 2) * h - py) / r;
}

/** free(): Tisch frei, die Leiste darf sich zeigen · covered(x, y): etwas auf dem Tisch liegt davor */
export function createTap({ camera, free = () => true, covered = () => false }) {
  const items = [];
  const v = new THREE.Vector3();
  const bar = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'story-bar', hidden: true }));
  bar.addEventListener('click', (e) => {
    const it = items.find((o) => o.el && o.el === e.target.closest('button'));
    if (it?.enabled()) it.onTap();
  });
  let drag = null; // { it, x, y, moved }

  function hit(x, y, tol = 14) {
    let best = null;
    for (const it of items) {
      if (!it.enabled()) continue;
      if (it.hit) { if (it.hit(x, y, tol) && !best) best = { it, d: 1 }; continue; }
      if (!it.radius) continue;
      const p = it.at();
      if (!p) continue;
      const d = reach(v.copy(p).project(camera), camera.position.distanceTo(p), { radius: it.radius, tol, fov: camera.fov, w: innerWidth, h: innerHeight, px: x, py: y });
      if (d < 1 && (!best || d < best.d)) best = { it, d };
    }
    return best && (best.it.front || !covered(x, y, best.it)) ? best.it : null;
  }
  return {
    add(item) {
      const it = { radius: 0.05, label: null, enabled: () => true, onTap() {}, drag: null, button: null, ...item, el: null };
      if (it.button) {
        it.el = Object.assign(document.createElement('button'), { type: 'button', textContent: tr(it.button), hidden: true });
        it.el.dataset.tap = it.id;
        if (it.quiet) it.el.className = 'keys-only';
        bar.append(it.el);
      }
      items.push(it);
      return { remove() { const i = items.indexOf(it); if (i >= 0) items.splice(i, 1); it.el?.remove(); } };
    },
    hit,
    /** Name fürs Schildchen unter der Maus, null = nichts da */
    hover(x, y) { const it = hit(x, y, 6); return it ? (it.label ? tr(it.label) : '') : null; },
    /** Liegt hier etwas, das man anfasst statt den Stuhl zu drehen? */
    solid(x, y) { const it = hit(x, y, 6); return !!it && !it.loose; },
    /** true = getroffen und erledigt */
    click(x, y, tol) { const it = hit(x, y, tol); it?.onTap(); return !!it; },
    /** Ziehen: solange true zurückkommt, drehen Stuhl und Blick nicht */
    down(e) {
      const it = hit(e.clientX, e.clientY, e.pointerType === 'mouse' ? 6 : 14);
      if (!it?.drag || it.drag.start(e) === false) return false;
      drag = { it, x: e.clientX, y: e.clientY, moved: false };
      return true;
    },
    move(e) {
      if (!drag) return false;
      drag.moved ||= Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 5;
      if (drag.moved) drag.it.drag.move(e);
      return true;
    },
    /** true = wurde bewegt, der folgende Klick zählt nicht */
    up(e) { const d = drag; drag = null; d?.it.drag.end(e); return !!d?.moved; },
    get dragging() { return !!drag; },
    tick() {
      const on = free();
      let any = false;
      for (const it of items) if (it.el) { const show = on && it.enabled(); if (it.el.hidden === show) it.el.hidden = !show; any ||= show; }
      if (bar.hidden === any) bar.hidden = !any;
    },
  };
}
