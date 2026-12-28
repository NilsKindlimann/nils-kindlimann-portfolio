// Comic-Effekte in 2D über der 3D-Szene: KLICK an der Lampe, Z's über der schlafenden Hope, rote 1 am Handy …
// Von Hand gezeichnete Schrift (Striche als SVG-Pfade, keine Schriftdatei) in den Farben des Zimmers.
//
//   const pop = createPop({ camera, quiet: () => !!focused });
//   pop('click', { at: objects.lamp, up: 0.2 });          // einmal, verschwindet von selbst
//   pop.hold('zzz', schläft, { at: kopf });               // pro Bild aufrufen: bleibt, solange die Bedingung gilt
//   pop.update(dt);                                       // pro Bild: folgt der Kamera
//
// at = Vector3 oder Object3D (dann offset = lokale Verschiebung), up = Meter darüber, text = eigenes Wort,
// near = auch in der Nahansicht zeigen (sonst stört dort nichts den Inhalt).
import * as THREE from 'three';
import { calmMotion } from './spring.js';
import { tr } from './i18n.js';

const INK = '#1b1714';
const CREAM = '#f4efe6';
const AMBER = '#e0a04a';
const RED = '#d8432f';

// ---------- Schrift: ein Strich pro Buchstabe, Feld etwa 20 × 28. [Breite, Pfad] ----------
const U = 'M3 1C2 33 19 33 17 1';
const A = 'M2 27L10 1L18 27M5 18L15 17';
const O = 'M10 2C0 2 0 26 10 26C20 26 20 2 10 2';
const P = 'M3 27L3 2C20 -1 20 16 4 15';
const GLYPHS = {
  A: [20, A], Ä: [20, `${A}M4 -5h.1M16 -6h.1`],
  B: [19, 'M3 2L3 26M3 2C18 0 18 13 4 13C20 13 20 28 3 26'],
  C: [19, 'M17 5C8 -3 1 8 3 17C5 28 14 28 18 22'],
  D: [20, 'M3 2L3 26C22 27 21 0 3 2'],
  E: [18, 'M16 2L3 3L4 26L17 25M4 14L14 13'],
  F: [18, 'M17 2L3 3L4 27M4 14L14 13'],
  G: [20, 'M17 5C8 -3 1 8 3 17C5 28 17 28 17 16L11 16'],
  H: [20, 'M3 2L3 27M16 1L17 26M3 14L17 13'],
  I: [9, 'M4 1L5 27'],
  J: [16, 'M13 1L13 20C13 28 4 28 2 22'],
  K: [20, 'M3 1L4 27M17 2L4 15L18 27'],
  L: [17, 'M4 1L4 26L16 25'],
  M: [25, 'M2 27L4 2L12 17L20 2L23 27'],
  N: [20, 'M3 27L3 2L17 26L17 1'],
  O: [20, O], Ö: [20, `${O}M5 -6h.1M15 -6h.1`],
  P: [19, P],
  Q: [21, `${O}M12 19L19 28`],
  R: [20, `${P}L18 27`],
  S: [19, 'M16 5C10 -2 1 4 5 11C8 15 18 15 16 22C13 29 4 27 2 22'],
  T: [20, 'M1 3L19 2M10 3L10 27'],
  U: [20, U], Ü: [20, `${U}M5 -6h.1M15 -6h.1`],
  V: [20, 'M2 1L10 27L18 1'],
  W: [25, 'M1 2L6 26L12 9L18 26L23 1'],
  X: [20, 'M2 2L18 26M17 1L3 27'],
  Y: [20, 'M2 1L10 14L18 1M10 14L9 27'],
  Z: [20, 'M2 3L17 2L3 26L18 25'],
  '.': [9, 'M4 26h.1'], '…': [25, 'M4 26h.1M12 26h.1M20 26h.1'], '!': [10, 'M5 1L5 18M5 26h.1'],
};

// Striche dreimal übereinander: dunkle Kontur, versetzter Schatten in Bernstein, heller Strich
function ink(paths, { color = CREAM, shade = AMBER, w = 6.5 } = {}) {
  const d = (dx, dy, stroke, width) => `<g transform="translate(${dx} ${dy})" stroke="${stroke}" stroke-width="${width}">${paths}</g>`;
  return `${d(2.2, 2.6, INK, w + 7)}${d(0, 0, INK, w + 7)}${shade ? d(2.2, 2.6, shade, w) : ''}${d(0, 0, color, w)}`;
}
// Ein Wort: Buchstaben tanzen leicht und werden nach hinten grösser oder kleiner
function word(text, { grow = 0.05, wave = 0, seed = 3, ...style } = {}) {
  let x = 0;
  let s = 1;
  let out = '';
  let r = seed;
  const rand = () => (r = (r * 16807) % 2147483647) / 2147483647 - 0.5;
  [...text.toUpperCase()].forEach((ch, i) => {
    const g = GLYPHS[ch];
    if (!g) { x += 10 * s; return; }
    const y = Math.sin(i * 1.7) * wave + rand() * 3 - 14 * (s - 1);
    out += `<path transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s.toFixed(2)}) rotate(${(rand() * 14).toFixed(1)} ${g[0] / 2} 14)" d="${g[1]}"/>`;
    x += (g[0] + 5) * s;
    s *= 1 + grow;
  });
  return { svg: ink(out, style), w: x - 5 };
}
const svg = (x, y, w, h, body, k = 1) => `<svg viewBox="${x} ${y} ${w} ${h}" width="${w * k}" height="${h * k}" fill="none" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
// kurze Striche rund um das Wort, als wäre es gerade angesprungen
const rays = (list, color = AMBER) => ink(list.map((d) => `<path d="${d}"/>`).join(''), { color, shade: null, w: 3.6 });

const HEART = 'M15 26C2 17 0 9 4 5C8 1 13 3 15 9C17 3 23 1 27 5C31 9 27 18 15 26Z';
const CLOUD = 'M8 26C-1 25 0 14 8 15C8 5 21 4 23 12C31 9 36 18 30 23C28 27 20 25 17 25C14 28 10 27 8 26';

// ---------- Zeichnungen ----------
const DRAW = {
  click(text = tr('desk.popOn')) {
    const t = word(text);
    const w = t.w;
    return svg(-24, -30, w + 48, 76, t.svg + rays([`M${w * 0.18} -13L${w * 0.13} -21`, `M${w * 0.5} -15L${w * 0.51} -24`, `M${w * 0.84} -18L${w * 0.92} -25`]));
  },
  buzz(text = 'BRRR') {
    const t = word(text, { grow: -0.03, wave: 2.4, seed: 8 });
    const w = t.w;
    return svg(-26, -14, w + 54, 58, t.svg + rays(['M-9 4C-14 11 -14 17 -9 24', 'M-17 8C-20 12 -20 16 -17 20', `M${w + 9} 4C${w + 14} 11 ${w + 14} 17 ${w + 9} 24`, `M${w + 17} 8C${w + 20} 12 ${w + 20} 16 ${w + 17} 20`]));
  },
  purr(text = tr('desk.popPurr')) {
    const t = word(text, { grow: -0.07, wave: 4, seed: 5, w: 5.4 });
    return svg(-14, -16, t.w + 30, 62, t.svg);
  },
  flip(text = tr('desk.popFlipp')) {
    const t = word(text, { grow: 0.07, seed: 11 });
    const w = t.w;
    // Luftzug der Seite
    return svg(-46, -28, w + 72, 84, t.svg + rays([`M-34 30C-10 48 ${w * 0.5} 46 ${w * 0.8} 38`, `M-24 14C-20 20 -16 24 -11 27`, `M${w * 0.92} 36L${w + 4} 33`]));
  },
  puff(text) {
    const cloud = (x, y, s, r) => `<path transform="translate(${x} ${y}) scale(${s}) rotate(${r})" d="${CLOUD}"/>`;
    const puffs = (list) => `<g fill="${CREAM}" stroke="${INK}" stroke-width="3.4">${list.join('')}</g>`;
    if (!text) return svg(-6, -8, 92, 60, puffs([cloud(4, 14, 0.8, -8), cloud(48, 12, 0.75, 10), cloud(22, 2, 1.05, 0)]));
    const t = word(text, { seed: 7 });
    return svg(-46, -34, t.w + 92, 86, puffs([cloud(-36, 8, 0.8, -10), cloud(t.w + 6, -22, 0.85, 8)]) + t.svg, 0.82);
  },
  heart: () => svg(-8, -6, 48, 46, `<path d="${HEART}" transform="translate(1.8 2.2)" fill="${INK}" stroke="${INK}" stroke-width="7"/><path d="${HEART}" fill="${RED}" stroke="${INK}" stroke-width="3.6"/><path d="M8 8C6 10 6 12 7 14" stroke="${CREAM}" stroke-width="2.6"/>`),
  badge(text = '1') {
    // leicht unrunder Kreis, die Zahl als Pinselstrich
    const n = text === '1' ? '<path d="M15.5 13.5L21 9.5L21.5 30"/>' : `<text x="20" y="27" text-anchor="middle" style="font:800 20px system-ui" fill="${CREAM}" stroke="none">${text.replace(/[^\d+]/g, '')}</text>`;
    return svg(-2, -2, 44, 44, `<path d="M20 2.5C31 1.5 38 9 37.5 20C38 31 30 38 19.5 37.5C9 38 2 31 2.5 19.5C2 9 10 2 20 2.5Z" fill="${RED}" stroke="${CREAM}" stroke-width="3.2"/><g stroke="${CREAM}" stroke-width="4.6">${n}</g>`);
  },
  zzz: () => [0.62, 0.84, 1.08].map((s, i) => `<i>${svg(-8, -8, 38, 46, `<g transform="scale(${s})">${ink(`<path d="${GLYPHS.Z[1]}"/>`, { w: 5.4 })}</g>`)}</i>`).join(''),
};
const drawn = new Map(); // jede Zeichnung entsteht einmal
const drawing = (kind, text) => {
  const key = `${kind}|${text ?? ''}`;
  if (!drawn.has(key)) drawn.set(key, DRAW[kind](text));
  return drawn.get(key);
};

// ---------- Bewegung (Web Animations: nur transform und opacity) ----------
const POP = 'cubic-bezier(.2,1.5,.4,1)';
const jump = (r, up = 26) => [
  { transform: `translateY(8px) scale(.3) rotate(${r - 10}deg)`, opacity: 0, easing: POP },
  { transform: `translateY(0) scale(1) rotate(${r}deg)`, opacity: 1, offset: 0.22 },
  { transform: `translateY(-${up * 0.3}px) scale(1) rotate(${r}deg)`, opacity: 1, offset: 0.7, easing: 'ease-in' },
  { transform: `translateY(-${up}px) scale(.94) rotate(${r + 2}deg)`, opacity: 0 },
];
const shake = Array.from({ length: 13 }, (_, i) => ({ transform: `translateX(${[0, 3, -3][i % 3]}px) rotate(${[-5, -3, -7][i % 3]}deg)`, opacity: i === 0 || i === 12 ? 0 : 1 }));
const MOVE = {
  click: [jump(-7), 900],
  flip: [jump(-9, 20), 950],
  puff: [jump(5, 34), 1100],
  buzz: [shake, 950],
  purr: [[
    { transform: 'translate(0,6px) scale(.6)', opacity: 0, easing: 'ease-out' },
    ...Array.from({ length: 9 }, (_, i) => ({ transform: `translate(${i * 2 + (i % 2) * 2}px,${-i * 3}px) rotate(${i % 2 ? 1.5 : -1.5}deg)`, opacity: 1, offset: 0.12 + i * 0.08 })),
    { transform: 'translate(22px,-36px)', opacity: 0 },
  ], 2300],
  heart: [[
    { transform: 'translate(0,10px) scale(.2) rotate(-12deg)', opacity: 0, easing: POP },
    { transform: 'translate(0,0) scale(1) rotate(-8deg)', opacity: 1, offset: 0.18 },
    { transform: 'translate(7px,-26px) scale(1) rotate(8deg)', opacity: 1, offset: 0.6 },
    { transform: 'translate(-3px,-58px) scale(.8) rotate(-6deg)', opacity: 0 },
  ], 1900],
  badge: [[
    { transform: 'scale(0)', easing: POP },
    { transform: 'scale(1)' },
  ], 420],
};
// Z's steigen nacheinander in einem Bogen auf; der Kreislauf ist länger als der Weg, dazwischen ist Ruhe
const RISE = [
  { transform: 'translate(0,0) rotate(-14deg) scale(.5)', opacity: 0, easing: 'ease-out' },
  { transform: 'translate(9px,-16px) rotate(4deg) scale(.8)', opacity: 0.95, offset: 0.16 },
  { transform: 'translate(4px,-42px) rotate(-7deg) scale(1)', opacity: 0.95, offset: 0.4 },
  { transform: 'translate(20px,-72px) rotate(10deg) scale(1.05)', opacity: 0, offset: 0.66 },
  { transform: 'translate(20px,-72px)', opacity: 0 },
];

const POOL = 8;
const REST = { click: 0.25, flip: 0.7, buzz: 1.2, purr: 2, heart: 0.5, puff: 0.8, badge: 0, zzz: 0 }; // Mindestabstand je Art (s): kein Gewitter

/**
 * @param {object} o
 * @param {THREE.Camera} o.camera
 * @param {() => boolean} [o.quiet] Nahansicht offen: nur Effekte mit near sind zu sehen
 */
export function createPop({ camera, quiet = () => false }) {
  const layer = document.createElement('div');
  layer.setAttribute('aria-hidden', 'true');
  // über der Szene, unter den HTML-Bildschirmen (z-index 5) und allen Knöpfen
  layer.style.cssText = 'position:fixed;inset:0;z-index:4;overflow:hidden;pointer-events:none;contain:strict';
  document.body.append(layer);
  const slots = Array.from({ length: POOL }, () => {
    const el = document.createElement('div');
    el.style.cssText = 'position:absolute;left:0;top:0;will-change:transform;visibility:hidden';
    const art = el.appendChild(document.createElement('div'));
    art.style.cssText = 'position:absolute;display:grid;place-items:center;translate:-50% -50%';
    layer.append(el);
    return { el, art, live: null };
  });
  const last = {};
  const held = new Map();
  const p = new THREE.Vector3();
  let clock = 0;

  function place(s) {
    const { at, offset, up, near } = s.live;
    if (at.isObject3D) { p.copy(offset ?? p.set(0, 0, 0)); at.localToWorld(p); } else p.copy(at);
    p.y += up;
    const dist = p.distanceTo(camera.position);
    p.project(camera);
    // knapp neben dem Bild: an den Rand rücken; weit daneben oder hinter der Kamera: weg
    const show = p.z < 1 && Math.abs(p.x) < 1.2 && Math.abs(p.y) < 1.15 && (near || !quiet());
    if (show !== s.shown) { s.el.style.visibility = show ? 'visible' : 'hidden'; s.shown = show; }
    if (!show) return;
    const edge = s.live.kind === 'badge' ? 0 : s.live.kind === 'zzz' ? 26 : s.live.half;
    const x = THREE.MathUtils.clamp(((p.x + 1) / 2) * innerWidth, edge, innerWidth - edge);
    const y = THREE.MathUtils.clamp(((1 - p.y) / 2) * innerHeight, edge * 0.5, innerHeight - edge * 0.5);
    const k = THREE.MathUtils.clamp(1.15 / dist, 0.75, 1.15) * Math.min(1, 0.72 + innerWidth / 3600); // weiter weg etwas kleiner
    s.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${k.toFixed(3)})`;
  }
  function free(s) {
    for (const a of s.live?.anims ?? []) a.cancel();
    s.live = null;
    s.shown = false;
    s.el.style.visibility = 'hidden';
  }
  function start(kind, { at, text, offset = null, up = 0, near = false }, keep) {
    const s = slots.find((o) => !o.live) ?? slots.find((o) => !o.live.keep);
    if (!s) return null;
    if (s.live) free(s);
    const html = drawing(kind, text);
    if (s.html !== html) { s.art.innerHTML = html; s.html = html; }
    const live = { kind, at, offset, up, near, keep, anims: [], half: 60 };
    s.live = live;
    s.shown = null;
    const calm = calmMotion.matches;
    if (kind === 'zzz') {
      [...s.art.children].forEach((z, i) => {
        z.style.cssText = `grid-area:1/1;translate:${calm ? i * 17 : 0}px ${calm ? -i * 15 : 0}px`;
        live.anims.push(calm ? z.animate([{ opacity: 0 }, { opacity: 0.9 }], { duration: 400, fill: 'forwards' })
          : z.animate(RISE, { duration: 5400, delay: i * 950, iterations: keep ? Infinity : 1, fill: 'both' }));
      });
    } else {
      live.half = (Number(s.art.firstElementChild?.getAttribute('width')) || 80) / 2;
      const [frames, ms] = calm ? [keep || kind === 'badge' ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }], keep ? 300 : 1300] : MOVE[kind];
      live.anims.push(s.art.animate(frames, { duration: ms, fill: 'both' }));
      // die 1 am Handy hüpft ab und zu, damit man sie nicht übersieht
      if (kind === 'badge' && !calm) live.anims.push(s.art.animate([{ translate: '-50% -50%' }, { translate: '-50% -50%', offset: 0.86 }, { translate: '-50% -78%', offset: 0.91 }, { translate: '-50% -50%', offset: 0.95 }, { translate: '-50% -60%', offset: 0.975 }, { translate: '-50% -50%' }], { duration: 4200, delay: 600, iterations: Infinity }));
    }
    if (!keep) {
      const end = kind === 'badge' ? 3000 : kind === 'zzz' ? 6200 : Number(live.anims[0].effect.getTiming().duration);
      live.until = clock + end / 1000;
    }
    place(s);
    return s;
  }

  function pop(kind, o = {}) {
    if (!DRAW[kind] || !o.at) return;
    if (!o.near && quiet()) return;
    if (clock - (last[kind] ?? -99) < REST[kind]) return;
    last[kind] = clock;
    start(kind, o, false);
  }
  /** Zustand statt Ereignis: zeigt kind, solange on gilt (pro Bild aufrufen) */
  pop.hold = (kind, on, o) => {
    const s = held.get(kind);
    if (on && !s) { const n = start(kind, o, true); if (n) held.set(kind, n); }
    else if (!on && s) {
      held.delete(kind);
      const { live } = s;
      live.keep = false;
      live.until = clock + 0.25;
      live.anims.push(s.art.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 230, fill: 'forwards' }));
    }
  };
  pop.update = (dt) => {
    clock += dt;
    for (const s of slots) {
      if (!s.live) continue;
      if (!s.live.keep && clock > s.live.until) free(s); else place(s);
    }
  };
  return pop;
}
