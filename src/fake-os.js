// Kleines macOS auf dem MacBook-Bildschirm (Nahansicht): HTML wird wie die Websites auf dem
// Monitor perspektivisch auf den Bildschirm gelegt, also echte Klicks, scharfe Schrift und
// verschiebbare Fenster. Aufbau nach dem Screen-Prop «Edu Zone» (Add Movie Prop): Menüleiste,
// Fenster mit Ampel, Dock mit Vergrösserung. Inhalte kommen aus content.js (SKILLS, CV).
import * as THREE from 'three';
import { homography, cssMatrix, unproject, screenCorners } from './homography.js';
import { SKILLS, CV, LINKS, VIDEOS, SITES } from './content.js';
import { createChat } from './chat.js';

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
  md: '<svg viewBox="0 0 24 24"><path d="M5 2.5h10l4.5 4.5v14.5H5z" fill="#fff" stroke="#cfd4da" stroke-width=".8"/><path d="M15 2.5V7h4.5" fill="#e5e8eb"/><path d="M8 11h8M8 13.5h8M8 16h5" stroke="#9aa3ad" stroke-width="1"/></svg>',
  doc: '<svg viewBox="0 0 24 24"><path d="M5 2.5h10l4.5 4.5v14.5H5z" fill="#fff" stroke="#cfd4da" stroke-width=".8"/><path d="M15 2.5V7h4.5" fill="#e5e8eb"/><path d="M8 12h8M8 14.5h8M8 17h6" stroke="#c4cad1" stroke-width="1"/></svg>',
  img: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="14" rx="2" fill="#fff" stroke="#cfd4da" stroke-width=".8"/><path d="m5 17 4.5-5 3.5 3.5 2.5-2.5L19 17z" fill="#7fb3e6"/><circle cx="15.5" cy="9" r="1.6" fill="#f5b13d"/></svg>',
  web: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5" fill="#4a9ef0"/><path d="M3.5 12h17M12 3.5c2.6 2.6 2.6 14.4 0 17M12 3.5c-2.6 2.6-2.6 14.4 0 17" stroke="#fff" stroke-width="1" fill="none"/></svg>',
  film: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="14" rx="2" fill="#2b2f3a"/><path d="m10 9 5 3-5 3z" fill="#fff"/></svg>',
};

// Apps im Dock: id → Fenster
const APPS = [
  { id: 'files', name: 'Dateien', bg: 'linear-gradient(160deg,#6cb8f5,#2b73c8)', win: 'files' },
  { id: 'code', name: 'Code', bg: 'linear-gradient(160deg,#2b2f3a,#12141a)', win: 'code' },
  { id: 'cv', name: 'Vorschau', bg: 'linear-gradient(160deg,#fefefe,#dbdfe3)', win: 'cv' },
  { id: 'term', name: 'Terminal', bg: 'linear-gradient(160deg,#3a3f47,#0d0f12)', win: 'term' },
  { id: 'mail', name: 'Nachrichten', bg: 'linear-gradient(160deg,#6fe27a,#22b83a)', win: 'msgs' }, // Chat mit Nils (src/chat.js)
];

// Dateien auf dem Schreibtisch und im Finder
const FILES = [
  { name: 'Lebenslauf.pdf', icon: 'pdf', open: 'cv' },
  { name: 'skills.js', icon: 'js', open: 'code' },
  { name: 'Projekte', icon: 'folder', open: 'proj' },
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
    <aside class="ed-side"><b>PORTFOLIO</b><span>▾ src</span><span class="on">${ICON.js} skills.js</span><button type="button" data-open="cv">${ICON.pdf} Lebenslauf.pdf</button><button type="button" data-open="plan">${ICON.md} Projektplan.md</button></aside>
    <div class="ed-main"><div class="ed-tab">${ICON.js} skills.js</div>
      <pre class="ed-code">${codeLines().map((l, i) => `<div class="ln" style="--d:${i}"><em>${i + 1}</em><span>${l}</span></div>`).join('')}<span class="caret"></span></pre></div>
  </div>`;

// Finder: Ordner in der Seitenleiste. Projekte öffnen eine Übersicht (Quick Look) mit Bild und Text.
const PROJECTS = [
  ...SITES.filter((s) => s.url).map((s) => ({ name: `${s.title}.webloc`, icon: 'web', title: s.title, text: `${s.sub}. Läuft live auf dem Monitor.`, img: s.img, go: 'monitor' })),
  ...VIDEOS.map((v) => ({ name: `${v.title}.mp4`, icon: 'film', title: v.title, text: `${v.tag}. ${v.text}`, img: v.img, go: 'monitor' })),
];
const FOLDERS = {
  desk: { name: 'Schreibtisch', items: () => FILES.map((f) => ({ name: f.name, icon: f.icon, open: f.open })) },
  docs: { name: 'Dokumente', items: () => [
    { name: 'Lebenslauf.pdf', icon: 'pdf', open: 'cv' },
    { name: 'skills.js', icon: 'js', open: 'code' },
    { name: 'Projektplan.md', icon: 'md', open: 'plan' },
  ] },
  proj: { name: 'Projekte', items: () => PROJECTS.map((p, i) => ({ name: p.name, icon: p.icon, quick: i })) },
  trash: { name: 'Papierkorb', items: () => TRASH.map((t, i) => ({ name: t.name, icon: t.icon, trash: i })) },
};
// Papierkorb: kleine Geschichten statt leerer Ordner
const TRASH = [
  { name: 'logo_final_v17_FINAL_wirklich.ai', icon: 'doc', text: 'Version 17 war es dann doch nicht. Version 23 ist das Logo, das heute auf der Visitenkarte liegt.' },
  { name: 'portfolio-v1-greybox.blend', icon: 'doc', text: 'Der erste Schreibtisch: graue Kisten statt Möbel. So hat dieses Portfolio am 09.12.2026 angefangen.' },
  { name: 'katze-ohne-fell.png', icon: 'img', text: 'Hope vor dem Fell-Shader. Wir reden nicht darüber.' },
  { name: 'meine-erste-website.html', icon: 'doc', text: '<marquee>Willkommen auf meiner Homepage!</marquee> – mit Besucherzähler. Ein Klassiker.' },
];
const filesHtml = () => `
  <div class="fi">
    <aside class="fi-side"><b>Favoriten</b>${Object.entries(FOLDERS).map(([id, f]) => `<button type="button" class="fi-nav${id === 'desk' ? ' on' : ''}" data-folder="${id}">${ICON[id === 'trash' ? 'trash' : 'folder']} ${f.name}</button>`).join('')}</aside>
    <div class="fi-grid"></div>
  </div>`;
const folderHtml = (id) => FOLDERS[id].items().map((f) => `<button type="button" class="fi-item"${f.open ? ` data-open="${f.open}"` : ''}${f.quick !== undefined ? ` data-quick="${f.quick}"` : ''}${f.trash !== undefined ? ` data-trash="${f.trash}"` : ''}>${ICON[f.icon] ?? ICON.doc}<span>${esc(f.name)}</span></button>`).join('');

const planHtml = () => `
  <div class="pv-scroll md"><article class="paper"><h1>Projektplan</h1><p>Desk Portfolio · Interaktive Medien V · Abgabe 08.01.2027</p>
    ${[['M0', 'Setup', '09.–10.12.', true], ['M1', 'Greybox mit Grundformen', '11.–15.12.', true], ['M2', 'Blender-Szene', '16.–21.12.', true], ['M3', 'Inhalte + Backend', '22.–28.12.', true], ['M4', 'Polish & UX', '29.12.–04.01.', false], ['M5', 'Doku & Abgabe', '05.–07.01.', false]]
      .map(([m, t, d, ok]) => `<div class="cv-row"><span class="cv-when">${m} · ${d}</span><div><strong>${ok ? '✓' : '○'} ${t}</strong></div></div>`).join('')}
  </article></div>`;
const aboutHtml = () => `
  <div class="ab"><div class="ab-logo">NK</div><h2>MacBook von Nils</h2><p>PortfolioOS 26.12</p>
    <dl>${[['Chip', 'three.js r187 (WebGL)'], ['Speicher', '6.8 MB Szene am Handy, 11 MB am Desktop'], ['Grafik', 'Blender, gebackene Verschattung'], ['Backend', 'Node.js + PostgreSQL'], ['Seriennummer', 'IM5-HS26'], ['Kaffee', 'genug']].map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl></div>`;
const msgsHtml = () => `
  <div class="ms"><aside class="ms-side"><div class="ms-thread on"><span class="chat-avatar">NK</span><div><b>Nils Kindlimann</b><small>Schreib mir hier</small></div></div></aside>
    <div class="ms-main"><div class="chat-log" role="log" aria-live="polite" aria-label="Unterhaltung"></div>
      <form class="chat-input" novalidate><label class="hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>
        <textarea name="text" rows="1" aria-label="Nachricht" placeholder="iMessage"></textarea><button type="submit" aria-label="Senden">↑</button></form></div></div>`;
const quickHtml = () => '<div class="ql"><img alt=""><div><h3></h3><p></p><button type="button" class="ql-go">Auf dem Monitor ansehen</button></div></div>';
const trashNoteHtml = () => '<div class="ql tn"><div><h3></h3><p></p><button type="button" class="ql-restore">Zurücklegen</button></div></div>';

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
  msgs: { title: 'Nachrichten', app: 'Nachrichten', r: [18, 12, 52, 72], open: false, cls: 'w-msgs', html: msgsHtml },
  about: { title: '', app: 'Finder', r: [33, 14, 34, 66], open: false, cls: 'w-about', html: aboutHtml },
  plan: { title: 'Projektplan.md', app: 'Vorschau', r: [10, 8, 44, 80], open: false, cls: 'w-cv', html: planHtml },
  quick: { title: 'Übersicht', app: 'Finder', r: [26, 14, 48, 64], open: false, cls: 'w-quick', html: quickHtml },
  note: { title: 'Papierkorb', app: 'Finder', r: [30, 24, 40, 40], open: false, cls: 'w-quick', html: trashNoteHtml },
  cv: { title: 'Lebenslauf.pdf', app: 'Vorschau', r: [3, 6, 47, 85], open: true, cls: 'w-cv', html: cvHtml },
  code: { title: 'skills.js — portfolio', app: 'Code', r: [41, 10, 50, 60], open: true, cls: 'w-code dark', html: codeHtml },
  files: { title: 'Schreibtisch', app: 'Dateien', r: [24, 18, 46, 50], open: false, cls: 'w-files', html: filesHtml },
  term: { title: 'nils — zsh — 80×24', app: 'Terminal', r: [30, 38, 46, 46], open: false, cls: 'w-term dark', html: () => '<div class="tm"><pre class="tm-out"></pre><label class="tm-line"><span>nils@macbook ~ %</span><input aria-label="Terminal-Eingabe" spellcheck="false" autocomplete="off"></label></div>' },
};

export function createFakeOs(camera, macbook, { onGo } = {}) {
  const screen = macbook.getObjectByName('screen');
  const rect = macbook.userData.pageRect;
  const v = new THREE.Vector3();
  const root = document.createElement('div');
  root.className = 'fos';
  root.setAttribute('aria-label', 'macOS auf dem MacBook');
  root.innerHTML = `
    <div class="fos-menu"><button type="button" class="fos-mark" data-menu="nk">NK</button><button type="button" class="fos-app" data-menu="app">Vorschau</button>
      ${['Ablage', 'Bearbeiten', 'Darstellung', 'Fenster', 'Hilfe'].map((m) => `<button type="button" class="fos-m" data-menu="${m}">${m}</button>`).join('')}
      <span class="fos-right"><button type="button" class="fos-st" data-menu="wifi" aria-label="WLAN"><svg width="17" height="12" viewBox="0 0 17 12"><path d="M8.5 11.2 1 3.9a10.6 10.6 0 0 1 15 0z" fill="currentColor" opacity=".9"/></svg></button>
      <button type="button" class="fos-st" data-menu="battery" aria-label="Batterie"><svg width="25" height="12" viewBox="0 0 25 12"><rect x=".5" y=".5" width="21" height="11" rx="3" fill="none" stroke="currentColor" opacity=".5"/><rect x="2" y="2" width="15" height="8" rx="1.6" fill="currentColor"/><rect x="22.6" y="4" width="1.6" height="4" rx=".8" fill="currentColor" opacity=".5"/></svg></button>
      <button type="button" class="fos-st fos-clock" data-menu="clock"></button></span></div>
    <div class="fos-dd" hidden></div>
    <div class="fos-veil" hidden><div class="fos-boot"><b>NK</b><i><em></em></i></div><p>Klicken zum Aufwecken</p></div>
    <div class="fos-toast" hidden></div>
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
  let open = function (id) {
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
  const contact = () => open('msgs'); // Nachrichten-Fenster auf dem Mac
  const api = { open, contact };

  // ---------- Menüs (Menüleiste und Statusleiste) ----------
  const dd = $('.fos-dd');
  const veil = $('.fos-veil');
  let toastT = 0;
  const toast = (t) => { const el = $('.fos-toast'); el.textContent = t; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, 2200); };
  const frontWin = () => root.querySelector('.fos-win.front:not([hidden])');
  const MENUS = {
    nk: () => [['Über diesen Mac', 'about'], '-', ['Ruhezustand', 'sleep'], ['Neustart …', 'restart']],
    app: () => [[`Über ${$('.fos-app').textContent}`, 'about'], '-', [`${$('.fos-app').textContent} beenden`, 'close']],
    Ablage: () => [['Neues Finder-Fenster', 'finder'], ['Lebenslauf öffnen', 'cv'], ['Projektplan öffnen', 'plan'], '-', ['Fenster schliessen', 'close']],
    Bearbeiten: () => [['Link zu nkstudios.ch kopieren', 'copy'], ['Rückgängig', 'undo'], '-', ['Emoji & Symbole: 🐈', 'emoji']],
    Darstellung: () => [[root.classList.contains('dark-mode') ? 'Hellen Modus' : 'Dunklen Modus', 'dark'], ['Vollbild', 'zoom'], ['Hintergrundbild wechseln', 'wall']],
    Fenster: () => [...Object.entries(WINS).filter(([id]) => !wins[id].hidden).map(([id, w]) => [w.title || 'Über diesen Mac', `win:${id}`]), '-', ['Alle schliessen', 'closeall']],
    Hilfe: () => [['Was kann ich hier tun?', 'tips'], ['Terminal-Befehle', 'help']],
    wifi: () => [['WLAN: Atelier Zürich ✓', 'noop'], ['Signal: sehr gut', 'noop']],
    battery: () => [['Batterie: 100 %', 'noop'], ['Netzteil angeschlossen', 'noop']],
    clock: () => [['Heute: Portfolio polieren', 'noop'], ['08.01.: Abgabe IM5', 'plan'], ['Projektplan öffnen', 'plan']],
  };
  const WALLS = ['', 'w2', 'w3'];
  function openMenu(btn) {
    const id = btn.dataset.menu;
    if (dd.dataset.for === id && !dd.hidden) return closeMenu();
    dd.innerHTML = MENUS[id]().map((m) => (m === '-' ? '<hr>' : `<button type="button" data-cmd="${m[1]}">${esc(m[0])}</button>`)).join('');
    dd.dataset.for = id;
    dd.hidden = false;
    const left = btn.offsetLeft + (btn.closest('.fos-right')?.offsetLeft ?? 0);
    dd.style.left = `${Math.min(left, W - 250)}px`;
    root.querySelectorAll('[data-menu].open').forEach((b) => b.classList.remove('open'));
    btn.classList.add('open');
  }
  function closeMenu() {
    dd.hidden = true;
    dd.dataset.for = '';
    root.querySelectorAll('[data-menu].open').forEach((b) => b.classList.remove('open'));
  }
  function boot(sleepOnly) {
    veil.hidden = false;
    veil.classList.toggle('sleep', !!sleepOnly);
    if (sleepOnly) return;
    veil.classList.remove('done');
    void veil.offsetWidth;
    veil.classList.add('booting');
    setTimeout(() => { veil.hidden = true; veil.classList.remove('booting'); }, 2200);
  }
  veil.addEventListener('click', () => { if (veil.classList.contains('sleep')) veil.hidden = true; });
  function cmd(c) {
    closeMenu();
    if (c.startsWith('win:')) return open(c.slice(4));
    const f = frontWin();
    ({
      about: () => open('about'), sleep: () => boot(true), restart: () => boot(false),
      finder: () => { open('files'); showFolder('desk'); }, cv: () => open('cv'), plan: () => open('plan'),
      close: () => f && close(f), closeall: () => root.querySelectorAll('.fos-win:not([hidden])').forEach(close),
      copy: () => { navigator.clipboard?.writeText(LINKS.website).then(() => toast('Link kopiert: nkstudios.ch'), () => toast('nkstudios.ch')); },
      undo: () => toast('Nichts zum Rückgängigmachen – alles gut so.'), emoji: () => toast('🐈 Hope sagt hallo'),
      dark: () => root.classList.toggle('dark-mode'), zoom: () => f?.classList.toggle('zoomed'),
      wall: () => { const i = (WALLS.indexOf(root.dataset.wall ?? '') + 1) % WALLS.length; root.dataset.wall = WALLS[i]; },
      tips: () => toast('Fenster ziehen, Dock antippen, Dateien öffnen, Papierkorb durchsuchen …'),
      help: () => { open('term'); input.value = 'help'; input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })); },
      noop: () => {},
    })[c]?.();
  }

  // ---------- Finder ----------
  function showFolder(id) {
    const w = wins.files;
    w.querySelector('.fi-grid').innerHTML = folderHtml(id);
    w.querySelectorAll('.fi-nav').forEach((b) => b.classList.toggle('on', b.dataset.folder === id));
    w.querySelector('.fos-title').textContent = FOLDERS[id].name;
  }
  showFolder('desk');
  function quick(i) {
    const p = PROJECTS[i];
    const w = wins.quick;
    const img = w.querySelector('img');
    img.hidden = !p.img;
    if (p.img) img.src = import.meta.env.BASE_URL + p.img;
    w.querySelector('h3').textContent = p.title;
    w.querySelector('p').textContent = p.text;
    w.querySelector('.fos-title').textContent = p.name;
    w.querySelector('.ql-go').onclick = () => onGo?.(p.go);
    open('quick');
  }
  function trashNote(i) {
    const t = TRASH[i];
    const w = wins.note;
    w.querySelector('h3').textContent = t.name;
    w.querySelector('p').textContent = t.text;
    w.querySelector('.ql-restore').onclick = () => toast('Lieber nicht. Es hatte seine Gründe.');
    open('note');
  }

  // Klicks: Ampel, Dock, Dateien, Menüs
  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-contact]')) { e.stopPropagation(); return open('msgs'); }
    const mb = e.target.closest('[data-menu]');
    if (mb) return openMenu(mb);
    const c = e.target.closest('[data-cmd]');
    if (c) return cmd(c.dataset.cmd);
    if (!dd.hidden) closeMenu();
    const fo = e.target.closest('[data-folder]');
    if (fo) return showFolder(fo.dataset.folder);
    const q = e.target.closest('[data-quick]');
    if (q) return quick(Number(q.dataset.quick));
    const tr = e.target.closest('[data-trash]');
    if (tr) return trashNote(Number(tr.dataset.trash));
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
      if (app.dataset.appId === 'trash') { open('files'); showFolder('trash'); return; }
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

  // Nachrichten-Fenster: derselbe Chat wie im Handy (eigene Unterhaltung)
  const msgChat = createChat(wins.msgs.querySelector('.ms-main'), { isOpen: () => !wins.msgs.hidden && root.classList.contains('on') });
  const openBase = open;
  open = (id) => {
    if (id === 'proj') { openBase('files'); showFolder('proj'); return; }
    openBase(id);
    if (id === 'msgs') msgChat.open();
  };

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
