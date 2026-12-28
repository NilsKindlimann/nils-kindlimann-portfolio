// Papier in der Hand: L.s Brief mit zwei Seiten, Nils' Zettel und das Foto der Plattenkamera, als lesbares HTML über dem Tisch.
// Was wann offen ist und was es bedeutet, entscheidet story-paper.js. Hier steht nur, wie es sich anfühlt: Das Blatt kommt von
// seinem Platz auf dem Tisch in die Hand, lässt sich wenden (Knopf, Wischen, Pfeiltasten) und geht wieder dorthin zurück.
import { tr } from './i18n.js';
import { struck } from './story-note.js';
import './letter.css';

const el = (tag, className = '', text) => Object.assign(document.createElement(tag), { className, ...(text === undefined ? {} : { textContent: text }) });
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const HOLD = 1; // s, so lange hält man die Kante der Noten

/** Datei aus public/story/. Die Platzhalter sind 1 × 1 Bildpunkte gross: erst ein grösseres Bild gilt als Scan. */
const scans = new Map();
export function scan(name) {
  if (!scans.has(name)) scans.set(name, new Promise((done) => {
    const img = new Image();
    img.onload = () => done(img.naturalWidth > 1 ? img : null);
    img.onerror = () => done(null);
    img.src = `${import.meta.env.BASE_URL}story/${name}.webp`;
  }));
  return scans.get(name);
}
function lines(box, text, first = 'rd-line') {
  text.split('\n').forEach((t, i) => {
    const p = el('p', i ? 'rd-line' : first);
    for (const s of struck(t)) p.append(s.struck ? el('s', '', s.text) : s.text);
    box.append(p);
  });
}

export function createReader({ reduced = () => false }) {
  const root = el('div', 'reader');
  root.hidden = true;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  const close = el('button', 'rd-close', tr('desk.backToDesk'));
  close.type = 'button';
  const area = el('div', 'rd-area');
  const bar = el('div', 'rd-bar');
  const live = el('p', 'rd-live');
  live.setAttribute('aria-live', 'polite');
  root.append(close, area, bar, live);
  document.body.append(root);

  let now = null; // { kind, sheet, turn: { a, v, to }, at, k, … }
  let opener = null;
  let raf = 0;
  let last = 0;

  // ---------- Bewegung ----------
  // k: 0 = liegt auf dem Tisch, 1 = in der Hand. a: Drehung in halben Umdrehungen, 0 vorn, 1 hinten (läuft weiter statt zurück)
  function paint() {
    const { sheet, k, a, at } = now;
    const r = sheet.offsetParent ? area.getBoundingClientRect() : { left: 0, top: 0, width: innerWidth, height: innerHeight };
    const e = 1 - k;
    const dx = (at.x - (r.left + r.width / 2)) * e;
    const dy = (at.y - (r.top + r.height / 2)) * e;
    const up = Math.abs(Math.sin(a * Math.PI));
    sheet.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) rotateX(${(e * 58).toFixed(2)}deg) scale(${(1 - e * 0.72 - up * 0.035).toFixed(4)}) rotateZ(${(e * -5 - up * 0.9).toFixed(2)}deg) rotateY(${(a * -180).toFixed(2)}deg)`;
    sheet.style.setProperty('--turn', up.toFixed(3));
    sheet.style.opacity = String(clamp(k * 3.2, 0, 1));
    root.classList.toggle('moving', k < 0.995);
    root.style.setProperty('--k', clamp(k, 0, 1).toFixed(3));
  }
  /** ruhige Feder ohne Überschwingen */
  function pull(o, x, v, to, w, dt) {
    const n = Math.max(1, Math.ceil(dt / 0.008));
    for (let i = 0; i < n; i++) { o[v] += ((to - o[x]) * w * w - o[v] * 2 * w) * (dt / n); o[x] += o[v] * (dt / n); }
    if (Math.abs(to - o[x]) < 0.0008 && Math.abs(o[v]) < 0.01) { o[x] = to; o[v] = 0; }
  }
  function frame(t) {
    raf = 0;
    if (!now) return;
    const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
    last = t;
    if (reduced()) { now.k = now.goal; now.a = now.side; now.va = now.vk = 0; } else {
      pull(now, 'k', 'vk', now.goal, now.goal ? 6.2 : 9, dt);
      if (!now.drag) pull(now, 'a', 'va', now.side, 6.4, dt);
    }
    if (now.press !== null) {
      now.press = Math.min(HOLD, now.press + dt);
      root.style.setProperty('--hold', (now.press / HOLD).toFixed(3));
      if (now.press >= HOLD) { release(); now.money(true); }
    }
    face();
    paint();
    if (now.goal === 0 && now.k < 0.02) return finish();
    if (now.k !== now.goal || now.a !== now.side || now.drag || now.press !== null) run();
    return undefined;
  }
  function run() { if (!raf) { if (!now.moving) last = performance.now() - 16; now.moving = true; raf = requestAnimationFrame(frame); } }
  /** Nur die Seite, die man sieht, gibt es für Tastatur und Vorleseprogramme */
  function face() {
    if (!now.back) return;
    const back = Math.abs(Math.round(now.a)) % 2 === 1;
    if (back === now.shown) return;
    now.shown = back;
    now.front.inert = back;
    now.back.inert = !back;
    if (back) now.onBack?.();
  }

  // ---------- Öffnen und Weglegen ----------
  function open(o) {
    if (now) finish();
    opener = document.activeElement;
    now = { a: 0, va: 0, side: 0, k: 0, vk: 0, goal: 1, press: null, drag: null, at: { x: innerWidth / 2, y: innerHeight }, shown: null, ...o };
    root.className = `reader is-${now.kind}`;
    root.setAttribute('aria-label', now.label);
    area.replaceChildren(now.holder ?? now.sheet);
    bar.replaceChildren(...(now.buttons ?? []));
    bar.hidden = !now.buttons?.length;
    live.textContent = '';
    root.hidden = false;
    area.scrollTop = 0;
    document.body.classList.add('has-reader');
    history[history.state && 'paper' in history.state ? 'replaceState' : 'pushState']({ paper: 1 }, ''); // Zurück im Browser legt das Blatt hin
    face();
    paint();
    now.sheet.tabIndex = -1;
    now.sheet.focus({ preventScroll: true });
    run();
  }
  function finish() {
    const o = now;
    now = null;
    cancelAnimationFrame(raf);
    raf = 0;
    root.hidden = true;
    area.replaceChildren();
    document.body.classList.remove('has-reader');
    if (history.state?.paper) history.replaceState({ paper: 0 }, '');
    document.activeElement?.blur?.();
    if (opener && opener !== document.body) giveBack(opener, 20);
    o.done?.();
  }
  /** Fokus zurück zum Knopf, der das Blatt geöffnet hat; er erscheint erst wieder, wenn das Ding auf dem Tisch liegt */
  function giveBack(to, tries) {
    if (now || !to.isConnected || document.activeElement !== document.body) return;
    to.focus({ preventScroll: true });
    if (document.activeElement !== to && tries) setTimeout(giveBack, 100, to, tries - 1);
  }
  let wait = 0;
  /** at: Platz auf dem Bildschirm, an den das Blatt geht · turnFirst: es wendet sich noch auf dem Weg */
  function leave({ at, turnFirst = false } = {}) {
    if (!now || now.leaving) return;
    now.leaving = true;
    release();
    root.classList.add('leaving');
    if (at) now.at = at;
    const go = () => { if (now) { now.goal = 0; run(); } };
    if (!turnFirst) return go();
    turn(1);
    clearTimeout(wait);
    wait = setTimeout(go, reduced() ? 900 : 1500); // einen Moment lang liegt die Rückseite da
    return undefined;
  }
  const ask = () => { if (now && !now.leaving) now.close(); };

  // ---------- Wenden ----------
  function turn(dir = 1) {
    if (!now?.back || now.drag) return;
    now.side += dir;
    const back = Math.abs(now.side) % 2 === 1;
    now.flip.textContent = tr(back ? 'story.ui.vorderseite' : 'story.ui.rueckseite');
    live.textContent = (back ? now.back : now.front).querySelector('.rd-text').innerText;
    area.scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' });
    run();
  }
  area.addEventListener('pointerdown', (e) => {
    if (!now || now.leaving) return;
    if (e.target.closest('.rd-money')) { if (now.canHold()) { now.press = 0; root.classList.add('holding'); e.target.setPointerCapture?.(e.pointerId); run(); } return; }
    if (!now.back || !e.target.closest('.rd-sheet') || e.button) return;
    now.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, a: now.a, on: false, vx: 0, px: e.clientX, pt: performance.now() };
  });
  addEventListener('pointermove', (e) => {
    const d = now?.drag;
    if (!d || e.pointerId !== d.id) return;
    const dx = e.clientX - d.x;
    if (!d.on) {
      if (Math.abs(e.clientY - d.y) > 10 && Math.abs(e.clientY - d.y) > Math.abs(dx)) { now.drag = null; run(); return; } // sie lesen weiter unten
      if (Math.abs(dx) < 8) return;
      d.on = true;
      now.sheet.setPointerCapture?.(e.pointerId);
    }
    const t = performance.now();
    d.vx = d.vx * 0.6 + ((e.clientX - d.px) / Math.max(1, t - d.pt)) * 0.4;
    d.px = e.clientX; d.pt = t;
    now.a = d.a - clamp(dx / (now.sheet.offsetWidth * 1.05), -1, 1); // nach links wischen blättert vorwärts
    run();
  });
  function drop(e) {
    release();
    const d = now?.drag;
    if (!d || e.pointerId !== d.id) return;
    now.drag = null;
    if (!d.on) return;
    now.swiped = performance.now();
    const by = now.a - d.a;
    now.va = clamp(-d.vx * 3, -5, 5);
    const quick = Math.abs(d.vx) > 0.35 && performance.now() - d.pt < 90 && Math.sign(-d.vx) === Math.sign(by);
    if (e.type === 'pointerup' && (Math.abs(by) > 0.33 || quick)) turn(Math.sign(by)); else run();
  }
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, drop);
  function release() { // Kante der Noten losgelassen
    if (now) now.press = null;
    root.classList.remove('holding');
    root.style.setProperty('--hold', '0');
  }
  root.addEventListener('contextmenu', (e) => { if (e.target.closest('.rd-money')) e.preventDefault(); });
  close.addEventListener('click', ask);
  root.addEventListener('click', (e) => { // daneben heisst zurück, wie bei den Dingen auf dem Tisch
    if (now && !e.target.closest('.rd-sheet, .rd-env, button') && performance.now() - (now.swiped ?? -1e4) > 300) ask();
  });
  addEventListener('popstate', () => { if (now && !history.state?.paper) ask(); });
  addEventListener('resize', () => { if (now) paint(); });
  // Solange ein Blatt in der Hand ist, gehören ihm die Tasten: sonst drehte der Stuhl oder die Tour liefe weiter
  addEventListener('keydown', (e) => {
    if (!now || e.metaKey || e.ctrlKey || e.altKey) return;
    e.stopImmediatePropagation();
    if (e.key === 'Escape') { e.preventDefault(); if (!e.repeat) ask(); }
    if (now?.back && !now.leaving && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); if (!e.repeat) turn(e.key === 'ArrowRight' ? 1 : -1); }
    if (e.key === 'Tab') {
      const all = [close, ...root.querySelectorAll('.rd-bar button')].filter((b) => !b.hidden);
      const i = all.indexOf(document.activeElement);
      e.preventDefault();
      all[i < 0 ? (e.shiftKey ? all.length - 1 : Math.min(1, all.length - 1)) : (i + (e.shiftKey ? -1 : 1) + all.length) % all.length].focus();
    }
  }, true);

  const button = (key, cls, fn) => { const b = el('button', cls, tr(key)); b.type = 'button'; b.addEventListener('click', () => { if (now && !now.leaving) fn(b); }); return b; };
  const page = (cls, text) => { const f = el('div', `rd-face ${cls}`); const t = el('div', 'rd-text'); lines(t, text, 'rd-line rd-first'); f.append(t); return f; };

  return {
    get view() { return now && now.goal ? now.kind : null; },
    get side() { return now?.back ? (Math.abs(now.side) % 2 ? 'back' : 'front') : null; },
    leave, ask,
    /**
     * Brief. at: woher er kommt · back: liegt mit der Liste nach oben · state(): { lay, laid, money } was gerade geht
     * on: { back(), lay(), unlay(), money(raus), close(), done() }
     */
    letter({ at, back = false, state, on }) {
      const sheet = el('div', 'rd-sheet rd-letter');
      const front = page('front', tr('story.letter.front'));
      const rear = page('back', tr('story.letter.back'));
      for (const [f, o] of [[front, rear], [rear, front]]) { // die andere Seite schimmert ein wenig durch
        const g = el('div', 'rd-ghost');
        g.setAttribute('aria-hidden', 'true');
        g.append(...[...o.querySelector('.rd-text').children].map((p) => p.cloneNode(true)));
        f.prepend(g);
      }
      sheet.append(front, rear);
      const env = el('div', 'rd-env');
      env.setAttribute('aria-hidden', 'true');
      env.innerHTML = '<i class="rd-money"><b></b><b></b></i><i class="rd-pocket"></i>';
      const holder = el('div', 'rd-holder');
      holder.append(env, sheet);
      const flip = button('story.ui.rueckseite', 'rd-flip', () => turn(1));
      const lay = button('story.ui.hinlegen', 'rd-lay', () => (state().laid ? on.unlay() : on.lay()));
      const coin = button('story.ui.geld', 'rd-coin', () => money(state().money === 'in'));
      function money(out) { on.money(out); sync(); }
      function sync() {
        const s = state();
        lay.hidden = !s.lay;
        lay.textContent = tr(s.laid ? 'story.ui.einpacken' : 'story.ui.hinlegen');
        coin.hidden = s.money === 'none';
        coin.textContent = tr(s.money === 'out' ? 'story.ui.zuruecklegen' : 'story.ui.geld');
        env.classList.toggle('empty', s.money !== 'in' && !s.fixed);
      }
      sync();
      open({ kind: 'letter', label: tr('notes.letter'), sheet, holder, front, back: rear, flip, buttons: [flip, lay, coin], at, money, canHold: () => state().money === 'in', onBack: on.back, close: on.close, done: on.done });
      if (back) { now.a = now.side = 1; flip.textContent = tr('story.ui.vorderseite'); face(); paint(); }
      now.sync = sync;
    },
    /** Nach einer Änderung in der Geschichte: Knöpfe neu */
    sync() { now?.sync?.(); },
    /** Zettel. rows: [[Text, …], …] eine Zeile je Gruppe · files: Namen der Scans in derselben Ordnung (alle oder keiner) */
    note({ at, rows, files, on }) {
      const sheet = el('div', 'rd-sheet rd-note');
      const text = el('div', 'rd-text');
      rows.forEach((r, i) => lines(text, r.join(' '), i ? 'rd-line' : 'rd-line rd-first'));
      sheet.append(text);
      open({ kind: 'note', label: tr('notes.zettel'), sheet, at, close: on.close, done: on.done });
      const mine = now;
      Promise.all(files.map(scan)).then((imgs) => {
        if (now !== mine || !imgs.every(Boolean)) return;
        const pic = el('div', 'rd-scan');
        pic.append(...imgs.map((i) => { const c = i.cloneNode(); c.alt = ''; return c; }));
        sheet.classList.add('scanned');
        sheet.prepend(pic); // der gesetzte Text bleibt für Vorleseprogramme, auf Englisch steht er unter dem Scan
      });
    },
    /** Foto der Plattenkamera */
    print({ at, src, caption, on }) {
      const sheet = el('figure', 'rd-sheet rd-print');
      const img = Object.assign(new Image(), { src, alt: tr('notes.printAlt'), draggable: false });
      sheet.append(img, el('figcaption', '', caption));
      open({ kind: 'print', label: tr('notes.print'), sheet, at, close: on.close, done: on.done });
    },
  };
}
