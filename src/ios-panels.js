// Handy-Oberfläche rund um die Apps: Dynamic Island, Kontrollzentrum, Fotobetrachter und Stoppuhr.
import { createSpring, clamp, rubber } from './ios-motion.js';
import { tr } from './i18n.js';

const W = 390;
const H = 844;
const svg = (inner, extra = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" ${extra}>${inner}</svg>`;
export const UI = {
  lamp: svg('<path d="M8.2 4h7.6l3 8H5.2z" fill="currentColor"/><path d="M12 12v7M8 20h8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
  moon: svg('<path d="M19.5 14.6A8 8 0 0 1 9.4 4.5a8 8 0 1 0 10.1 10.1z" fill="currentColor"/>'),
  sun: svg('<circle cx="12" cy="12" r="4" fill="currentColor"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
  camera: svg('<path d="M3.5 8.5A1.5 1.5 0 0 1 5 7h2.6l1.5-2h5.8l1.5 2H19a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5z" fill="currentColor"/><circle cx="12" cy="13" r="3.4" fill="none" stroke="var(--hole, #555)" stroke-width="1.8"/>'),
  lock: svg('<rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="currentColor"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" fill="none" stroke="currentColor" stroke-width="2.2"/>'),
  open: svg('<rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="currentColor"/><path d="M8 10.5V7.4a4 4 0 0 1 7.6-1.7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'),
  paw: svg('<ellipse cx="12" cy="15.6" rx="4.6" ry="3.8" fill="currentColor"/><ellipse cx="5.6" cy="11" rx="1.9" ry="2.5" fill="currentColor"/><ellipse cx="9.6" cy="7" rx="1.9" ry="2.6" fill="currentColor"/><ellipse cx="14.4" cy="7" rx="1.9" ry="2.6" fill="currentColor"/><ellipse cx="18.4" cy="11" rx="1.9" ry="2.5" fill="currentColor"/>'),
  check: svg('<path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>'),
  watch: svg('<circle cx="12" cy="13.5" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 13.5V9.6M9.8 3.4h4.4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
  link: svg('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
};

// ---------- Dynamic Island ----------
// Ruhig = nur die schwarze Pille. Live-Aktivität = links Symbol, rechts Wert. Meldung = kurz breit mit Text.
export function createIsland(root, { onTap }) {
  const el = root.querySelector('.ios-island');
  el.innerHTML = '<span class="isl-l"></span><span class="isl-t" role="status"></span><span class="isl-r"></span>';
  const [l, t, r] = el.children;
  const acts = new Map(); // id → { icon, value, color, label }
  let msg = null;
  let timer = 0;
  const top = () => [...acts.entries()].pop();
  function draw() {
    const a = top();
    el.classList.toggle('msg', !!msg);
    root.classList.toggle('isl-wide', !!msg?.text); // Uhrzeit und Empfang machen Platz
    el.classList.toggle('live', !msg && !!a);
    el.tabIndex = msg || !a ? -1 : 0; // nicht «disabled», sonst käme kein Herunterziehen an
    el.setAttribute('aria-hidden', String(!msg && !a));
    if (msg) { delete l.dataset.id; /* danach kommt das eigene Symbol zurück */ l.innerHTML = msg.icon; l.style.color = msg.color; t.textContent = msg.text; r.textContent = ''; el.removeAttribute('aria-label'); return; }
    t.textContent = '';
    if (!a) { l.innerHTML = ''; r.textContent = ''; return; }
    if (l.dataset.id !== a[0] || !l.firstChild) l.innerHTML = a[1].icon;
    l.dataset.id = a[0];
    l.style.color = r.style.color = a[1].color;
    r.textContent = a[1].value;
    el.setAttribute('aria-label', a[1].label);
  }
  el.addEventListener('click', () => { const a = top(); if (a && !msg) onTap(a[0]); });
  draw();
  return {
    set(id, act) { if (act) acts.set(id, act); else acts.delete(id); draw(); },
    say(text, icon = UI.check, { color = '#30d158', ms = 2200 } = {}) {
      msg = { text, icon, color };
      draw();
      clearTimeout(timer);
      timer = setTimeout(() => { msg = null; draw(); }, ms);
    },
  };
}

// ---------- Kontrollzentrum ----------
// Nur Schalter, die wirklich etwas tun: Schreibtischlampe, Dunkelmodus, Helligkeit, Kamera, Sperren, Wetter.
export function createControls(root, { lamp, dark, onCamera, onLock, onWeather, weather, haptic }) {
  const el = document.createElement('section');
  el.className = 'ios-cc';
  el.hidden = true;
  el.tabIndex = -1;
  el.setAttribute('aria-label', tr('phone.controls'));
  el.innerHTML = `
    <div class="cc-grid">
      <button type="button" class="cc-tile cc-wide" data-cc="lamp" aria-label="${tr('phone.lamp')}" aria-pressed="false"><i>${UI.lamp}</i><span><b>${tr('phone.lampShort')}</b><small></small></span></button>
      <div class="cc-slider" role="slider" tabindex="0" aria-label="${tr('phone.brightness')}" aria-valuemin="0" aria-valuemax="100"><i class="cc-fill"></i>${UI.sun}</div>
      <button type="button" class="cc-tile cc-round" data-cc="camera" aria-label="${tr('phone.camera')}">${UI.camera}</button>
      <button type="button" class="cc-tile cc-wide" data-cc="dark" aria-label="${tr('phone.darkMode')}" aria-pressed="false"><i>${UI.moon}</i><span><b>${tr('phone.darkShort')}</b><small></small></span></button>
      <button type="button" class="cc-tile cc-round" data-cc="lock" aria-label="${tr('phone.lockIt')}">${UI.lock}</button>
      <button type="button" class="cc-tile cc-wx" data-cc="weather"><span><b>${tr('phone.zurich')}</b><small></small></span><strong></strong></button>
    </div>`;
  const dim = document.createElement('div');
  dim.className = 'ios-dim';
  root.append(el, dim);
  const grid = el.querySelector('.cc-grid');
  const slider = el.querySelector('.cc-slider');
  const fill = el.querySelector('.cc-fill');
  let bright = 1;
  let open = false;
  const spring = createSpring({ p: 0 }, ({ p }) => {
    el.style.opacity = clamp(p * 1.4);
    grid.style.transform = `translateY(${(p - 1) * 90}px) scale(${0.9 + 0.1 * p})`;
  }, { response: 0.4, damping: 0.8 });
  function setBright(v) {
    bright = clamp(v, 0.06, 1);
    fill.style.transform = `translateY(${(1 - bright) * 100}%)`;
    dim.style.opacity = (1 - bright) * 0.72;
    slider.setAttribute('aria-valuenow', Math.round(bright * 100));
    slider.classList.toggle('low', bright < 0.22);
  }
  function sync() {
    for (const [k, on] of [['lamp', lamp.get()], ['dark', dark.get()]]) {
      const b = el.querySelector(`[data-cc=${k}]`);
      b.setAttribute('aria-pressed', String(on));
      b.querySelector('small').textContent = on ? tr('phone.on') : tr('phone.off');
    }
    const w = weather();
    el.querySelector('.cc-wx small').textContent = w?.ok ? w.text : tr('phone.noLive');
    el.querySelector('.cc-wx strong').textContent = w?.ok ? `${w.temp}°` : '';
  }
  function show() { el.hidden = false; sync(); }
  function to(on, vy = 0) {
    open = on;
    if (on) show();
    el.inert = !on;
    root.classList.toggle('cc-open', on);
    spring.to({ p: on ? 1 : 0 }, { velocity: { p: vy / 260 }, damping: on ? 0.8 : 1, done: () => { if (!open) el.hidden = true; } });
  }
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-cc]');
    if (!b) { if (!e.target.closest('.cc-slider')) to(false); return; }
    haptic();
    if (b.dataset.cc === 'lamp') { lamp.toggle(); return sync(); }
    if (b.dataset.cc === 'dark') { dark.toggle(); return sync(); }
    to(false);
    ({ camera: onCamera, lock: onLock, weather: onWeather })[b.dataset.cc]?.();
  });
  slider.addEventListener('keydown', (e) => {
    const d = { ArrowUp: 0.1, ArrowDown: -0.1, ArrowRight: 0.1, ArrowLeft: -0.1 }[e.key];
    if (d) { e.preventDefault(); e.stopPropagation(); setBright(bright + d); }
  });
  setBright(1);
  return {
    get open() { return open; },
    to,
    sync,
    slider,
    get bright() { return bright; },
    setBright,
    el,
    /** Finger zieht: d = Weg in Punkten ab Start (b0 = Lage beim Start) */
    drag(d, b0) { show(); const p = b0 + d / 260; spring.set({ p: p > 1 ? 1 + rubber(p - 1, 0.35) : Math.max(0, p) }); },
    get p() { return spring.state.p; },
    close() { open = false; el.inert = true; el.hidden = true; root.classList.remove('cc-open'); spring.set({ p: 0 }); },
  };
}

// ---------- Fotobetrachter ----------
// Wächst aus der Kachel, Wischen blättert mit dem Finger, nach unten ziehen schliesst zurück in die Kachel.
export function createViewer(host, { pan, back, rectOf, onChange }) {
  const el = document.createElement('div');
  el.className = 'ios-view';
  el.hidden = true;
  el.innerHTML = `<div class="iv-bg"></div><div class="iv-stage"><div class="iv-track">${'<div class="iv-slide"><img alt="" draggable="false"></div>'.repeat(3)}</div></div>
    <button type="button" class="ios-back light" data-iv="close">‹ ${back}</button>
    <div class="iv-nav"><button type="button" data-iv="-1" aria-label="${tr('phone.prevImage')}">‹</button><span></span><button type="button" data-iv="1" aria-label="${tr('phone.nextImage')}">›</button></div>`;
  host.append(el);
  const [bg, stage] = el.children;
  const track = stage.firstElementChild;
  const slides = [...track.children].map((s) => s.firstElementChild);
  const count = el.querySelector('.iv-nav span');
  let list = [];
  let i = 0;
  let open = false;
  let thumb = () => null;
  const T = createSpring({ x: 0 }, ({ x }) => { track.style.transform = `translateX(${x - W}px)`; }, { response: 0.38, damping: 0.95 });
  const S = createSpring({ x: 0, y: 0, s: 1, a: 1 }, ({ x, y, s, a }) => {
    stage.style.transform = `translate(${x}px, ${y}px) scale(${Math.max(0.05, s)})`;
    bg.style.opacity = clamp(a);
    el.style.setProperty('--ui-a', clamp(a * 2 - 1));
  }, { response: 0.4, damping: 0.88 });
  function fill() {
    slides.forEach((img, k) => {
      const it = list[i + k - 1];
      img.style.visibility = it ? '' : 'hidden';
      if (it) { if (img.getAttribute('src') !== it.src) img.src = it.src; img.alt = it.alt; }
    });
    T.set({ x: 0 });
    count.textContent = `${i + 1} / ${list.length}`;
    el.querySelector('[data-iv="-1"]').disabled = i === 0;
    el.querySelector('[data-iv="1"]').disabled = i === list.length - 1;
    onChange?.(i);
  }
  function step(d, vx = 0) {
    if (T.moving) { if (T.next) T.next(); }
    if (!list[i + d]) return T.to({ x: 0 }, { velocity: { x: vx } });
    let used = false;
    T.next = () => { if (used) return; used = true; T.next = null; i += d; fill(); };
    T.to({ x: -d * W }, { velocity: { x: vx }, done: T.next });
  }
  // Lage der Kachel: Mitte und Massstab gegenüber dem vollen Bild
  const small = () => { const r = thumb(i); return r ? { x: r.x + r.w / 2 - W / 2, y: r.y + r.h / 2 - H / 2, s: r.w / W, a: 0 } : { x: 0, y: 120, s: 0.6, a: 0 }; };
  function close(v = {}) {
    if (!open) return;
    open = false;
    T.next?.();
    el.classList.add('closing');
    S.to(small(), { velocity: v, response: 0.36, damping: 1, done: () => { el.hidden = true; el.classList.remove('closing'); } });
    host.dispatchEvent(new CustomEvent('ios-view', { detail: false }));
  }
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-iv]');
    if (!b) return void el.classList.toggle('bare'); // Tippen blendet die Leisten aus wie in Fotos
    if (b.dataset.iv === 'close') close(); else step(Number(b.dataset.iv));
  });
  pan(el, { axis: 'x', start: () => {
    if (!open) return false;
    const x = T.state.x; // mitten im Blättern gegriffen: Bild wechseln, Lage behalten
    const was = i;
    T.next?.();
    if (i !== was) T.set({ x: x + (i - was) * W });
    return { x: T.state.x };
  }, move: (dx, dy, c) => { const x = c.x + dx; T.set({ x: (x > 0 && !list[i - 1]) || (x < 0 && !list[i + 1]) ? rubber(x, W) * 0.6 : x }); }, end: ({ dx, vx }) => {
    const d = dx < -W * 0.3 || vx < -450 ? 1 : dx > W * 0.3 || vx > 450 ? -1 : 0;
    step(d, vx);
  } });
  pan(el, { axis: 'y', start: () => open, move: (dx, dy) => {
    const p = clamp(dy / 420);
    S.set({ x: dx * (dy > 0 ? 1 : 0.3), y: dy > 0 ? dy : rubber(dy) * 0.4, s: 1 - p * 0.35, a: 1 - p * 0.8 });
  }, end: ({ dy, vx, vy }) => { if (dy > 110 || vy > 500) close({ x: vx, y: vy }); else S.to({ x: 0, y: 0, s: 1, a: 1 }, { velocity: { x: vx, y: vy } }); } });
  return {
    get open() { return open; },
    close,
    step,
    show(items, k, thumbOf) {
      list = items;
      i = k;
      thumb = (n) => rectOf(thumbOf(n));
      open = true;
      el.hidden = false;
      el.classList.remove('bare', 'closing');
      fill();
      S.set(small());
      S.to({ x: 0, y: 0, s: 1, a: 1 });
      host.dispatchEvent(new CustomEvent('ios-view', { detail: true }));
      el.querySelector('[data-iv=close]').focus({ preventScroll: true });
    },
  };
}

// ---------- Stoppuhr (App «Uhr», läuft als Live-Aktivität in der Dynamic Island weiter) ----------
export function createStopwatch(island) {
  let t0 = 0; // Start der laufenden Etappe, 0 = steht
  let sum = 0;
  let laps = [];
  let el = null;
  let timer = 0;
  let shownSec = '';
  const now = () => sum + (t0 ? performance.now() - t0 : 0);
  const two = (n) => String(Math.floor(n)).padStart(2, '0');
  const fmt = (ms, fine = true) => `${two(ms / 60000)}:${two((ms / 1000) % 60)}${fine ? `${tr('phone.comma')}${two((ms % 1000) / 10)}` : ''}`;
  function draw() {
    if (el?.isConnected) el.querySelector('.sw-t').textContent = fmt(now());
    const sec = t0 ? fmt(now(), false) : '';
    if (sec === shownSec) return; // Insel nur jede Sekunde neu
    shownSec = sec;
    if (t0) island.set('watch', { icon: UI.watch, value: sec, color: '#ff9f0a', label: tr('phone.watchRuns') });
  }
  // schnell nur, solange die App offen ist
  function tick() { clearTimeout(timer); if (!t0) return; draw(); timer = setTimeout(tick, el?.isConnected ? 50 : 500); }
  function buttons() {
    if (!el?.isConnected) return;
    const [a, b] = el.querySelectorAll('.sw-b button');
    a.textContent = t0 ? tr('phone.lap') : tr('phone.clear');
    a.disabled = !t0 && !sum;
    b.textContent = t0 ? tr('phone.stop') : sum ? tr('phone.resume') : tr('phone.start');
    b.className = t0 ? 'stop' : 'go';
    el.querySelector('.sw-laps').innerHTML = laps.map((l, i) => `<li><span>${tr('phone.lapN', { n: i + 1 })}</span><b>${fmt(l - (laps[i - 1] ?? 0))}</b></li>`).reverse().join('');
  }
  return {
    html: '<div class="sw"><p class="sw-t" role="timer"></p><div class="sw-b"><button type="button"></button><button type="button"></button></div><ol class="sw-laps"></ol></div>',
    mount(box) {
      el = box.querySelector('.sw');
      const [a, b] = el.querySelectorAll('.sw-b button');
      a.addEventListener('click', () => { if (t0) laps.push(now()); else { sum = 0; laps = []; } draw(); buttons(); });
      b.addEventListener('click', () => {
        if (t0) { sum = now(); t0 = 0; clearTimeout(timer); island.set('watch', null); } else { t0 = performance.now(); clearTimeout(timer); tick(); }
        draw();
        buttons();
      });
      tick();
      draw();
      buttons();
    },
  };
}
