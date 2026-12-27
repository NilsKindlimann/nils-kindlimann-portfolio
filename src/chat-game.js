// Kleine Runde Snake im Kontakt-Chat: 3 Keyframes sammeln, dann kommt die Prüfung von Add Captcha.
// Das Spiel ist Spass und keine Sicherheit (der Browser könnte schummeln). Geprüft wird auf dem Server (server/cap.js).
// Bewusst nachsichtig: Es startet erst mit der ersten Eingabe, ein Crash kostet keine Punkte, und man darf überspringen.
import { createSnake, DIRS } from './games/snake-core.js';
import { drawSnake, smooth } from './games/snake-art.js';
import { C, diamond } from './games/ui.js';

const COLS = 11;
const ROWS = 8;
const GOAL = 3;
const STEP = 0.21; // Sekunden pro Feld, langsamer als in der Arcade
const CELL = 48; // Zeichenraster, die Anzeige skaliert per CSS
const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' };
const DELTA = { up: -Math.PI / 2, down: Math.PI / 2, left: Math.PI, right: 0 };

/** Hängt das Spiel an «parent» und löst auf, sobald es geschafft oder übersprungen ist: 'won' | 'skipped' | 'gone' (Chat neu gestartet) */
export function playCaptchaGame(parent, { focus = false } = {}) {
  const el = document.createElement('div');
  el.className = 'bubble them cap-game';
  el.innerHTML = `<div class="cg-top"><b>Snake</b><span class="cg-dots" aria-hidden="true">${'<i></i>'.repeat(GOAL)}</span></div>
    <canvas width="${COLS * CELL}" height="${ROWS * CELL}" tabindex="0" role="application" aria-label="Snake: mit den Pfeiltasten ${GOAL} Punkte sammeln. Ohne Spiel geht es mit dem Knopf darunter weiter."></canvas>
    <div class="cg-foot"><span class="cg-tip" role="status">${matchMedia('(pointer: coarse)').matches ? 'Wischen zum Starten' : 'Pfeiltasten oder ziehen'}</span><button type="button">Überspringen</button></div>`;
  const canvas = el.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const tip = el.querySelector('.cg-tip');
  const dots = [...el.querySelectorAll('.cg-dots i')];
  let game = createSnake({ cols: COLS, rows: ROWS });
  let score = 0;
  let running = false;
  let crash = 0; // Restzeit der Pause nach einem Crash
  let acc = 0;
  let last = 0;
  let raf = 0;

  function draw(part) {
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = C.cell;
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) { ctx.beginPath(); ctx.arc((x + 0.5) * CELL, (y + 0.5) * CELL, 2.5, 0, 7); ctx.fill(); }
    const px = (c) => [(c.x + 0.5) * CELL, (c.y + 0.5) * CELL];
    if (game.food) diamond(ctx, ...px(game.food), CELL * 0.22, C.gold);
    // weich zwischen zwei Feldern: der Kopf schiebt sich vor, das Schwanzende zieht nach
    const cells = game.cells.map(px);
    const between = (a, b) => [a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part];
    const pts = [between(cells[1], cells[0]), ...cells.slice(1), between(px(game.tail), cells.at(-1))];
    const dir = Object.keys(DIRS).find((k) => DIRS[k] === game.dir);
    drawSnake(ctx, smooth(pts, CELL), CELL, { angle: DELTA[dir], look: game.food && px(game.food), grey: crash ? 0.8 : 0 });
  }

  return new Promise((resolve) => {
    const end = (how) => {
      cancelAnimationFrame(raf);
      el.classList.add('done');
      canvas.tabIndex = -1;
      el.querySelector('button').disabled = true;
      tip.textContent = how === 'won' ? 'Geschafft!' : 'Übersprungen';
      resolve(how);
    };
    const tick = (now) => {
      if (!el.isConnected) return resolve('gone');
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.1, (now - last) / 1000 || 0);
      last = now;
      if (crash) {
        crash = Math.max(0, crash - dt);
        if (!crash) { game = createSnake({ cols: COLS, rows: ROWS }); running = false; acc = 0; }
      } else if (running) {
        acc += dt;
        if (acc >= STEP) {
          acc -= STEP;
          const r = game.step();
          if (r === 'dead') { crash = 0.7; acc = STEP; tip.textContent = 'Hoppla! Deine Punkte bleiben.'; }
          if (r === 'eat') {
            dots[score++].classList.add('on');
            tip.textContent = `${score} von ${GOAL}`;
            if (score === GOAL) { draw(1); return end('won'); }
          }
        }
      }
      draw(running ? Math.min(1, acc / STEP) : 1);
    };

    const go = (name) => {
      if (crash || el.classList.contains('done')) return;
      // Zum Start nach links geht nicht (dort ist der Körper): einfach loslaufen
      game.turn(DIRS[name]);
      if (!running) { running = true; acc = STEP; if (!score) tip.textContent = `Sammle ${GOAL} Punkte`; }
    };
    canvas.addEventListener('keydown', (e) => {
      const d = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (!d || e.metaKey || e.ctrlKey || e.altKey) return;
      e.preventDefault();
      e.stopPropagation(); // sonst wechselt der Pfeil das Objekt auf dem Tisch
      go(d);
    });
    // Wischen lenkt sofort (ohne Loslassen), ein Tipp lenkt zur angetippten Seite des Kopfs
    let from = null;
    let swiped = false;
    const steer = (dx, dy) => go(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
    canvas.addEventListener('pointerdown', (e) => {
      e.stopPropagation(); // Chat nicht scrollen, Handy nicht wischen
      canvas.focus({ preventScroll: true });
      from = [e.clientX, e.clientY];
      swiped = false;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!from) return;
      const dx = e.clientX - from[0];
      const dy = e.clientY - from[1];
      if (Math.hypot(dx, dy) < 14) return;
      steer(dx, dy);
      from = [e.clientX, e.clientY];
      swiped = true;
    });
    canvas.addEventListener('pointerup', (e) => {
      if (!from) return;
      from = null;
      if (swiped) return;
      const b = canvas.getBoundingClientRect();
      const h = game.cells[0];
      const dx = ((e.clientX - b.left) / b.width) * COLS - h.x - 0.5;
      const dy = ((e.clientY - b.top) / b.height) * ROWS - h.y - 0.5;
      // quer zur Fahrtrichtung zählt, sonst wäre der Tipp wirkungslos
      if (running) { if (game.dir.x) go(dy > 0 ? 'down' : 'up'); else go(dx > 0 ? 'right' : 'left'); } else steer(dx, dy);
    });
    canvas.addEventListener('pointercancel', () => { from = null; });
    canvas.addEventListener('blur', () => { if (running && !el.classList.contains('done')) { running = false; tip.textContent = 'Pause · tippen geht weiter'; } });
    el.querySelector('button').addEventListener('click', () => end('skipped'));

    parent.append(el);
    parent.scrollTop = parent.scrollHeight;
    if (focus) canvas.focus({ preventScroll: true });
    raf = requestAnimationFrame(tick);
  });
}
