// Bewegung im Handy: Federn mit übernommener Fingergeschwindigkeit, Wischgesten (eine nach der anderen)
// und Listen, die mit Schwung und Gummiband scrollen. Alle Wege in logischen iPhone-Punkten.
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
/** Gummiband: über den Rand hinaus folgt der Inhalt immer zäher (d = verfügbarer Weg) */
export const rubber = (x, d = 844) => Math.sign(x) * (1 - 1 / ((Math.abs(x) * 0.55) / d + 1)) * d;

// ---------- Feder ----------
// state = { x: 0, … }; draw(state) läuft nach jeder Änderung einmal. response = Dauer einer Schwingung (s),
// damping 1 = kein Überschwingen. to() übernimmt die Geschwindigkeit (Punkte/s), damit nichts ruckt.
const live = new Set();
let raf = 0;
let last = 0;
function frame(now) {
  const dt = Math.min(0.04, (now - last) / 1000);
  last = now;
  for (const s of [...live]) s.step(dt);
  raf = live.size ? requestAnimationFrame(frame) : 0;
}
export function createSpring(state, draw = () => {}, { response = 0.42, damping = 0.86 } = {}) {
  const vel = {};
  const big = {}; // Punkte (ruhen ab 0.25) oder Anteile 0–1 (ruhen ab 0.002)
  let goal = null;
  let k = 0;
  let c = 0;
  let done = null;
  const s = {
    state,
    get moving() { return live.has(s); },
    set(part) { live.delete(s); goal = null; done = null; Object.assign(state, part); draw(state); },
    to(target, { velocity = {}, response: r = response, damping: d = damping, done: cb } = {}) {
      done = cb ?? null;
      if (reduced()) { s.finish(target); return; }
      goal = { ...goal, ...target };
      for (const key in goal) {
        vel[key] = velocity[key] ?? (live.has(s) ? vel[key] ?? 0 : 0);
        big[key] ||= Math.max(Math.abs(goal[key]), Math.abs(state[key])) > 4;
      }
      const w = (2 * Math.PI) / r;
      k = w * w;
      c = 2 * d * w;
      live.add(s);
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
    },
    finish(target = goal) {
      const cb = done;
      live.delete(s);
      goal = null;
      done = null;
      Object.assign(state, target);
      draw(state);
      cb?.();
    },
    step(dt) {
      const n = Math.max(1, Math.ceil(dt / 0.004));
      const h = dt / n;
      let rest = true;
      for (const key in goal) {
        const eps = big[key] ? 0.25 : 0.002;
        for (let i = 0; i < n; i++) {
          vel[key] += (k * (goal[key] - state[key]) - c * vel[key]) * h;
          state[key] += vel[key] * h;
        }
        if (Math.abs(goal[key] - state[key]) > eps || Math.abs(vel[key]) > eps * 20) rest = false;
      }
      if (rest) s.finish(goal);
      else draw(state);
    },
  };
  return s;
}

// ---------- Wischen ----------
// pan(el, { axis: 'x' | 'y' | 'xy', start(e, p) → Kontext oder false, can(dx, dy, ctx), move(dx, dy, ctx), end({ dx, dy, vx, vy }, ctx) })
// Innere Elemente kommen zuerst dran; wer die Bewegung annimmt, bekommt sie allein. Nach einem Wisch zählt kein Klick.
export function createPan(root, local) {
  let owner = null;
  let block = false;
  const running = new Set(); // Abbrecher aller angefangenen Gesten
  root.addEventListener('pointerdown', () => { block = false; }, true);
  root.addEventListener('click', (e) => { if (block && e.detail) { e.stopPropagation(); e.preventDefault(); } }, true);
  function pan(el, { axis = 'y', start, can, move, end }) {
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !e.isPrimary || e.target.closest('textarea, input:not([type=checkbox])')) return;
      const p0 = local(e);
      const ctx = start ? start(e, p0) : undefined;
      if (ctx === false) return;
      const me = {};
      let mine = false;
      let at = p0; // ab hier folgt der Inhalt (ohne Sprung nach der Schwelle)
      let track = [[performance.now(), ...p0]];
      const off = () => {
        running.delete(stop);
        removeEventListener('pointermove', mv);
        removeEventListener('pointerup', up);
        removeEventListener('pointercancel', up);
      };
      // Handy weggelegt, Finger noch unten: alles zurück an den Anfang, das spätere Loslassen zählt nicht
      const stop = () => {
        off();
        if (!mine) return;
        owner = null;
        block = true;
        root.classList.remove('panning');
        end?.({ dx: 0, dy: 0, vx: 0, vy: 0 }, ctx);
      };
      running.add(stop);
      const mv = (ev) => {
        if (ev.pointerId !== e.pointerId) return;
        const p = local(ev);
        if (!mine) {
          if (owner) return off();
          const dx = p[0] - p0[0];
          const dy = p[1] - p0[1];
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 7) return;
          const dir = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
          if (!axis.includes(dir) || can?.(dx, dy, ctx) === false) return off();
          mine = true;
          owner = me;
          at = p;
          root.classList.add('panning');
          root.querySelectorAll('.press').forEach((b) => b.classList.remove('press'));
          try { root.setPointerCapture(e.pointerId); } catch { /* Zeiger schon weg */ }
        }
        const now = performance.now();
        track.push([now, ...p]);
        track = track.filter(([t]) => now - t < 90);
        move?.(p[0] - at[0], p[1] - at[1], ctx);
      };
      const up = (ev) => {
        if (ev.pointerId !== e.pointerId) return;
        off();
        if (!mine) return;
        owner = null;
        block = true;
        setTimeout(() => { block = false; }, 120);
        root.classList.remove('panning');
        // Geschwindigkeit der letzten 90 ms; wer vor dem Loslassen anhält, wirft nicht
        const now = performance.now();
        const a = track[0];
        const b = track[track.length - 1];
        const s = (b[0] - a[0]) / 1000;
        const held = now - b[0] > 70 || s < 0.004 || ev.type === 'pointercancel';
        const v = (i) => (held ? 0 : clamp((b[i] - a[i]) / s, -6000, 6000));
        end?.({ dx: b[1] - at[0], dy: b[2] - at[1], vx: v(1), vy: v(2) }, ctx);
      };
      addEventListener('pointermove', mv);
      addEventListener('pointerup', up);
      addEventListener('pointercancel', up);
    });
  }
  pan.cancel = () => { for (const stop of [...running]) stop(); };
  return pan;
}

// ---------- Listen scrollen ----------
// Natives Scrollen per Finger ist im per matrix3d gekippten Handy nicht verlässlich, darum selbst:
// 1:1 unter dem Finger, danach Schwung (iOS-Bremse 0.998/ms) und Gummiband an beiden Enden.
export function createScroller(root, pan, selector) {
  const bar = document.createElement('i');
  bar.className = 'ios-sbar';
  root.append(bar);
  let barT = 0;
  const boxes = new WeakMap();
  const max = (b) => Math.max(0, b.scrollHeight - b.clientHeight);
  function ctl(box) {
    let c = boxes.get(box);
    if (c) return c;
    c = { fling: 0, over: createSpring({ o: 0 }, ({ o }) => { box.style.transform = Math.abs(o) > 0.2 ? `translateY(${o}px)` : ''; }, { response: 0.5, damping: 1 }) };
    boxes.set(box, c);
    return c;
  }
  const put = (box, top) => { // Stelle setzen, Überschuss wird Gummiband
    const m = max(box);
    box.scrollTop = clamp(top, 0, m);
    return top < 0 ? -top : top > m ? m - top : 0;
  };
  pan(root, {
    axis: 'y',
    start(e) {
      const box = e.target.closest(selector);
      if (!box) return false;
      const c = ctl(box);
      cancelAnimationFrame(c.fling);
      return { box, c, top: box.scrollTop, o: c.over.state.o };
    },
    move(dx, dy, t) {
      t.c.over.set({ o: rubber(put(t.box, t.top - dy) + t.o) });
    },
    end({ vy }, { box, c }) {
      if (c.over.state.o) return c.over.to({ o: 0 }, { velocity: { o: vy * 0.2 } });
      let v = -vy;
      if (reduced() || Math.abs(v) < 60) return;
      let top = box.scrollTop;
      let t0 = performance.now();
      const step = (now) => {
        const dt = Math.min(40, now - t0);
        t0 = now;
        v *= 0.998 ** dt;
        top += (v * dt) / 1000;
        if (put(box, top)) return c.over.to({ o: 0 }, { velocity: { o: clamp(-v, -1800, 1800) } });
        if (Math.abs(v) > 14) c.fling = requestAnimationFrame(step);
      };
      c.fling = requestAnimationFrame(step);
    },
  });
  // Rollbalken rechts, nur während des Scrollens
  root.addEventListener('scroll', (e) => {
    const box = e.target;
    if (!box.matches?.(selector)) return;
    const m = max(box);
    if (m < 4) return;
    const h = box.clientHeight - 20;
    const len = Math.max(36, (h * box.clientHeight) / box.scrollHeight);
    let y = box.offsetTop;
    for (let p = box.offsetParent; p && p !== root; p = p.offsetParent) y += p.offsetTop;
    bar.style.height = `${len}px`;
    bar.style.transform = `translateY(${y + 8 + (h - len) * (box.scrollTop / m)}px)`;
    bar.classList.add('on');
    clearTimeout(barT);
    barT = setTimeout(() => bar.classList.remove('on'), 700);
  }, true);
  return {
    toTop(box) {
      const c = ctl(box);
      cancelAnimationFrame(c.fling);
      const s = createSpring({ y: box.scrollTop }, ({ y }) => { box.scrollTop = y; }, { response: 0.5, damping: 1 });
      s.to({ y: 0 });
    },
  };
}
