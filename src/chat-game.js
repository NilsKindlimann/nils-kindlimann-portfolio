// Kleine Runde Snake im Kontakt-Chat, gezeichnet in ASCII: Hope fängt 3 Fische, dann kommt die Prüfung von Add Captcha.
// Das Spiel ist Spass und keine Sicherheit (der Browser könnte schummeln). Geprüft wird auf dem Server (server/cap.js).
// Bewusst nachsichtig: Es startet erst mit der ersten Eingabe, ein Crash kostet keine Fische, und man darf überspringen.
import { createSnake, DIRS } from './games/snake-core.js';

const COLS = 11;
const ROWS = 8;
const GOAL = 3;
const STEP = 0.21; // Sekunden pro Feld, langsamer als in der Arcade
const CELL = 48; // Zeichenraster, die Anzeige skaliert per CSS
const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' };
// Farben des Zimmers (wie :root in style.css): dunkles Braun, Creme, warmes Gelb der Lampe
const INK = { bg: '#1b1714', dot: '#4a3f35', fur: '#c9b8a3', tail: '#8d8378', face: '#f4efe6', fish: '#e0a04a' };
const FONT = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';
const FACE = { rest: '^.^', eat: '^o^', crash: 'x.x', won: '^w^' };

/** Hängt das Spiel an «parent» und löst auf, sobald es geschafft oder übersprungen ist: 'won' | 'skipped' | 'gone' (Chat neu gestartet) */
export function playCaptchaGame(parent, { focus = false } = {}) {
  const el = document.createElement('div');
  el.className = 'bubble them cap-game';
  el.innerHTML = `<div class="cg-top"><b>hope.txt</b><span class="cg-dots" aria-hidden="true">${'<i>&lt;&gt;&lt;</i>'.repeat(GOAL)}</span></div>
    <canvas width="${COLS * CELL}" height="${ROWS * CELL}" tabindex="0" role="application" aria-label="Spiel: Hope mit den Pfeiltasten zu ${GOAL} Fischen lenken. Ohne Spiel geht es mit dem Knopf darunter weiter."></canvas>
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

  let ate = 0; // Restzeit des offenen Mauls

  function draw(won = false) {
    ctx.fillStyle = INK.bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const put = (str, c, color, size = 25, weight = 700) => {
      ctx.font = `${weight} ${size}px ${FONT}`;
      ctx.fillStyle = color;
      ctx.fillText(str, (c.x + 0.5) * CELL, (c.y + 0.5) * CELL);
    };
    const used = new Set([...game.cells, ...(game.food && !won ? [game.food] : [])].map((c) => c.x + c.y * COLS));
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (!used.has(x + y * COLS)) put('.', { x, y: y - 0.12 }, INK.dot, 24);
    if (game.food && !won) put('<><', game.food, INK.fish);
    const n = game.cells.length - 1;
    game.cells.forEach((c, i) => { if (i) put(i === n ? '~' : '###', c, i === n ? INK.tail : INK.fur, i === n ? 34 : 25); });
    put(won ? FACE.won : crash ? FACE.crash : ate ? FACE.eat : FACE.rest, game.cells[0], INK.face, 27);
  }

  return new Promise((resolve) => {
    const end = (how) => {
      cancelAnimationFrame(raf);
      el.classList.add('done');
      canvas.tabIndex = -1;
      el.querySelector('button').disabled = true;
      tip.textContent = how === 'won' ? 'Satt und zufrieden.' : 'Übersprungen';
      resolve(how);
    };
    const tick = (now) => {
      if (!el.isConnected) return resolve('gone');
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.1, (now - last) / 1000 || 0);
      last = now;
      ate = Math.max(0, ate - dt);
      if (crash) {
        crash = Math.max(0, crash - dt);
        if (!crash) { game = createSnake({ cols: COLS, rows: ROWS }); running = false; acc = 0; }
      } else if (running) {
        acc += dt;
        if (acc >= STEP) {
          acc -= STEP;
          const r = game.step();
          if (r === 'dead') { crash = 0.7; acc = STEP; tip.textContent = 'Autsch! Die Fische bleiben.'; }
          if (r === 'eat') {
            ate = 0.3;
            dots[score++].classList.add('on');
            tip.textContent = `${score} von ${GOAL}`;
            if (score === GOAL) { draw(true); return end('won'); }
          }
        }
      }
      draw();
    };

    const go = (name) => {
      if (crash || el.classList.contains('done')) return;
      // Zum Start nach links geht nicht (dort ist der Körper): einfach loslaufen
      game.turn(DIRS[name]);
      if (!running) { running = true; acc = STEP; if (!score) tip.textContent = `Fang ${GOAL} Fische`; }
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
