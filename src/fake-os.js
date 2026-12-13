// Kleines macOS auf dem MacBook-Bildschirm (Nahansicht): HTML wird wie die Websites auf dem
// Monitor perspektivisch auf den Bildschirm gelegt, also echte Klicks, scharfe Schrift und
// verschiebbare Fenster. Aufbau nach dem Screen-Prop «Edu Zone» (Add Movie Prop): Menüleiste,
// Fenster mit Ampel, Dock mit Vergrösserung. Inhalte kommen aus content.js (SKILLS, CV).
import * as THREE from 'three';
import { homography, cssMatrix, unproject, screenCorners } from './homography.js';
import { SKILLS, CV, LINKS } from './content.js';

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// ---------- Icons (eigene, keine Apple-Grafiken) ----------
const ICON = {
  files: '<svg viewBox="0 0 24 24" fill="#fff"><path d="M3 7a2 2 0 0 1 2-2h5l2 2.2h7a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
  code: '<svg viewBox="0 0 24 24" fill="none" stroke="#7dd3fc" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 7 3.5 12l5 5M15.5 7l5 5-5 5"/></svg>',
  cv: '<svg viewBox="0 0 24 24" fill="none" stroke="#c25a34" stroke-width="1.8"><path d="M6 3h8l5 5v13H6z" fill="#fff"/><path d="M9 12h7M9 15.5h7M9 8.5h3"/></svg>',
  term: '<svg viewBox="0 0 24 24" fill="none" stroke="#e5e7eb" stroke-width="2" stroke-linecap="round"><path d="m5 8 4 4-4 4M12 16h7"/></svg>',
  mail: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8"><rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="m3.5 7 8.5 6.5L20.5 7"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="#4b5563" stroke-width="1.6"><path d="M5 7h14l-1.2 13H6.2z" fill="#e5e7eb"/><path d="M9 7V4.5h6V7M3.5 7h17"/></svg>',
  folder: '<svg viewBox="0 0 24 24"><path d="M2.5 6.5a2 2 0 0 1 2-2h5l2 2.2h8a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2z" fill="#6cb8f5"/><path d="M2.5 9h19v9a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2z" fill="#8fcaf8"/></svg>',
  pdf: '<svg viewBox="0 0 24 24"><path d="M5 2.5h10l4.5 4.5v14.5H5z" fill="#fff" stroke="#cfd4da" stroke-width=".8"/><path d="M15 2.5V7h4.5" fill="#e5e8eb"/><rect x="7" y="14" width="10" height="4.5" rx="1" fill="#e5484d"/><text x="12" y="17.6" font-size="3.6" font-weight="700" text-anchor="middle" fill="#fff" font-family="system-ui">PDF</text></svg>',
  js: '<svg viewBox="0 0 24 24"><path d="M5 2.5h10l4.5 4.5v14.5H5z" fill="#fff" stroke="#cfd4da" stroke-width=".8"/><path d="M15 2.5V7h4.5" fill="#e5e8eb"/><rect x="7" y="13.5" width="10" height="5.5" rx="1" fill="#f7df1e"/><text x="12" y="17.8" font-size="4" font-weight="800" text-anchor="middle" fill="#1d1a17" font-family="system-ui">JS</text></svg>',
};

// Apps im Dock: id → Fenster
const APPS = [
  { id: 'files', name: 'Dateien', bg: 'linear-gradient(160deg,#6cb8f5,#2b73c8)', win: 'files' },
  { id: 'code', name: 'Code', bg: 'linear-gradient(160deg,#2b2f3a,#12141a)', win: 'code' },
  { id: 'cv', name: 'Vorschau', bg: 'linear-gradient(160deg,#fefefe,#dbdfe3)', win: 'cv' },
  { id: 'term', name: 'Terminal', bg: 'linear-gradient(160deg,#3a3f47,#0d0f12)', win: 'term' },
  { id: 'mail', name: 'Nachrichten', bg: 'linear-gradient(160deg,#6fe27a,#22b83a)', action: 'contact' }, // Chat mit Nils (src/chat.js)
];

// Dateien auf dem Schreibtisch und im Finder
const FILES = [
  { name: 'Lebenslauf.pdf', icon: 'pdf', open: 'cv' },
  { name: 'skills.js', icon: 'js', open: 'code' },
  { name: 'Projekte', icon: 'folder', open: 'files' },
];

// ---------- Inhalte der Fenster ----------
function cvHtml() {
  const row = (e) => `
    <div class="cv-row"><span class="cv-when">${esc(e.when || '')}</span>
      <div><strong>${esc(e.what)}</strong><span>${e.url ? `<a href="${e.url}" target="_blank" rel="noopener">${esc(e.where)}</a>` : esc(e.where)}</span></div></div>`;
  return `
    <div class="pv-tools"><span>Lebenslauf.pdf</span><span class="pv-page">Seite 1 von 1</span><span>100 %</span></div>
    <div class="pv-scroll"><article class="paper">
      <header><div class="cv-mark">NK</div><div><h1>${esc(CV.name)}</h1><p>${esc(CV.role)} · ${esc(CV.place)}</p></div></header>
      <p class="cv-about">${esc(CV.about)}</p>
      <h2>Ausbildung</h2>${CV.education.map(row).join('')}
      <h2>Arbeit</h2>${CV.work.map(row).join('')}
      <h2>Skills</h2>
      <div class="cv-skills">${SKILLS.map((g) => `<div><b>${esc(g.label)}</b>${g.items.map((i) => `<span>${esc(i)}</span>`).join('')}</div>`).join('')}</div>
      <h2>Kontakt</h2>
      <p class="cv-links"><a href="${LINKS.website}" target="_blank" rel="noopener">nkstudios.ch</a>
        <a href="${LINKS.github}" target="_blank" rel="noopener">GitHub</a>
        <a href="${LINKS.linkedin}" target="_blank" rel="noopener">LinkedIn</a>
        <button type="button" data-contact>Nachricht schreiben</button></p>
    </article></div>`;
}

// skills.js mit einfacher Syntaxfarbe
function codeLines() {
  const k = (t) => `<i class="k">${t}</i>`;
  const s = (t) => `<i class="s">'${esc(t)}'</i>`;
  const p = (t) => `<i class="p">${t}</i>`;
  const c = (t) => `<i class="c">${esc(t)}</i>`;
  return [
    c('// skills.js – womit ich arbeite'),
    `${k('const')} nils = {`,
    `  ${p('role')}: ${s(CV.role)},`,
    `  ${p('based')}: ${s(CV.place)},`,
    `  ${p('study')}: ${s('BSc Multimedia Production, FHGR')},`,
    `  ${p('skills')}: {`,
    ...SKILLS.map((g) => `    ${p(/^\w+$/.test(g.group) ? g.group : `'${g.group}'`)}: [${g.items.map(s).join(', ')}],`),
    '  },',
    `  ${p('now')}: ${s('Dieses Portfolio in three.js bauen')},`,
    '};',
    '',
    `${k('export default')} nils;`,
  ];
}
const codeHtml = () => `
  <div class="ed">
    <aside class="ed-side"><b>PORTFOLIO</b><span>▾ src</span><span class="on">${ICON.js} skills.js</span><span>${ICON.pdf} Lebenslauf.pdf</span><span>${ICON.js} main.js</span></aside>
    <div class="ed-main"><div class="ed-tab">${ICON.js} skills.js</div>
      <pre class="ed-code">${codeLines().map((l, i) => `<div class="ln" style="--d:${i}"><em>${i + 1}</em><span>${l}</span></div>`).join('')}<span class="caret"></span></pre></div>
  </div>`;

const filesHtml = () => `
  <div class="fi">
    <aside class="fi-side"><b>Favoriten</b><span class="on">${ICON.folder} Schreibtisch</span><span>${ICON.folder} Dokumente</span><span>${ICON.folder} Projekte</span></aside>
    <div class="fi-grid">${FILES.map((f) => `<button type="button" class="fi-item" data-open="${f.open}">${ICON[f.icon]}<span>${esc(f.name)}</span></button>`).join('')}</div>
  </div>`;

// ---------- Terminal ----------
const HELP = 'Befehle: whoami · skills · cv · code · kontakt · ls · clear';
function runCommand(cmd, api) {
  const c = cmd.trim().toLowerCase();
  if (!c) return '';
  if (c === 'help') return HELP;
  if (c === 'whoami') return `${CV.name} – ${CV.role}, ${CV.place}`;
  if (c === 'skills') return SKILLS.map((g) => `${g.label.padEnd(12)} ${g.items.join(', ')}`).join('\n');
  if (c === 'ls') return FILES.map((f) => f.name).join('    ');
  if (c === 'cv' || c === 'open lebenslauf.pdf') { api.open('cv'); return 'öffne Lebenslauf.pdf …'; }
  if (c === 'code' || c === 'open skills.js') { api.open('code'); return 'öffne skills.js …'; }
  if (c === 'kontakt' || c === 'mail') { api.contact(); return 'öffne Nachricht …'; }
  if (c === 'clear') return null;
  return `zsh: command not found: ${cmd.trim()}\n${HELP}`;
}

// ---------- Fenster ----------
// x/y/w/h in Prozent der Arbeitsfläche, damit es auch in der schmalen Variante passt
const WINS = {
  cv: { title: 'Lebenslauf.pdf', app: 'Vorschau', r: [3, 6, 47, 85], open: true, cls: 'w-cv', html: cvHtml },
  code: { title: 'skills.js — portfolio', app: 'Code', r: [41, 10, 50, 60], open: true, cls: 'w-code dark', html: codeHtml },
  files: { title: 'Schreibtisch', app: 'Dateien', r: [24, 18, 46, 50], open: false, cls: 'w-files', html: filesHtml },
  term: { title: 'nils — zsh — 80×24', app: 'Terminal', r: [30, 38, 46, 46], open: false, cls: 'w-term dark', html: () => '<div class="tm"><pre class="tm-out"></pre><label class="tm-line"><span>nils@macbook ~ %</span><input aria-label="Terminal-Eingabe" spellcheck="false" autocomplete="off"></label></div>' },
};

export function createFakeOs(camera, macbook, { onContact } = {}) {
  const screen = macbook.getObjectByName('screen');
  const rect = macbook.userData.pageRect;
  const v = new THREE.Vector3();
  const root = document.createElement('div');
  root.className = 'fos';
  root.setAttribute('aria-label', 'macOS auf dem MacBook');
  root.innerHTML = `
    <div class="fos-menu"><b class="fos-mark">NK</b><b class="fos-app">Vorschau</b>
      <span>Ablage</span><span>Bearbeiten</span><span>Darstellung</span><span>Fenster</span><span>Hilfe</span>
      <span class="fos-right"><svg width="17" height="12" viewBox="0 0 17 12"><path d="M8.5 11.2 1 3.9a10.6 10.6 0 0 1 15 0z" fill="currentColor" opacity=".9"/></svg>
      <svg width="25" height="12" viewBox="0 0 25 12"><rect x=".5" y=".5" width="21" height="11" rx="3" fill="none" stroke="currentColor" opacity=".5"/><rect x="2" y="2" width="15" height="8" rx="1.6" fill="currentColor"/><rect x="22.6" y="4" width="1.6" height="4" rx=".8" fill="currentColor" opacity=".5"/></svg>
      <span class="fos-clock"></span></span></div>
    <div class="fos-icons">${FILES.map((f) => `<button type="button" class="fos-icon" data-open="${f.open}">${ICON[f.icon]}<span>${esc(f.name)}</span></button>`).join('')}</div>
    ${Object.entries(WINS).map(([id, w]) => `
      <section class="fos-win ${w.cls}" data-win="${id}" data-app="${w.app}" style="left:${w.r[0]}%;top:${w.r[1]}%;width:${w.r[2]}%;height:${w.r[3]}%"${w.open ? '' : ' hidden'}>
        <div class="fos-bar"><span class="fos-lights"><i class="l1" data-act="close">×</i><i class="l2" data-act="min">–</i><i class="l3" data-act="zoom">+</i></span><span class="fos-title">${esc(w.title)}</span></div>
        <div class="fos-body">${w.html()}</div>
      </section>`).join('')}
    <nav class="fos-dock">${APPS.map((a) => `<button type="button" class="fos-app-i" data-app-id="${a.id}" style="background:${a.bg}" aria-label="${a.name}">${ICON[a.id]}<span class="fos-label">${a.name}</span><span class="fos-dot"></span></button>`).join('')}
      <span class="fos-sep"></span><button type="button" class="fos-app-i" data-app-id="trash" style="background:linear-gradient(160deg,#f4f5f7,#c9ced4)" aria-label="Papierkorb">${ICON.trash}<span class="fos-label">Papierkorb</span></button></nav>`;
  document.body.append(root);

  const $ = (s) => root.querySelector(s);
  const wins = Object.fromEntries([...root.querySelectorAll('.fos-win')].map((w) => [w.dataset.win, w]));
  let H = null; // aktuelle Homographie (für Ziehen)
  let W = 0;
  let zTop = 10;

  function front(w) {
    root.querySelectorAll('.fos-win.front').forEach((o) => o.classList.remove('front'));
    w.classList.add('front');
    w.style.zIndex = ++zTop;
    $('.fos-app').textContent = w.dataset.app;
    updateDots();
  }
  function open(id) {
    const w = wins[id];
    if (!w) return;
    const fresh = w.hidden;
    w.hidden = false;
    front(w);
    if (id === 'code' && fresh) replay(w);
    if (id === 'term') setTimeout(() => w.querySelector('input').focus({ preventScroll: true }), 30);
  }
  function close(w) {
    w.hidden = true;
    w.classList.remove('front', 'zoomed');
    const next = [...root.querySelectorAll('.fos-win:not([hidden])')].sort((a, b) => (b.style.zIndex || 0) - (a.style.zIndex || 0))[0];
    if (next) front(next);
    else { $('.fos-app').textContent = 'Dateien'; updateDots(); }
  }
  function updateDots() {
    for (const a of APPS) {
      const el = root.querySelector(`[data-app-id="${a.id}"]`);
      el.classList.toggle('running', !!(a.win && !wins[a.win].hidden));
    }
  }
  function replay(w) {
    const code = w.querySelector('.ed-code');
    code.classList.remove('typing');
    void code.offsetWidth; // Animation neu starten
    code.classList.add('typing');
  }
  const contact = () => onContact?.();
  const api = { open, contact };

  // Klicks: Ampel, Dock, Dateien
  root.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]');
    if (act) {
      const w = act.closest('.fos-win');
      if (act.dataset.act === 'zoom') w.classList.toggle('zoomed');
      else close(w);
      return;
    }
    const app = e.target.closest('[data-app-id]');
    if (app) {
      const a = APPS.find((x) => x.id === app.dataset.appId);
      if (a?.action === 'contact') contact();
      else if (a) open(a.win);
      return;
    }
    const f = e.target.closest('[data-open]');
    if (f) open(f.dataset.open);
  });

  // Fenster nach vorne holen und an der Titelleiste ziehen (Mausposition über die Homographie
  // zurückrechnen, weil der Bildschirm schräg im Raum steht)
  root.addEventListener('pointerdown', (e) => {
    const w = e.target.closest('.fos-win');
    if (!w) return;
    front(w);
    const bar = e.target.closest('.fos-bar');
    if (!bar || e.target.closest('[data-act]') || !H || w.classList.contains('zoomed')) return;
    e.preventDefault();
    const desk = { w: W, h: root.offsetHeight };
    const [sx, sy] = unproject(H, e.clientX, e.clientY);
    const ox = w.offsetLeft;
    const oy = w.offsetTop;
    const mv = (ev) => {
      const [x, y] = unproject(H, ev.clientX, ev.clientY);
      const nx = Math.min(Math.max(ox + x - sx, -w.offsetWidth + 80), desk.w - 80);
      const ny = Math.min(Math.max(oy + y - sy, 26), desk.h - 60);
      w.style.left = `${nx}px`;
      w.style.top = `${ny}px`;
    };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); };
    addEventListener('pointermove', mv);
    addEventListener('pointerup', up);
  });

  // Dock-Vergrösserung wie macOS
  const dock = $('.fos-dock');
  const icons = [...dock.querySelectorAll('.fos-app-i')];
  dock.addEventListener('pointermove', (e) => {
    if (!H) return;
    const [x] = unproject(H, e.clientX, e.clientY);
    const left = dock.offsetLeft;
    icons.forEach((a) => {
      const d = Math.abs(x - (left + a.offsetLeft + a.offsetWidth / 2));
      const s = 1 + 0.45 * Math.exp(-(d * d) / (2 * 52 * 52));
      a.style.transform = `translateY(${(-(s - 1) * 18).toFixed(1)}px) scale(${s.toFixed(3)})`;
    });
  });
  dock.addEventListener('pointerleave', () => icons.forEach((a) => { a.style.transform = ''; }));

  // Terminal
  const out = root.querySelector('.tm-out');
  const input = root.querySelector('.tm-line input');
  out.textContent = `Last login: ${new Date().toLocaleDateString('de-CH')} auf ttys001\nnils@macbook ~ % whoami\n${CV.name} – ${CV.role}\n${HELP}\n`;
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { input.blur(); return; }
    if (e.key !== 'Enter') return;
    const res = runCommand(input.value, api);
    if (res === null) out.textContent = '';
    else out.textContent += `nils@macbook ~ % ${input.value}\n${res ? `${res}\n` : ''}`;
    input.value = '';
    out.parentElement.scrollTop = out.parentElement.scrollHeight;
  });
  root.querySelector('.tm').addEventListener('click', () => input.focus({ preventScroll: true }));

  // Uhr: Zürcher Zeit
  const clock = $('.fos-clock');
  const fmt = new Intl.DateTimeFormat('de-CH', { timeZone: 'Europe/Zurich', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const tick = () => { clock.textContent = fmt.format(new Date()).replace(',', ''); };
  tick();
  setInterval(tick, 10000);

  front(wins.cv);
  updateDots();

  let shownFor = 0;
  let shown = false;
  // jedes Bild aufrufen; active = MacBook ist im Fokus
  function update(dt, active) {
    shownFor = active ? shownFor + dt : 0;
    const show = active && shownFor > 1.15; // erst nach Kameraflug und Aufklappen des Deckels
    if (show !== shown) {
      shown = show;
      root.classList.toggle('on', show);
      if (show && !wins.code.hidden) replay(wins.code);
      if (!show && root.contains(document.activeElement)) document.activeElement.blur();
    }
    if (!show) return;
    // schmale Fenster (Handy): kleinere Arbeitsfläche, sonst wird die Schrift winzig
    const w = innerWidth < 700 ? 900 : 1280;
    const h = Math.round((w * (rect.top - rect.bottom)) / (rect.half * 2));
    if (w !== W) {
      W = w;
      root.style.width = `${w}px`;
      root.style.height = `${h}px`;
      root.classList.toggle('compact', w < 1000);
    }
    camera.updateMatrixWorld();
    H = homography(w, h, screenCorners(screen, rect, camera, v));
    root.style.transform = cssMatrix(H);
  }
  return { update, open };
}
