// Snake auf dem Monitor: Eingabe, Ablauf (Start, Spiel, Pause, Ende) und Zeichnen. Regeln in snake-core.js.
import { createSnake, autopilot, DIRS } from './snake-core.js';
import { smooth, drawSnake } from './snake-art.js';
import { C, PW, PH, calm, device, clamp, mix, text, box, diamond, spring, createButtons, header, bestOf, saveBest } from './ui.js';
import { tr } from '../i18n.js';
import { sfx } from '../audio/sound.js';

const KEYS = { arrowup: 'up', w: 'up', arrowdown: 'down', s: 'down', arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right' };
const GRACE = 0.1; // so lange vor dem Aufprall zählt eine späte Kurve noch
const LATE = 1; // so lange nach dem Ende gehört Wischen noch dem Spiel, sonst führte eine zu späte Kurve zum Tisch

export function createSnakeGame({ onExit, onChange }) {
  const btn = createButtons();
  const panel = spring(0, 190, 21); // Einblenden der Tafeln
  const pop = spring(0, 420, 16); // Punktzahl federt beim Fressen
  let big = false; // Handy: grosse Schrift, neue Spiele im groben Raster
  let grid = null; // bleibt bis zum Spielende, auch wenn das Handy gedreht wird
  let board = null; // Spielfeld als fertiges Bild
  let s = null;
  let mode = 'ready'; // ready | play | pause | count | over
  let t = 0; // Zeit im aktuellen Schritt
  let hold = 0; // Gnadenfrist vor dem Aufprall
  let since = 0; // Sekunden seit dem Moduswechsel
  let clock = 0;
  let angle = 0;
  let born = 0; // Alter des Futters
  let bite = null; // gefressen, aber der Kopf ist noch unterwegs dorthin: { x, y, n }
  let gulps = [];
  let bits = [];
  let record = false;
  let anchor = null; // Wischen: letzter Bezugspunkt in Bildschirmpixeln

  const at = (c) => [grid.x + (c.x + 0.5) * grid.cell, grid.y + (c.y + 0.5) * grid.cell];
  function setGrid() {
    if (grid?.coarse === big) return;
    const cell = big ? 70 : 44;
    const cols = big ? 20 : 28;
    const rows = big ? 9 : 14;
    grid = { coarse: big, cell, cols, rows, x: (PW - cols * cell) / 2, y: big ? 114 : 106 };
    board = null;
  }
  function paintBoard(scale) {
    const c = document.createElement('canvas');
    const pad = 10;
    c.width = Math.ceil((grid.cols * grid.cell + pad * 2) * scale);
    c.height = Math.ceil((grid.rows * grid.cell + pad * 2) * scale);
    const ctx = c.getContext('2d');
    ctx.scale(scale, scale);
    ctx.translate(pad, pad);
    const w = grid.cols * grid.cell;
    const h = grid.rows * grid.cell;
    box(ctx, -6, -6, w + 12, h + 12, 22, C.panel, C.line);
    ctx.save();
    box(ctx, 0, 0, w, h, 16);
    ctx.clip();
    ctx.fillStyle = C.cell;
    for (let y = 0; y < grid.rows; y++) for (let x = y % 2; x < grid.cols; x += 2) ctx.fillRect(x * grid.cell, y * grid.cell, grid.cell, grid.cell);
    ctx.restore();
    board = { c, pad, scale };
  }

  function setMode(m) {
    mode = m;
    since = 0;
    panel.set(0);
    panel.to = 1;
    onChange?.();
  }
  function fresh() {
    setGrid();
    s = createSnake(grid);
    t = hold = angle = born = 0;
    gulps = [];
    bits = [];
    bite = null;
    pop.set(0);
  }
  // Vorschau im Startbild: die Schlange dreht Runden am Rand, der Titel in der Mitte bleibt frei
  const rim = () => {
    const { cols, rows } = grid;
    const a = big ? 0 : 1;
    const list = [];
    for (let x = a; x < cols - a; x++) list.push({ x, y: a });
    for (let y = a + 1; y < rows - a; y++) list.push({ x: cols - 1 - a, y });
    for (let x = cols - 2 - a; x >= a; x--) list.push({ x, y: rows - 1 - a });
    for (let y = rows - 2 - a; y > a; y--) list.push({ x: a, y });
    return list;
  };
  let ring = [];
  function demo() {
    fresh();
    ring = rim();
    const n = big ? 7 : 9;
    s.cells = ring.slice(3, 3 + n).reverse();
    s.tail = ring[2];
    s.food = ring[Math.round(ring.length * 0.3)];
  }
  function lap() {
    const i = ring.findIndex((c) => c.x === s.cells[0].x && c.y === s.cells[0].y);
    const n = ring[(i + 1) % ring.length];
    s.dir = Object.values(DIRS).find((d) => d.x === n.x - s.cells[0].x && d.y === n.y - s.cells[0].y);
    const got = s.food.x === n.x && s.food.y === n.y;
    s.cells.unshift(n);
    s.tail = s.cells.pop();
    if (!got) return;
    gulps.push(0);
    born = 0;
    burst(n, C.soft, 9);
    s.food = ring[(i + 1 + Math.round(ring.length * (0.3 + Math.random() * 0.4))) % ring.length];
  }
  function start(dir) {
    fresh();
    if (dir === 'left') { // gleich nach links los: Startfeld spiegeln
      for (const c of [...s.cells, s.tail, s.food]) c.x = grid.cols - 1 - c.x;
      s.dir = DIRS.left;
      angle = Math.PI;
    }
    record = false;
    t = -0.35; // kurz ankommen, bevor es losgeht
    setMode('play');
  }
  const resume = () => setMode('count');
  function pause() {
    anchor = null;
    if (mode === 'play' || mode === 'count') setMode('pause');
  }
  function turn(name) {
    if (mode === 'play' || mode === 'count') return s.turn(DIRS[name]); // beim Zählen schon vorlenken
    return false;
  }

  const interval = () => 1 / (grid.coarse ? 5.2 + Math.min(5, s.score * 0.13) : 7.5 + Math.min(8, s.score * 0.16));
  function burst(c, color, n) {
    if (calm) return;
    const [x, y] = at(c);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.5;
      const v = grid.cell * (2.5 + Math.random() * 4);
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: grid.cell * (0.06 + Math.random() * 0.07), life: 1, color });
    }
  }
  // Die Regeln sind dem Bild ein Feld voraus: Wirkung erst zeigen, wenn der Kopf wirklich da ist
  function swallow() {
    if (!bite) return;
    if (bite.n === 3) sfx('bonus'); else sfx('eat', { n: s.eaten });
    gulps.push(0);
    if (bite.n === 1) born = 0;
    pop.v += 7;
    burst(bite, bite.n === 3 ? C.gold : C.soft, bite.n === 3 ? 16 : 9);
    bite = null;
  }
  function advance(dt) {
    t += dt;
    if (t > interval() * 0.6) swallow();
    if (t < interval()) return;
    // Wand oder Körper voraus und noch keine Kurve gedrückt: einen Wimpernschlag warten
    if (s.danger() && !s.queue.length && (hold += dt) < GRACE) { t = interval(); return; }
    t = Math.min(t - interval(), interval() * 0.5);
    hold = 0;
    const r = s.step();
    if (r === 'eat' || r === 'bonus' || r === 'won') {
      bite = { ...s.cells[0], n: r === 'bonus' ? 3 : 1 };
      if (r === 'won') swallow();
    }
    if (r === 'dead' || r === 'won') {
      t = interval();
      record = saveBest('snake', s.score);
      setMode('over');
      navigator.vibrate?.(60);
      sfx(r === 'won' ? 'bonus' : 'crash');
    }
  }

  function update(dt) {
    clock += dt;
    since += dt;
    born += dt;
    if (mode !== 'over' || since > (calm ? 0 : 0.75)) panel.step(dt);
    pop.step(dt);
    if (mode === 'count' && since > 1.35) setMode('play');
    if (mode === 'play') advance(dt);
    if (mode === 'ready' && !calm && (t += dt) >= interval()) { t -= interval(); lap(); }
    if (mode === 'play' || mode === 'ready') gulps = gulps.map((g) => g + dt * grid.cell * 11).filter((g) => g < (s.cells.length + 2) * grid.cell);
    for (const b of bits) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vx *= 1 - dt * 3.5;
      b.vy *= 1 - dt * 3.5;
      b.life -= dt * 1.9;
    }
    bits = bits.filter((b) => b.life > 0);
    const want = Math.atan2(s.dir.y, s.dir.x);
    const d = Math.atan2(Math.sin(want - angle), Math.cos(want - angle));
    angle += d * (1 - Math.exp(-dt * 20));
  }

  function item(ctx, c, color, k, left) {
    const [x, y] = at(c);
    const beat = calm ? 1 : 1 + Math.sin(clock * 4) * 0.05;
    const r = grid.cell * 0.27 * k * beat;
    if (r <= 0) return;
    ctx.fillStyle = color === C.gold ? 'rgba(255,195,90,.14)' : 'rgba(255,240,225,.09)';
    ctx.beginPath();
    ctx.arc(x, y, r * 2, 0, Math.PI * 2);
    ctx.fill();
    diamond(ctx, x, y, r, color);
    if (left !== undefined) { // Ring zeigt, wie lange der goldene Keyframe noch bleibt
      ctx.strokeStyle = color;
      ctx.lineWidth = grid.cell * 0.06;
      ctx.beginPath();
      ctx.arc(x, y, grid.cell * 0.52, -Math.PI / 2, -Math.PI / 2 + left * Math.PI * 2);
      ctx.stroke();
    }
  }

  function draw(ctx, dt, scale) {
    btn.begin(dt);
    if (!board || board.scale !== scale) paintBoard(scale);
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, PW, PH);
    const shake = mode === 'over' && !calm ? Math.exp(-since * 9) * Math.sin(since * 62) * grid.cell * 0.2 : 0;
    ctx.save();
    ctx.translate(shake * s.dir.x + shake * 0.3, shake * s.dir.y);
    ctx.drawImage(board.c, grid.x - board.pad, grid.y - board.pad, board.c.width / scale, board.c.height / scale);
    // Futter springt mit einem kleinen Überschwinger ins Feld
    const e = clamp(born / 0.4);
    const grow = calm ? 1 : 1 + 2.4 * (e - 1) ** 3 + 1.4 * (e - 1) ** 2;
    if (bite) item(ctx, bite, bite.n === 3 ? C.gold : '#fff1e4', 1);
    if (s.food && bite?.n !== 1) item(ctx, s.food, '#fff1e4', grow);
    if (s.bonus) item(ctx, s.bonus, C.gold, 1.05, s.bonus.left / s.bonus.total);
    // Schlange: Kopf und Schwanzende gleiten zwischen den Feldern
    const p = clamp(t / interval());
    const [c0, c1] = s.cells;
    const pts = [[mix(at(c1)[0], at(c0)[0], p), mix(at(c1)[1], at(c0)[1], p)], ...s.cells.slice(1).map(at)];
    const end = at(s.cells.at(-1));
    const tail = at(s.tail);
    pts.push([mix(tail[0], end[0], p), mix(tail[1], end[1], p)]);
    const gone = mode === 'over' && !s.won ? (calm ? 0 : clamp((since - 0.3) / 0.65)) : 0;
    const f = s.food && at(s.food);
    const near = f ? clamp(2.4 - Math.hypot(f[0] - pts[0][0], f[1] - pts[0][1]) / grid.cell) : 0;
    const path = smooth(pts, grid.cell);
    if (gone < 1) drawSnake(ctx, path, grid.cell, { angle, look: f, gulps, open: near, gone, grey: mode === 'over' && !s.won ? clamp(since * 6) * 0.75 : 0, blink: mode === 'over' ? 1 : calm ? 0 : clamp(1 - Math.abs((clock % 3.7) - 0.09) / 0.09) });
    for (const b of bits) {
      ctx.globalAlpha = clamp(b.life * 1.6);
      diamond(ctx, b.x, b.y, b.r * (0.5 + b.life * 0.5), b.color);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    hud(ctx);
    if (mode !== 'play') cover(ctx);
  }

  function hud(ctx) {
    const best = bestOf('snake');
    const live = mode === 'play' || mode === 'count' || mode === 'pause';
    const pw = big ? 84 : 50;
    const px = grid.x + grid.cols * grid.cell - pw / 2;
    const y = header(ctx, btn, { big, onBack: exit, left: grid.x, right: best ? tr('games.best', { n: Math.max(best, live ? s.score - (bite?.n ?? 0) : 0) }) : '', rightEnd: live ? px - pw / 2 - (big ? 30 : 20) : px + pw / 2 });
    if (!live) return;
    ctx.save();
    ctx.translate(PW / 2, y + 2);
    const k = 1 + Math.max(-0.1, pop.x) * 0.9;
    ctx.scale(k, k);
    text(ctx, String(s.score - (bite?.n ?? 0)), 0, 0, { size: big ? 86 : 58, weight: 750, align: 'center' });
    ctx.restore();
    if (mode === 'pause') return;
    btn.pill(ctx, 'pause', px, y, pw, pw, '', pause, { pad: big ? 24 : 8 });
    ctx.fillStyle = C.text;
    const u = pw / 50;
    ctx.fillRect(px - 8 * u, y - 9 * u, 5 * u, 18 * u);
    ctx.fillRect(px + 3 * u, y - 9 * u, 5 * u, 18 * u);
  }

  // Tafel über dem Spielfeld: Titel, Pause, Zählen, Ende
  function cover(ctx) {
    const k = clamp(panel.x, 0, 1.2);
    const cx = PW / 2;
    const cy = grid.y + (grid.rows * grid.cell) / 2;
    if (mode === 'count') {
      const n = 3 - Math.floor(since / 0.45);
      const q = (since % 0.45) / 0.45;
      ctx.globalAlpha = 1 - q * q;
      text(ctx, String(Math.max(1, n)), cx, cy, { size: (big ? 230 : 170) * (calm ? 1 : 1.15 - q * 0.25), weight: 750, align: 'center' });
      ctx.globalAlpha = 1;
      return;
    }
    ctx.globalAlpha = clamp(k);
    box(ctx, grid.x, grid.y, grid.cols * grid.cell, grid.rows * grid.cell, 16, mode === 'ready' ? 'rgba(11,11,13,.3)' : 'rgba(11,11,13,.76)');
    ctx.save();
    ctx.translate(cx, cy + (1 - k) * 26);
    const f = big ? 1.55 : 1;
    const row = (label, y, o) => text(ctx, label, 0, y * f, { align: 'center', ...o, size: o.size * (o.fix ? 1 : f) });
    // Knöpfe brauchen echte Koordinaten, darum ausserhalb der Verschiebung (sie ist nach dem Einfedern null)
    const buttons = [];
    if (mode === 'ready') {
      row('Snake', big ? -86 : -104, { size: big ? 92 : 104, weight: 780 });
      row(big ? tr('games.snakeShort') : tr('games.snakeHow'), big ? -18 : -22, { size: 27, color: '#d3d0cb' });
      buttons.push(['play', 0, big ? 64 : 60, 230, tr('games.play'), () => start(), true]);
      row(device.touch ? tr('games.snakeTouch') : tr('games.snakeKeys'), big ? 140 : 142, { size: big ? 25 : 21, color: C.dim });
    } else if (mode === 'pause') {
      row(tr('games.pause'), -74, { size: 84, weight: 780 });
      buttons.push(['go', -118, 44, 212, tr('games.resume'), resume, true], ['new', 118, 44, 212, tr('games.restart'), () => start()]);
      if (!big && !device.touch) row(tr('games.spaceGo'), 122, { size: 21, color: C.dim });
    } else {
      row(s.won ? tr('games.snakeWon') : record ? tr('games.record') : tr('games.over'), -136, { size: 34, weight: 650, color: record || s.won ? C.soft : '#d3d0cb' });
      row(String(s.score), -48, { size: 132, weight: 780 });
      buttons.push(['again', -118, 74, 212, tr('games.again'), () => start(), true], ['list', 118, 74, 212, tr('games.list'), exit]);
      if (!big && !device.touch) row(tr('games.spaceAgain'), 152, { size: 21, color: C.dim });
    }
    ctx.restore();
    const ready = mode !== 'over' || since > 0.75 || calm;
    if (ready) for (const [id, x, y, w, label, act, primary] of buttons) btn.pill(ctx, id, cx + x * f, cy + y * f + (1 - k) * 26, w * f, 58 * f, label, act, { primary, size: 26 * f });
    ctx.globalAlpha = 1;
  }

  function exit() { pause(); onExit(); }

  return {
    id: 'snake',
    title: 'Snake',
    enter(compact) {
      big = compact;
      if (mode === 'pause') return; // angefangenes Spiel wartet
      demo();
      setMode('ready');
    },
    // Fenster umgebaut oder Handy gedreht: nur die Schrift passt sich an, Spiel und Ergebnis bleiben
    resize(compact) {
      big = compact;
      if (mode === 'ready') demo();
    },
    update, draw, pause,
    settle: () => panel.set(1),
    get running() { return mode === 'play' || mode === 'count'; },
    // Wischen gehört dem Spiel: laufend, kurz nach dem Ende und auf dem Startbild (dort startet es)
    get swipes() { return this.running || (mode === 'over' && since < LATE) || (mode === 'ready' && device.touch); },
    get held() { return mode === 'pause'; },
    hideCursor: () => mode === 'play' || mode === 'count',
    key(key, repeat) {
      const k = key.toLowerCase();
      const dir = KEYS[k];
      if (dir) {
        if (mode === 'ready' && !repeat) { start(dir); turn(dir); } else if (!repeat) turn(dir);
        return true;
      }
      if (k !== ' ' && k !== 'enter' && k !== 'p') return false;
      if (repeat) return true;
      if (mode === 'play' || mode === 'count') { if (k !== 'enter') pause(); } else if (mode === 'pause') resume();
      else if (k !== 'p' && (mode === 'ready' || since > 0.6)) start();
      return true;
    },
    // Jede Berührung auf der ganzen Szene steuert. px = Bildschirmpixel
    down(p, px) {
      if (!this.swipes) return false;
      anchor = { ...px, moved: false };
      return true;
    },
    move(p, px) {
      if (!anchor) return;
      const dx = px.x - anchor.x;
      const dy = px.y - anchor.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 16) return;
      const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
      if (mode === 'ready') start(dir);
      turn(dir);
      anchor = { ...px, moved: true }; // neu ansetzen: mehrere Kurven ohne loszulassen
    },
    // true = es war nur ein Tippen auf dem Startbild, der Klick geht normal weiter
    up(p, tapped) {
      const still = anchor && !anchor.moved;
      anchor = null;
      if (!still || !tapped) return false;
      if (mode === 'ready') return true;
      if (!(p && btn.tap(p.x, p.y))) pause(); // Tippen oder Klicken ohne Ziel
      return false;
    },
    tap: (x, y) => btn.tap(x, y),
    hover: (x, y) => btn.hover(x, y),
    state: () => ({ mode, score: s?.score, eaten: s?.eaten, best: bestOf('snake'), length: s?.cells.length, head: s?.cells[0], dir: s && Object.keys(DIRS).find((k) => DIRS[k] === s.dir), food: s?.food, cols: grid?.cols, rows: grid?.rows, plan: s && (mode === 'play' || mode === 'count') ? Object.keys(DIRS).find((k) => DIRS[k] === autopilot(s)) : null }),
  };
}
