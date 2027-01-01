// «Easy Ease»: eine Bewegung nachbauen. Oben läuft die Vorlage, unten die eigene; die Kurve links wird an zwei Griffen gezogen.
// Rechnung in ease-core.js.
import { ease, rate, limit, makeRounds, ROUNDS, Y_MIN, Y_MAX } from './ease-core.js';
import { C, PW, PH, calm, device, clamp, mix, text, box, diamond, spring, createButtons, header, bestOf, saveBest } from './ui.js';
import { tr } from '../i18n.js';
import { sfx } from '../audio/sound.js';

const START = [0.25, 0.25, 0.75, 0.75];
const RUN = 1.25; // Sekunden pro Bewegung
const REST = 0.55;
const STEPS = 14; // so viele Bilder zeigt die Spur
const short = (n) => (n >= 95 ? tr('games.perfect') : n >= 85 ? tr('games.near') : n >= 55 ? tr('games.almost') : tr('games.notYet')); // Handy
const word = (n) => (n >= 95 ? tr('games.perfectLong') : n >= 85 ? tr('games.nearLong') : n >= 55 ? tr('games.almostLong') : tr('games.notYetLong'));

export function createEaseGame({ onExit, onChange }) {
  const btn = createButtons();
  const panel = spring(0, 190, 21);
  const grab = [spring(0, 380, 22), spring(0, 380, 22)];
  let big = false;
  let mode = 'ready'; // ready | play | reveal | over
  let rounds = makeRounds();
  let n = 0;
  let mine = [...START];
  let back = null; // Kurve gleitet zur Ausgangslage zurück
  let scores = [];
  let clock = 0;
  let since = 0;
  let sel = 0; // Griff für die Tastatur
  let keysUsed = false;
  let drag = null;
  let record = false;
  // Editor links: X = Zeit, Y = Weg
  const E = { x: 48, y: 106, w: 620, h: 602, ux: 440, uy: 262 };
  E.gx = E.x + (E.w - E.ux) / 2;
  E.gy = E.y + (E.h - E.uy * (Y_MAX - Y_MIN)) / 2;
  const px = (x) => E.gx + x * E.ux;
  const py = (y) => E.gy + (Y_MAX - y) * E.uy;
  // Bahnen rechts
  const L = { x: 700, w: 788, h: 206, y1: 106, y2: 326 };
  const lx = (v) => L.x + 190 + v * (L.w - 380);

  function setMode(m) {
    mode = m;
    since = 0;
    drag = null;
    panel.set(0);
    panel.to = 1;
    onChange?.();
  }
  function start() {
    rounds = makeRounds();
    n = 0;
    scores = [];
    clock = 0;
    record = false;
    mine = [...START];
    back = null;
    setMode('play');
  }
  function submit() {
    if (mode !== 'play') return;
    scores.push(rate(rounds[n].curve, mine));
    sfx('score', { k: scores.at(-1) / 100 });
    clock = 0;
    setMode('reveal');
  }
  function next() {
    if (mode !== 'reveal') return;
    if (n + 1 >= ROUNDS) {
      record = saveBest('ease', sum());
      setMode('over');
      return;
    }
    n++;
    back = [...START];
    clock = 0;
    setMode('play');
  }
  const sum = () => scores.reduce((a, b) => a + b, 0);
  const exit = () => { drag = null; onExit(); };

  function update(dt) {
    clock += dt;
    since += dt;
    panel.step(dt);
    grab.forEach((g, i) => { g.to = drag?.i === i ? 1 : 0; g.step(dt); });
    if (back) {
      const k = calm ? 1 : 1 - Math.exp(-dt * 12);
      mine = mine.map((v, i) => v + (back[i] - v) * k);
      if (mine.every((v, i) => Math.abs(v - back[i]) < 0.002)) { mine = back; back = null; }
    }
  }

  function curve(ctx, c, to = 1) {
    ctx.beginPath();
    ctx.moveTo(px(0), py(0));
    for (let i = 1; i <= 90 * to; i++) ctx.lineTo(px(i / 90), py(ease(c, i / 90)));
  }
  function editor(ctx) {
    box(ctx, E.x, E.y, E.w, E.h, 22, C.panel, C.line);
    ctx.save();
    box(ctx, E.x, E.y, E.w, E.h, 22);
    ctx.clip();
    ctx.fillStyle = C.cell;
    ctx.fillRect(px(0), py(1), E.ux, E.uy);
    ctx.strokeStyle = C.line;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 4; i++) { ctx.moveTo(px(i / 4), py(0)); ctx.lineTo(px(i / 4), py(1)); }
    for (const y of [0, 0.5, 1]) { ctx.moveTo(px(0), py(y)); ctx.lineTo(px(1), py(y)); }
    ctx.stroke();
    text(ctx, tr('games.time'), px(1), py(0) + (big ? 38 : 24), { size: big ? 32 : 18, color: C.dim, align: 'right' });
    text(ctx, tr('games.way'), px(0), py(1) - (big ? 32 : 20), { size: big ? 32 : 18, color: C.dim });
    const show = mode === 'reveal' || mode === 'over';
    if (show) {
      const k = calm ? 1 : clamp(since / 0.7);
      const q = 1 - (1 - k) ** 3;
      ctx.strokeStyle = '#fff1e4';
      ctx.lineWidth = big ? 10 : 7;
      ctx.lineCap = 'round';
      curve(ctx, rounds[n].curve, q);
      ctx.stroke();
    }
    ctx.strokeStyle = C.orange;
    ctx.lineWidth = big ? 10 : 7;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.globalAlpha = show ? 0.75 : 1;
    curve(ctx, mine);
    ctx.stroke();
    ctx.globalAlpha = 1;
    // Abspielmarke auf der eigenen Kurve
    const u = clamp(phase() / RUN);
    ctx.fillStyle = C.text;
    ctx.beginPath();
    ctx.arc(px(u), py(ease(mine, u)), big ? 12 : 8, 0, Math.PI * 2);
    ctx.fill();
    for (const [x, y] of [[0, 0], [1, 1]]) diamond(ctx, px(x), py(y), big ? 17 : 12, '#fff1e4');
    if (!show) for (const i of [0, 1]) {
      const hx = px(mine[i * 2]);
      const hy = py(mine[i * 2 + 1]);
      ctx.strokeStyle = 'rgba(255,240,225,.45)';
      ctx.lineWidth = big ? 5 : 3;
      ctx.beginPath();
      ctx.moveTo(px(i), py(i));
      ctx.lineTo(hx, hy);
      ctx.stroke();
      const r = (big ? 26 : 16) * (1 + grab[i].x * 0.3 + btn.lift(`h${i}`) * 0.12);
      ctx.fillStyle = C.soft;
      ctx.beginPath();
      ctx.arc(hx, hy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = big ? 7 : 4;
      ctx.strokeStyle = C.panel;
      ctx.stroke();
      if (keysUsed && sel === i) {
        ctx.strokeStyle = C.text;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(hx, hy, r + 8, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (mode === 'play') btn.area(`h${i}`, hx - 30, hy - 30, 60, 60, () => {}, big ? 30 : 6);
    }
    ctx.restore();
  }

  const phase = () => clock % (RUN + REST);
  function lane(ctx, y, label, c, color) {
    box(ctx, L.x, y, L.w, L.h, 22, C.panel, C.line);
    text(ctx, label, L.x + 30, y + (big ? 42 : 34), { size: big ? 38 : 22, weight: 600, color: C.dim });
    const cy = y + L.h * (big ? 0.64 : 0.58);
    ctx.strokeStyle = C.line;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (const v of [0, 1]) { ctx.moveTo(lx(v), cy - 46); ctx.lineTo(lx(v), cy + 46); }
    ctx.stroke();
    // Spur: gleiche Zeitabstände, wie die Punkte am Bewegungspfad in After Effects
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.5;
    for (let i = 0; i <= STEPS; i++) {
      ctx.beginPath();
      ctx.arc(lx(ease(c, i / STEPS)), cy, big ? 9 : 6, 0, Math.PI * 2);
      ctx.fill();
    }
    const t = phase();
    const u = t / RUN;
    ctx.globalAlpha = calm ? 1 : clamp(t / 0.12) * clamp((RUN + REST - t) / 0.14);
    diamond(ctx, lx(ease(c, u)), cy, big ? 40 : 32, color);
    ctx.globalAlpha = 1;
  }

  function draw(ctx, dt) {
    btn.begin(dt);
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, PW, PH);
    const y = big ? 58 : 54;
    header(ctx, btn, { big, onBack: exit, right: bestOf('ease') ? tr('games.best', { n: bestOf('ease') }) : '' });
    if (mode === 'ready') return intro(ctx);
    if (mode === 'over') return result(ctx);
    // Fortschritt: fünf Rauten
    for (let i = 0; i < ROUNDS; i++) diamond(ctx, PW / 2 + (i - 2) * (big ? 62 : 40), y, (big ? 17 : 11) * (i === n ? 1.25 : 1), i < n || (i === n && mode === 'reveal') ? C.orange : i === n ? '#fff1e4' : '#34343a');
    editor(ctx);
    lane(ctx, L.y1, tr('games.target'), rounds[n].curve, '#fff1e4');
    lane(ctx, L.y2, tr('games.yours'), mine, C.orange);
    const by = 628;
    const bw = big ? 300 : 210;
    const bh = big ? 96 : 60;
    const o = { primary: true, size: big ? 42 : 26, pad: 14 };
    if (mode === 'play') {
      text(ctx, big ? tr('games.handlesShort') : tr('games.handles1'), L.x + 6, big ? by : by - 17, { size: big ? 38 : 25, color: '#d3d0cb' });
      if (!big) text(ctx, tr('games.handles2'), L.x + 6, by + 17, { size: 25, color: '#d3d0cb' });
      btn.pill(ctx, 'ok', L.x + L.w - bw / 2, by, bw, bh, tr('games.compare'), submit, o);
      return;
    }
    const k = clamp(panel.x, 0, 1.2);
    const pts = scores.at(-1);
    ctx.globalAlpha = clamp(k);
    const up = calm ? 1 : 1 - (1 - clamp(since / 0.7)) ** 3;
    text(ctx, `${Math.round(pts * up)}`, L.x + 6, by, { size: big ? 100 : 84, weight: 780 });
    const w = ctx.measureText(String(pts)).width;
    text(ctx, big ? short(pts) : word(pts), L.x + 32 + w, by - (big ? 24 : 16), { size: big ? 36 : 26, weight: 600 });
    text(ctx, rounds[n].name, L.x + 32 + w, by + (big ? 24 : 18), { size: big ? 32 : 22, color: C.dim });
    ctx.globalAlpha = 1;
    btn.pill(ctx, 'next', L.x + L.w - bw / 2, by, bw, bh, n + 1 < ROUNDS ? tr('games.nextRound') : tr('games.result'), next, o);
  }

  function intro(ctx) {
    const k = clamp(panel.x, 0, 1.2);
    const f = big ? 1.5 : 1;
    const cx = PW / 2;
    // Vorschau: ein Keyframe läuft auf einer Bahn hin
    const demo = [0.34, 1.42, 0.64, 1];
    const u = phase() / RUN;
    const vx = (v) => cx - 230 * f + v * 460 * f;
    const y0 = big ? 172 : 214;
    ctx.fillStyle = C.orange;
    for (let i = 0; i <= STEPS; i++) {
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.arc(vx(ease(demo, i / STEPS)), y0, 6 * f, 0, Math.PI * 2);
      ctx.fill();
    }
    const t = phase();
    ctx.globalAlpha = calm ? 1 : clamp(t / 0.12) * clamp((RUN + REST - t) / 0.14);
    diamond(ctx, vx(calm ? 1 : ease(demo, u)), y0, 34 * f, C.orange);
    ctx.globalAlpha = clamp(k);
    const dy = (1 - k) * 26;
    const o = { align: 'center' };
    text(ctx, 'Easy Ease', cx, y0 + 148 * f + dy, { ...o, size: 104 * f, weight: 780 });
    text(ctx, big ? tr('games.easeShort') : tr('games.easeHow'), cx, y0 + 230 * f + dy, { ...o, size: 27 * f, color: '#d3d0cb' });
    btn.pill(ctx, 'play', cx, y0 + 312 * f + dy, 230 * f, 58 * f, tr('games.play'), start, { primary: true, size: 26 * f });
    if (!big) text(ctx, device.touch ? tr('games.easeTouch') : tr('games.easeKeys'), cx, y0 + 394 + dy, { ...o, size: 21, color: C.dim });
    ctx.globalAlpha = 1;
  }

  function result(ctx) {
    const k = clamp(panel.x, 0, 1.2);
    const f = big ? 1.4 : 1;
    const cx = PW / 2;
    const y0 = big ? 150 : 180;
    const total = sum();
    ctx.globalAlpha = clamp(k);
    text(ctx, record ? tr('games.record') : tr('games.result'), cx, y0, { align: 'center', size: 34 * f, weight: 650, color: record ? C.soft : '#d3d0cb' });
    const up = calm ? 1 : 1 - (1 - clamp(since / 0.9)) ** 3;
    text(ctx, String(Math.round(total * up)), cx, y0 + 96 * f, { align: 'center', size: 140 * f, weight: 780 });
    text(ctx, tr('games.of500'), cx, y0 + 182 * f, { align: 'center', size: 25 * f, color: C.dim });
    ctx.globalAlpha = 1;
    // Pro Runde ein Balken, wächst gestaffelt
    const bw = 96 * f;
    scores.forEach((s, i) => {
      const x = cx + (i - 2) * (bw + 24 * f) - bw / 2;
      const y = y0 + 236 * f;
      const q = calm ? 1 : 1 - (1 - clamp((since - 0.15 - i * 0.08) / 0.6)) ** 3;
      box(ctx, x, y, bw, 12 * f, 6 * f, '#26262b');
      if (s * q > 0.5) box(ctx, x, y, Math.max(12 * f, (bw * s * q) / 100), 12 * f, 6 * f, C.orange);
      text(ctx, String(s), x + bw / 2, y + 38 * f, { size: 22 * f, align: 'center', color: C.dim });
    });
    const by = y0 + (big ? 350 : 372) * f;
    btn.pill(ctx, 'again', cx - 118 * f, by, 212 * f, 58 * f, tr('games.again'), start, { primary: true, size: 26 * f });
    btn.pill(ctx, 'list', cx + 118 * f, by, 212 * f, 58 * f, tr('games.list'), exit, { size: 26 * f });
  }

  return {
    id: 'ease',
    title: 'Easy Ease',
    enter(compact) {
      big = compact;
      clock = 0;
      if (mode === 'ready' || mode === 'over') setMode('ready'); // angefangene Runde bleibt stehen
    },
    resize(compact) { big = compact; },
    update, draw,
    pause() { drag = null; },
    settle: () => panel.set(1),
    get running() { return mode === 'play' || mode === 'reveal'; },
    get held() { return this.running; },
    hideCursor: () => false,
    key(key, repeat) {
      const k = key.toLowerCase();
      if (k === 'enter') {
        if (repeat) return true;
        if (mode === 'play') submit(); else if (mode === 'reveal') next(); else start();
        return true;
      }
      const d = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, 1], arrowdown: [0, -1] }[k];
      if (k !== ' ' && !d) return false;
      if (mode === 'play') {
        if (k === ' ') { if (!repeat && keysUsed) sel = 1 - sel; } else {
          back = null;
          mine[sel * 2] += d[0] * 0.02;
          mine[sel * 2 + 1] += d[1] * 0.02;
          mine = limit(mine);
        }
        keysUsed = true;
      } else if (k === ' ' && !repeat) { if (mode === 'reveal') next(); else start(); }
      return true;
    },
    // Griff packen: der nächste zählt, der Abstand zum Finger bleibt (so verdeckt er den Griff nicht)
    down(p) {
      if (mode !== 'play' || !p || p.x < E.x || p.x > E.x + E.w || p.y < E.y || p.y > E.y + E.h) return false;
      back = null;
      keysUsed = false;
      const d = [0, 1].map((i) => Math.hypot(p.x - px(mine[i * 2]), p.y - py(mine[i * 2 + 1])));
      const i = d[0] <= d[1] ? 0 : 1;
      if (!big && d[i] > 70) return true; // Maus: nur am Griff selbst
      sel = i;
      drag = { i, dx: mine[i * 2] - (p.x - E.gx) / E.ux, dy: mine[i * 2 + 1] - (Y_MAX - (p.y - E.gy) / E.uy) };
      return true;
    },
    move(p) {
      if (!drag || !p) return;
      mine[drag.i * 2] = (p.x - E.gx) / E.ux + drag.dx;
      mine[drag.i * 2 + 1] = Y_MAX - (p.y - E.gy) / E.uy + drag.dy;
      mine = limit(mine);
    },
    up() { drag = null; },
    tap: (x, y) => btn.tap(x, y),
    hover: (x, y) => btn.hover(x, y) || !!drag,
    state: () => ({ mode, round: n, scores: [...scores], total: sum(), best: bestOf('ease'), curve: [...mine], target: rounds[n].curve, handles: [0, 1].map((i) => ({ x: px(mine[i * 2]), y: py(mine[i * 2 + 1]) })), goal: [0, 1].map((i) => ({ x: px(rounds[n].curve[i * 2]), y: py(rounds[n].curve[i * 2 + 1]) })) }),
  };
}
