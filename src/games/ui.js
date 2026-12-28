// Gemeinsames für die Spiele auf dem Monitor: Farben, Schrift, Federn, Knöpfe, Rekorde.
// Gezeichnet wird in einem festen Raster von PW × PH, egal wie fein die Textur ist.
import { rr } from '../models/util.js';
import { tr } from '../i18n.js';

export const PW = 1536;
export const PH = 756;
export const C = { bg: '#0b0b0d', panel: '#1a1a1f', cell: '#212127', line: 'rgba(255,255,255,.12)', text: '#f4f1ec', dim: '#9a9aa2', orange: '#ff5a3c', soft: '#ff8a70', gold: '#ffc35a' };
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
// Womit der Besucher gerade bedient, für die Hinweistexte (input.js führt es nach)
export const device = { touch: matchMedia('(pointer: coarse)').matches };
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a, b, t) => a + (b - a) * t;

export function text(ctx, str, x, y, { size = 24, weight = 400, color = C.text, align = 'left', base = 'middle' } = {}) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = base;
  ctx.fillText(str, x, y);
}
export function box(ctx, x, y, w, h, r, fill, stroke) {
  rr(ctx, x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
}
// Keyframe-Raute mit leicht runden Ecken, das Zeichen dieser Spiele
export function diamond(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r, y);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r, y);
  ctx.closePath();
  ctx.fillStyle = ctx.strokeStyle = fill;
  ctx.lineJoin = 'round';
  ctx.lineWidth = r * 0.36;
  ctx.fill();
  ctx.stroke();
}

// Feder statt Tween: x läuft auf «to» zu
export function spring(x = 0, k = 280, c = 24) {
  const s = { x, v: 0, to: x };
  s.step = (dt) => {
    if (calm) { s.x = s.to; s.v = 0; return; }
    s.v += ((s.to - s.x) * k - s.v * c) * dt;
    s.x += s.v * dt;
  };
  s.set = (v) => { s.x = s.to = v; s.v = 0; };
  return s;
}

// Knöpfe: jedes Bild neu gezeichnet und eingetragen, die Trefferflächen kommen aus derselben Zeile
export function createButtons() {
  let hits = [];
  let over = null;
  const lift = new Map();
  const get = (id) => lift.get(id) ?? lift.set(id, spring(0, 420, 30)).get(id);
  return {
    begin(dt) { hits = []; for (const [id, s] of lift) { s.to = over === id ? 1 : 0; s.step(dt); } },
    lift: (id) => get(id).x,
    area(id, x, y, w, h, act, pad = 0) { get(id); hits.push({ id, x: x - pad, y: y - pad, w: w + pad * 2, h: h + pad * 2, act }); },
    // cx = Mitte; gibt nichts zurück, zeichnet Pille mit Text
    pill(ctx, id, cx, cy, w, h, label, act, { primary = false, size = 26, pad = 6 } = {}) {
      const l = get(id).x;
      const k = 1 + l * 0.035;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(k, k);
      box(ctx, -w / 2, -h / 2, w, h, h / 2, primary ? (l > 0.5 ? '#ff6c50' : C.orange) : `rgba(255,255,255,${0.1 + l * 0.07})`);
      text(ctx, label, 0, 1, { size, weight: 650, align: 'center', color: primary ? '#1b0a05' : C.text });
      ctx.restore();
      this.area(id, cx - w / 2, cy - h / 2, w, h, act, pad);
    },
    at: (x, y) => hits.findLast((h) => x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) ?? null,
    hover(x, y) { const h = x == null ? null : this.at(x, y); over = h?.id ?? null; return !!h; },
    tap(x, y) { const h = this.at(x, y); h?.act(); return !!h; },
  };
}

// Rekorde bleiben im Browser des Besuchers
const KEY = 'nk-arcade';
let best = {};
try { best = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { /* privat: nur für diesen Besuch */ }
export const bestOf = (id) => (Number.isFinite(best[id]) ? best[id] : 0);
export function saveBest(id, n) {
  if (n <= bestOf(id)) return false;
  best[id] = n;
  try { localStorage.setItem(KEY, JSON.stringify(best)); } catch { /* egal */ }
  return true;
}

// Kopfzeile beider Spiele: links zurück zur Übersicht, Mitte frei, rechts Rekord (und Knopf)
export function header(ctx, btn, { big, onBack, right, left = 48, rightEnd = PW - 48 }) {
  const y = big ? 58 : 54;
  const h = big ? 80 : 50;
  const w = big ? 220 : 142;
  btn.pill(ctx, 'back', left + w / 2, y, w, h, tr('games.toList'), onBack, { size: big ? 42 : 23, pad: big ? 18 : 8 });
  if (right) text(ctx, right, rightEnd, y + 1, { size: big ? 42 : 23, weight: 500, color: C.dim, align: 'right' });
  return y;
}
