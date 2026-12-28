// Arcade: vierter Tab auf dem Monitor. Startseite mit zwei Spielen, gezeichnet auf eine eigene Fläche knapp vor dem
// Bildschirm. So muss pro Bild nur diese Textur neu geladen werden, und nur solange man davor sitzt.
import * as THREE from 'three';
import { screenMat } from '../models/util.js';
import { layoutName } from '../layout.js';
import { createSnakeGame } from './snake.js';
import { createEaseGame } from './ease.js';
import { ease } from './ease-core.js';
import { smooth, drawSnake } from './snake-art.js';
import { C, PW, PH, calm, device, text, box, diamond, createButtons, bestOf } from './ui.js';
import { tr } from '../i18n.js';

const light = new URLSearchParams(location.search).has('lite') || matchMedia('(pointer: coarse)').matches;
const SCALE = light ? 0.7 : 1; // Handy: kleinere Textur, der Bildschirm ist dort nur gut 700 Pixel breit

export function createArcade(screen, rect, onChange) {
  const c = document.createElement('canvas');
  c.width = Math.round(PW * SCALE);
  c.height = Math.round(PH * SCALE);
  const ctx = c.getContext('2d', { alpha: false });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const mat = screenMat(tex);
  mat.roughness = 0.7; // wie der Bildschirm selbst
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(rect.half * 2, rect.top - rect.bottom), mat);
  mesh.position.set(0, (rect.top + rect.bottom) / 2, 0.0005);
  mesh.name = 'arcade';
  mesh.userData.fx = true; // kein Hover-Umriss, kein eigenes Ziel
  mesh.raycast = () => {};
  mesh.visible = false;
  screen.add(mesh);

  const btn = createButtons();
  const exit = () => { game = null; onChange(); };
  const games = [createSnakeGame({ onExit: exit, onChange }), createEaseGame({ onExit: exit, onChange })];
  const INFO = {
    snake: { line: tr('games.snakeLine'), go: tr('games.play') },
    ease: { line: tr('games.easeLine'), go: tr('games.play') },
  };
  let game = null; // null = Startseite
  let live = false;
  let ran = false;
  let big = false;
  let tall = innerHeight > innerWidth;
  let stale = true; // muss neu gezeichnet werden, auch wenn niemand davor sitzt
  let clock = 0;
  let pick = -1; // Auswahl per Tastatur
  let seen = { x: 0, y: 0 }; // letzte Mausposition

  function open(i) {
    game = games[i];
    btn.hover(null);
    document.activeElement?.blur?.(); // Leertaste soll keinen Knopf der Leiste auslösen
    game.enter(big);
    onChange();
  }

  // ---------- Startseite ----------
  function snakeArt(x, y, w, h) {
    const cell = big ? 62 : 46;
    // geschlossene Bahn, auf der die Schlange ihre Runden dreht
    const cols = 9;
    const rows = 3;
    const loop = [];
    for (let i = 0; i < cols; i++) loop.push([i, 0]);
    for (let j = 1; j < rows; j++) loop.push([cols - 1, j]);
    for (let i = cols - 2; i > 5; i--) loop.push([i, rows - 1]);
    loop.push([6, 1], [5, 1], [4, 1], [3, 1], [3, 2], [2, 2], [1, 2], [0, 2], [0, 1]);
    const ox = x + w / 2 - ((cols - 1) * cell) / 2;
    const oy = y + h / 2 - ((rows - 1) * cell) / 2;
    const P = (k) => { const [a, b] = loop[((k % loop.length) + loop.length) % loop.length]; return [ox + a * cell, oy + b * cell]; };
    const s = calm ? 5 : clock * 4.2;
    const i = Math.floor(s);
    const f = s - i;
    const lerp = (a, b) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    const LEN = 9;
    const pts = [lerp(P(i), P(i + 1))];
    for (let k = 0; k < LEN; k++) pts.push(P(i - k));
    pts.push(lerp(P(i - LEN), P(i - LEN + 1)));
    const a = P(i);
    const b = P(i + 1);
    const n = P(i + 2);
    const a0 = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const turn = Math.atan2(n[1] - b[1], n[0] - b[0]) - a0;
    const k = Math.max(0, (f - 0.55) / 0.45);
    const target = P(i + 4);
    diamond(ctx, ...target, cell * 0.24, '#fff1e4');
    drawSnake(ctx, smooth(pts, cell), cell, { angle: a0 + Math.atan2(Math.sin(turn), Math.cos(turn)) * k * k, look: target });
  }
  function easeArt(x, y, w, h) {
    const cv = [0.34, 1.42, 0.64, 1];
    const gw = big ? 420 : 340;
    const gh = big ? 190 : 150;
    const gx = x + w / 2 - gw / 2;
    const gy = y + h / 2 + gh / 2 + 14;
    const X = (v) => gx + v * gw;
    const Y = (v) => gy - v * gh;
    ctx.strokeStyle = C.line;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const v of [0, 1]) { ctx.moveTo(X(-0.15), Y(v)); ctx.lineTo(X(1.15), Y(v)); }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,240,225,.4)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(X(0), Y(0)); ctx.lineTo(X(cv[0]), Y(cv[1]));
    ctx.moveTo(X(1), Y(1)); ctx.lineTo(X(cv[2]), Y(cv[3]));
    ctx.stroke();
    ctx.strokeStyle = C.orange;
    ctx.lineWidth = big ? 11 : 8;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(X(0), Y(0));
    for (let i = 1; i <= 60; i++) ctx.lineTo(X(i / 60), Y(ease(cv, i / 60)));
    ctx.stroke();
    ctx.fillStyle = C.soft;
    for (const i of [0, 2]) {
      ctx.beginPath();
      ctx.arc(X(cv[i]), Y(cv[i + 1]), big ? 16 : 12, 0, Math.PI * 2);
      ctx.fill();
    }
    const u = calm ? 0.35 : Math.min(1, (clock % 2.1) / 1.4);
    diamond(ctx, X(u), Y(ease(cv, u)), big ? 22 : 17, '#fff1e4');
  }
  function home(dt) {
    btn.begin(dt);
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, PW, PH);
    const y0 = big ? 78 : 84;
    text(ctx, 'Arcade', 64, y0, { size: big ? 84 : 64, weight: 780 });
    text(ctx, tr('games.tagline'), PW - 64, y0 + 6, { size: big ? 38 : 25, color: C.dim, align: 'right' });
    const w = 692;
    const y = big ? 154 : 158;
    const h = big ? 562 : 540;
    games.forEach((g, i) => {
      const x = 64 + i * (w + 24);
      const id = `card${i}`;
      const l = Math.max(btn.lift(id), pick === i ? 1 : 0);
      ctx.save();
      ctx.translate(x + w / 2, y + h / 2);
      ctx.scale(1 + l * 0.012, 1 + l * 0.012);
      ctx.translate(-x - w / 2, -y - h / 2);
      box(ctx, x, y, w, h, 28, l > 0.4 ? '#1b1b1f' : C.panel, pick === i ? C.orange : C.line);
      const ah = h - (big ? 214 : 176);
      if (g.id === 'snake') snakeArt(x, y, w, ah); else easeArt(x, y, w, ah);
      const ty = y + ah + (big ? 40 : 34);
      text(ctx, g.title, x + 36, ty, { size: big ? 60 : 42, weight: 740 });
      const best = bestOf(g.id);
      if (!big) text(ctx, INFO[g.id].line, x + 36, ty + 44, { size: 23, color: C.dim });
      text(ctx, g.held ? tr('games.started') : best ? tr('games.best', { n: best }) : big ? tr('games.noBest') : device.touch ? tr('games.noBest') : tr('games.key', { n: i + 1 }), x + 36, ty + (big ? 82 : 92), { size: big ? 40 : 21, weight: 500, color: g.held ? C.soft : C.dim });
      const bw = big ? 226 : 168;
      const bh = big ? 92 : 56;
      box(ctx, x + w - 36 - bw, y + h - 36 - bh, bw, bh, bh / 2, l > 0.4 ? C.orange : 'rgba(255,255,255,.1)');
      text(ctx, g.held ? tr('games.resume') : INFO[g.id].go, x + w - 36 - bw / 2, y + h - 35 - bh / 2, { size: big ? 42 : 25, weight: 650, align: 'center', color: l > 0.4 ? '#1b0a05' : C.text });
      ctx.restore();
      btn.area(id, x, y, w, h, () => open(i));
    });
  }

  function render(dt) {
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    if (game) game.draw(ctx, dt, SCALE); else home(dt);
    tex.needsUpdate = true;
    stale = false;
  }

  document.addEventListener('visibilitychange', () => { if (document.hidden) game?.pause(); });
  addEventListener('blur', () => game?.pause());

  return {
    // jedes Bild: shown = Tab ist offen, focused = Monitor in der Nahansicht
    tick(dt, shown, focused) {
      mesh.visible = shown;
      const now = shown && focused;
      if (now !== live) {
        live = now;
        stale = true;
        document.body.classList.toggle('arcade-live', live);
        if (live) document.activeElement?.blur?.(); // «Arbeiten» hält sonst den Fokus und damit die Leertaste
        else {
          game?.pause(); // verlassen = Pause, weiter geht es nur auf Wunsch
          game?.settle(); // aus der Ferne steht das Bild still: Tafel sofort ganz zeigen
          btn.hover(null);
          game?.hover(null);
          pick = -1;
          if (game && !game.held) game = null;
        }
      }
      const run = live && !!(game?.running || game?.swipes);
      if (run !== ran) document.body.classList.toggle('arcade-run', (ran = run)); // blendet «Nach oben wischen» aus
      const compact = layoutName() === 'mobile' || innerHeight < 500; // auch Handy quer: dort ist der Bildschirm ebenso klein
      if (tall !== innerHeight > innerWidth) { tall = !tall; game?.pause(); } // Handy gedreht: hoch und quer sind beide kompakt
      if (compact !== big) { big = compact; stale = true; game?.pause(); game?.resize(big); }
      if (live) {
        clock += dt;
        game?.update(dt);
        render(dt);
      } else if (shown && stale) render(0);
    },
    pause: () => game?.pause(),
    tap(x, y) { return game ? game.tap(x, y) : btn.tap(x, y); },
    hover(x, y) {
      if (x != null && Math.hypot(x - seen.x, y - seen.y) > 3) { pick = -1; seen = { x, y }; } // Maus bewegt: Tastaturauswahl weg
      return game ? game.hover(x, y) : btn.hover(x, y);
    },
    // Taste verarbeitet? Dann bekommt der Rest der Seite sie nicht
    key(key, repeat) {
      if (game) return game.key(key, repeat);
      const n = '12'.indexOf(key);
      if (key.length === 1 && n >= 0) { open(n); return true; }
      if (key === 'ArrowDown' || key === 'ArrowUp') { pick = key === 'ArrowDown' ? (pick + 1) % games.length : (pick <= 0 ? games.length : pick) - 1; return true; }
      // Karten liegen nebeneinander: ist eine gewählt, wechseln auch links und rechts. Ohne Auswahl geht es zum nächsten Objekt
      if (pick >= 0 && (key === 'ArrowLeft' || key === 'ArrowRight')) { pick = key === 'ArrowRight' ? games.length - 1 : 0; return true; }
      if (key === 'Enter' && pick >= 0) { open(pick); return true; }
      return false;
    },
    down: (p, px) => !!game?.down(p, px),
    move: (p, px) => game?.move(p, px),
    up: (p, tapped) => game?.up(p, tapped),
    get live() { return live; },
    get running() { return live && !!game?.running; },
    get held() { return !!game?.held; },
    get hideCursor() { return live && !!game?.hideCursor(); },
    get hint() { return game ? game.title : 'Arcade'; },
    state: () => ({ view: game?.id ?? 'home', live, running: live && !!game?.running, ...(game?.state() ?? {}) }),
  };
}
