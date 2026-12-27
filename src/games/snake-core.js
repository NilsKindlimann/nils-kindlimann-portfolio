// Snake, reine Spiellogik ohne Zeichnen (auch für test/games.test.js). Kopf = cells[0].
export const DIRS = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
const same = (a, b) => a.x === b.x && a.y === b.y;
const opposite = (a, b) => a.x === -b.x && a.y === -b.y;
const BONUS_EVERY = 5; // nach so vielen Keyframes erscheint ein goldener (zählt 3, verschwindet wieder)
const BONUS_STEPS = 46;

export function createSnake({ cols, rows, rand = Math.random }) {
  const y = Math.floor(rows / 2);
  const x = Math.floor(cols * 0.28);
  const s = {
    cols, rows, score: 0, eaten: 0, alive: true, won: false,
    cells: [0, 1, 2, 3].map((i) => ({ x: x - i, y })),
    tail: { x: x - 4, y }, // Feld, das das Schwanzende gerade verlässt (für weiche Bewegung)
    dir: DIRS.right, queue: [], food: null, bonus: null,
  };
  const inside = (c) => c.x >= 0 && c.y >= 0 && c.x < cols && c.y < rows;
  const next = (d = s.queue[0] ?? s.dir) => ({ x: s.cells[0].x + d.x, y: s.cells[0].y + d.y });
  const eats = (c) => (s.food && same(c, s.food) ? 1 : s.bonus && same(c, s.bonus) ? 3 : 0);
  // Das Schwanzende macht Platz, ausser die Schlange wächst gerade
  const blocked = (c) => !inside(c) || s.cells.some((b, i) => (i < s.cells.length - 1 || eats(c)) && same(b, c));

  function free() {
    const list = [];
    for (let cy = 0; cy < rows; cy++) for (let cx = 0; cx < cols; cx++) {
      const c = { x: cx, y: cy };
      if (!s.cells.some((b) => same(b, c)) && !(s.food && same(s.food, c)) && !(s.bonus && same(s.bonus, c))) list.push(c);
    }
    return list;
  }
  const place = () => {
    const f = free();
    return f.length ? f[Math.floor(rand() * f.length)] : null;
  };
  s.food = place();

  // Eingabe vormerken: höchstens zwei Kurven, nie direkt in sich selbst zurück
  s.turn = (d) => {
    const last = s.queue.at(-1) ?? s.dir;
    if (!s.alive || s.queue.length >= 2 || same(d, last) || opposite(d, last)) return false;
    s.queue.push(d);
    return true;
  };
  s.danger = () => blocked(next()); // Der nächste Schritt wäre das Ende
  s.blocked = (d) => blocked(next(d));

  // Ein Feld weiter. Ergebnis: 'move' | 'eat' | 'bonus' | 'dead' | 'won'
  s.step = () => {
    if (!s.alive) return 'dead';
    s.dir = s.queue.shift() ?? s.dir;
    const c = next(s.dir);
    if (blocked(c)) { s.alive = false; return 'dead'; }
    const got = eats(c);
    s.cells.unshift(c);
    s.tail = got ? s.cells.at(-1) : s.cells.pop();
    if (s.bonus && --s.bonus.left <= 0) s.bonus = null;
    if (!got) return 'move';
    s.score += got;
    if (got === 3) { s.bonus = null; return 'bonus'; }
    s.eaten++;
    s.food = null;
    s.food = place();
    if (!s.food) { s.alive = false; s.won = true; return 'won'; }
    if (s.eaten % BONUS_EVERY === 0 && !s.bonus) {
      const b = place();
      if (b) s.bonus = { ...b, left: BONUS_STEPS, total: BONUS_STEPS };
    }
    return 'eat';
  };
  return s;
}

// Einfacher Autopilot für die Vorschau im Startbild: zum Futter, ohne in eine Sackgasse zu fahren
export function autopilot(s) {
  const h = s.cells[0];
  const room = (d) => { // erreichbare Felder nach diesem Schritt
    const seen = new Set(s.cells.map((c) => c.x + c.y * s.cols));
    const todo = [{ x: h.x + d.x, y: h.y + d.y }];
    let n = 0;
    while (todo.length && n < 90) {
      const c = todo.pop();
      const k = c.x + c.y * s.cols;
      if (c.x < 0 || c.y < 0 || c.x >= s.cols || c.y >= s.rows || seen.has(k)) continue;
      seen.add(k);
      n++;
      for (const e of Object.values(DIRS)) todo.push({ x: c.x + e.x, y: c.y + e.y });
    }
    return n;
  };
  const f = s.food ?? h;
  const cost = (d) => Math.abs(h.x + d.x - f.x) + Math.abs(h.y + d.y - f.y) - (d === s.dir ? 0.5 : 0) + (room(d) < Math.min(90, s.cells.length + 8) ? 100 : 0);
  return Object.values(DIRS).filter((d) => !opposite(d, s.dir) && !s.blocked(d)).sort((a, b) => cost(a) - cost(b))[0] ?? s.dir;
}
