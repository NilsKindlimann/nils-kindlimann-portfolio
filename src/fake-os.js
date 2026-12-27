// Kleines macOS auf dem MacBook-Bildschirm (Nahansicht): HTML wird wie die Websites auf dem
// Monitor perspektivisch auf den Bildschirm gelegt, also echte Klicks, scharfe Schrift und
// verschiebbare Fenster. Gleiche Gestaltung wie das iPhone (fake-ios.js): Systemschrift, Blau
// #007aff, dieselben Nachrichten-Blasen. Regel: jedes sichtbare Element tut etwas, jedes Fenster
// und jedes Menü hat einen Weg zurück (Ampel, Esc, Klick daneben). Übersicht: docs/macos-audit.md
import * as THREE from 'three';
import { homography, cssMatrix, unproject, screenCorners } from './homography.js';
import { SKILLS, TOOLS, CV, LINKS, PROFILE, VIDEOS, SITES } from './content.js';
import { createChat } from './chat.js';
import { DONE } from './quest.js';
import { createShell } from './mac-shell.js';
import { search, calc } from './mac-search.js';
import { paintMac } from './mac-paint.js';
import { SOFT, BOUNCY, genieFrames, calm } from './mac-spring.js';
import './mac.css';

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// ---------- Icons (eigene, keine Apple-Grafiken) ----------
const ICON = {
  files: '<svg viewBox="0 0 24 24" fill="#fff"><path d="M3 7a2 2 0 0 1 2-2h5l2 2.2h7a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
  code: '<svg viewBox="0 0 24 24" fill="none" stroke="#7dd3fc" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 7 3.5 12l5 5M15.5 7l5 5-5 5"/></svg>',
  cv: '<svg viewBox="0 0 24 24" fill="none" stroke="#c25a34" stroke-width="1.8"><path d="M6 3h8l5 5v13H6z" fill="#fff"/><path d="M9 12h7M9 15.5h7M9 8.5h3"/></svg>',
  term: '<svg viewBox="0 0 24 24" fill="none" stroke="#e5e7eb" stroke-width="2" stroke-linecap="round"><path d="m5 8 4 4-4 4M12 16h7"/></svg>',
  mail: '<svg viewBox="0 0 24 24" fill="#fff"><path d="M12 4C6.8 4 3 7.3 3 11.4c0 2.3 1.2 4.3 3.1 5.7-.1 1.2-.7 2.4-1.6 3.2 1.9 0 3.6-.8 4.6-1.7 1 .3 1.9.4 2.9.4 5.2 0 9-3.3 9-7.6S17.2 4 12 4z"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="#4b5563" stroke-width="1.6"><path d="M5 7h14l-1.2 13H6.2z" fill="#e5e7eb"/><path d="M9 7V4.5h6V7M3.5 7h17"/></svg>',
  folder: '<svg viewBox="0 0 24 24"><path d="M2.5 6.5a2 2 0 0 1 2-2h5l2 2.2h8a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2z" fill="#6cb8f5"/><path d="M2.5 9h19v9a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2z" fill="#8fcaf8"/></svg>',
  find: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-linecap="round"><circle cx="12" cy="12" r="8.5" stroke-width="1.4" opacity=".55"/><circle cx="12" cy="12" r="5" stroke-width="1.6" opacity=".8"/><path d="M12 12 18 6" stroke-width="1.8"/><circle cx="12" cy="12" r="2.2" fill="#fff" stroke="none"/></svg>',
  pdf: '<svg viewBox="0 0 24 24"><path d="M5 2.5h10l4.5 4.5v14.5H5z" fill="#fff" stroke="#cfd4da" stroke-width=".8"/><path d="M15 2.5V7h4.5" fill="#e5e8eb"/><rect x="7" y="14" width="10" height="4.5" rx="1" fill="#e5484d"/><text x="12" y="17.6" font-size="3.6" font-weight="700" text-anchor="middle" fill="#fff" font-family="system-ui">PDF</text></svg>',
  js: '<svg viewBox="0 0 24 24"><path d="M5 2.5h10l4.5 4.5v14.5H5z" fill="#fff" stroke="#cfd4da" stroke-width=".8"/><path d="M15 2.5V7h4.5" fill="#e5e8eb"/><rect x="7" y="13.5" width="10" height="5.5" rx="1" fill="#f7df1e"/><text x="12" y="17.8" font-size="4" font-weight="800" text-anchor="middle" fill="#1d1a17" font-family="system-ui">JS</text></svg>',
  md: '<svg viewBox="0 0 24 24"><path d="M5 2.5h10l4.5 4.5v14.5H5z" fill="#fff" stroke="#cfd4da" stroke-width=".8"/><path d="M15 2.5V7h4.5" fill="#e5e8eb"/><path d="M8 11h8M8 13.5h8M8 16h5" stroke="#9aa3ad" stroke-width="1"/></svg>',
  doc: '<svg viewBox="0 0 24 24"><path d="M5 2.5h10l4.5 4.5v14.5H5z" fill="#fff" stroke="#cfd4da" stroke-width=".8"/><path d="M15 2.5V7h4.5" fill="#e5e8eb"/><path d="M8 12h8M8 14.5h8M8 17h6" stroke="#c4cad1" stroke-width="1"/></svg>',
  img: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="14" rx="2" fill="#fff" stroke="#cfd4da" stroke-width=".8"/><path d="m5 17 4.5-5 3.5 3.5 2.5-2.5L19 17z" fill="#7fb3e6"/><circle cx="15.5" cy="9" r="1.6" fill="#f5b13d"/></svg>',
  web: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5" fill="#4a9ef0"/><path d="M3.5 12h17M12 3.5c2.6 2.6 2.6 14.4 0 17M12 3.5c-2.6 2.6-2.6 14.4 0 17" stroke="#fff" stroke-width="1" fill="none"/></svg>',
  film: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="14" rx="2" fill="#2b2f3a"/><path d="m10 9 5 3-5 3z" fill="#fff"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="3.1"/><circle cx="12" cy="12" r="6.4"/><path d="M12 3v2.6M12 18.4V21M3 12h2.6M18.4 12H21M5.6 5.6l1.9 1.9M16.5 16.5l1.9 1.9M18.4 5.6l-1.9 1.9M7.5 16.5l-1.9 1.9"/></svg>',
  glass: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg>',
  link: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5" fill="#4a9ef0"/><path d="m9.5 14.5 5-5M10.5 9.5h4v4" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  sum: '<svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="3.5" fill="#3a3a3c"/><path d="M7 7.5h10" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><path d="M8 12.5h.01M12 12.5h.01M8 16.5h.01M12 16.5h.01" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><path d="M16.3 12.5v4" stroke="#ff9f0a" stroke-width="2.4" stroke-linecap="round"/></svg>',
  grid: '<svg viewBox="0 0 16 16" fill="currentColor"><rect x="2" y="2" width="5" height="5" rx="1.2"/><rect x="9" y="2" width="5" height="5" rx="1.2"/><rect x="2" y="9" width="5" height="5" rx="1.2"/><rect x="9" y="9" width="5" height="5" rx="1.2"/></svg>',
  list: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M2.5 4h11M2.5 8h11M2.5 12h11"/></svg>',
  gallery: '<svg viewBox="0 0 16 16" fill="currentColor"><rect x="2" y="2" width="12" height="7.5" rx="1.4"/><rect x="2" y="11.2" width="3.2" height="2.8" rx=".7"/><rect x="6.4" y="11.2" width="3.2" height="2.8" rx=".7"/><rect x="10.8" y="11.2" width="3.2" height="2.8" rx=".7"/></svg>',
  prev: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3 5 8l5 5"/></svg>',
  next: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m6 3 5 5-5 5"/></svg>',
  paw: '<svg width="15" height="14" viewBox="0 0 24 22" fill="currentColor"><ellipse cx="12" cy="15.5" rx="5.2" ry="4.6"/><ellipse cx="4.2" cy="9.6" rx="2.2" ry="2.7"/><ellipse cx="8.6" cy="4.6" rx="2.2" ry="2.8"/><ellipse cx="15.4" cy="4.6" rx="2.2" ry="2.8"/><ellipse cx="19.8" cy="9.6" rx="2.2" ry="2.7"/></svg>',
};

// Apps im Dock: Fenster und App-Name (für den Punkt «läuft» unter dem Icon)
const APPS = [
  { id: 'files', name: 'Finder', bg: 'linear-gradient(160deg,#6cb8f5,#2b73c8)', win: 'files' },
  { id: 'code', name: 'Code', bg: 'linear-gradient(160deg,#2b2f3a,#12141a)', win: 'code' },
  { id: 'cv', name: 'Vorschau', bg: 'linear-gradient(160deg,#fefefe,#dbdfe3)', win: 'cv' },
  { id: 'term', name: 'Terminal', bg: 'linear-gradient(160deg,#3a3f47,#0d0f12)', win: 'term' },
  { id: 'mail', name: 'Nachrichten', bg: 'linear-gradient(160deg,#6fe27a,#22b83a)', win: 'msgs' }, // Chat mit Nils (src/chat.js)
  { id: 'find', name: 'Wo ist?', bg: 'linear-gradient(160deg,#4fd1c5,#0f8f7e)', win: 'find' }, // Halsband-Tracker von Hope (Quest)
];

// nicht im Dock, aber unter Programme, im NK-Menü und in der Suche
const PREFS_APP = { id: 'gear', name: 'Einstellungen', bg: 'linear-gradient(160deg,#a4a9b1,#5d626b)' };

// Software: Adobe-Programme als Kürzel, die anderen mit einem einfachen, selbst gezeichneten Zeichen
const MARK = {
  blender: '<svg viewBox="0 0 24 24"><path d="M3 15.5 11.5 8H6.2M11.5 8 9.4 5.6" fill="none" stroke="#ea7600" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="14.4" cy="13.6" r="6.3" fill="#ea7600"/><circle cx="14.4" cy="13.6" r="3.9" fill="#fff"/><circle cx="14.4" cy="13.6" r="2.3" fill="#265787"/></svg>',
  c4d: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.4" fill="#2f6bff"/><circle cx="13.8" cy="10.4" r="5.4" fill="#10182c"/><circle cx="14.6" cy="9.6" r="3" fill="#8fb4ff"/></svg>',
  figma: '<svg viewBox="0 0 24 24"><path d="M12 3H9a3 3 0 0 0 0 6h3z" fill="#f24e1e"/><path d="M12 3h3a3 3 0 0 1 0 6h-3z" fill="#ff7262"/><path d="M12 9H9a3 3 0 0 0 0 6h3z" fill="#a259ff"/><circle cx="15" cy="12" r="3" fill="#1abcfe"/><path d="M12 15H9a3 3 0 1 0 3 3z" fill="#0acf83"/></svg>',
  cursor: '<svg viewBox="0 0 24 24"><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z" fill="#8d8b85"/><path d="M4 7.5h16L12 21z" fill="#f4f3ee"/><path d="M4 7.5h16l-8 4.6z" fill="#c9c7c0"/></svg>',
  claude: '<svg viewBox="0 0 24 24" stroke="#fff" stroke-width="2.1" stroke-linecap="round"><path d="M12 3.5v17M3.5 12h17M6 6l12 12M18 6 6 18"/></svg>',
};
const toolTile = (t) => `<i class="tl-tile" style="background:${t.bg};color:${t.fg ?? '#fff'}">${t.mark ? `<b>${t.mark}</b>` : MARK[t.id]}</i>`;
const maxHours = Math.max(0, ...TOOLS.map((t) => t.hours ?? 0)); // 0 = noch keine Angaben, dann ohne Stunden und Balken
const hoursText = (t) => (t.hours ? `≈ ${t.hours.toLocaleString('de-CH')} h` : '');

// Dateien auf dem Schreibtisch und im Finder
const FILES = [
  { name: 'Lebenslauf.pdf', icon: 'pdf', open: 'cv' },
  { name: 'skills.js', icon: 'js', open: 'code' },
  { name: 'Projekte', icon: 'folder', open: 'proj' },
];

const DEADLINE = new Date(2027, 0, 8); // Abgabe IM5

// ---------- Inhalte der Fenster ----------
function cvHtml() {
  const row = (e) => `
    <div class="cv-row${e.when ? '' : ' no-when'}">${e.when ? `<span class="cv-when">${esc(e.when)}</span>` : ''}
      <div><strong>${esc(e.what)}</strong><span>${e.url ? `<a href="${e.url}" target="_blank" rel="noopener">${esc(e.where)}</a>` : esc(e.where)}</span></div></div>`;
  return `
    <div class="pv-scroll"><article class="paper">
      <header><img class="cv-photo" src="${import.meta.env.BASE_URL}${PROFILE.linkedin.avatar}" alt=""><div><h1>${esc(CV.name)}</h1><p>${esc(CV.role)} · ${esc(CV.place)}</p></div></header>
      <p class="cv-about">${esc(CV.about)}</p>
      <h2>Ausbildung</h2>${CV.education.map(row).join('')}
      <h2>Arbeit</h2>${CV.work.map(row).join('')}
      <h2>Skills</h2>
      <div class="cv-skills"><div><b>Software</b><span>${TOOLS.map((t) => esc(t.name)).join(', ')}</span></div>${SKILLS.map((g) => `<div><b>${esc(g.label)}</b><span>${g.items.map(esc).join(', ')}</span></div>`).join('')}</div>
      <h2>Kontakt</h2>
      <p class="cv-links"><a href="${LINKS.website}" target="_blank" rel="noopener">nkstudios.ch</a>
        <a href="${LINKS.github}" target="_blank" rel="noopener">GitHub</a>
        <a href="${LINKS.linkedin}" target="_blank" rel="noopener">LinkedIn</a>
        <button type="button" data-mac-msg>Nachricht schreiben</button></p>
    </article></div>`;
}

// skills.js mit einfacher Syntaxfarbe; plain = reiner Text fürs Terminal
function codeLines(plain) {
  const tag = (cls, t) => (plain ? t : `<i class="${cls}">${esc(t)}</i>`);
  const k = (t) => tag('k', t);
  const s = (t) => tag('s', `'${t}'`);
  const p = (t) => tag('p', t);
  const c = (t) => tag('c', t);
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
// Seitenleiste und Tab sind echte Knöpfe: skills.js tippt den Code neu, die anderen öffnen Fenster
const codeHtml = () => `
  <div class="ed">
    <aside class="ed-side"><b>PORTFOLIO</b><button type="button" class="on" data-replay>${ICON.js} skills.js</button><button type="button" data-open="cv">${ICON.pdf} Lebenslauf.pdf</button><button type="button" data-open="plan">${ICON.md} Projektplan.md</button></aside>
    <div class="ed-main"><button type="button" class="ed-tab" data-replay title="Neu abspielen">${ICON.js} skills.js</button>
      <pre class="ed-code">${codeLines().map((l, i) => `<div class="ln" style="--d:${i}"><em>${i + 1}</em><span>${l}</span></div>`).join('')}<span class="caret"></span></pre></div>
  </div>`;

// Finder: Ordner in der Seitenleiste. Projekte öffnen eine Übersicht (Quick Look) mit Bild und Text.
const PROJECTS = [
  ...SITES.filter((s) => s.url).map((s) => ({ name: `${s.title}.webloc`, icon: 'web', title: s.title, text: `${s.sub}. ${s.embed === false ? 'Als Bild' : 'Läuft live'} auf dem Monitor.`, img: s.img, url: s.url, go: 'monitor' })),
  ...VIDEOS.map((v) => ({ name: `${v.title}.mp4`, icon: 'film', title: v.title, text: `${v.tag}. ${v.text}`, img: v.img, url: v.url, go: 'monitor' })),
];
// Papierkorb: kleine Geschichten statt leerer Ordner
const TRASH = [
  { name: 'logo_final_v17_FINAL_wirklich.ai', icon: 'doc', text: 'Version 17 war es dann doch nicht. Version 23 ist das Logo, das heute auf der Visitenkarte liegt.' },
  { name: 'portfolio-v1-greybox.blend', icon: 'doc', text: 'Der erste Schreibtisch: graue Kisten statt Möbel. So hat dieses Portfolio am 09.12.2026 angefangen.' },
  { name: 'katze-ohne-fell.png', icon: 'img', text: 'Hope vor dem Fell-Shader. Wir reden nicht darüber.' },
  { name: 'meine-erste-website.html', icon: 'doc', text: '<marquee>Willkommen auf meiner Homepage!</marquee> – mit Besucherzähler. Ein Klassiker.' },
];

const PLAN_SUB = 'Desk Portfolio · Interaktive Medien V · Abgabe 08.01.2027';
const PLAN = [['M0', 'Setup', '09.–10.12.', true], ['M1', 'Greybox mit Grundformen', '11.–15.12.', true], ['M2', 'Blender-Szene', '16.–21.12.', true], ['M3', 'Inhalte + Backend', '22.–28.12.', true], ['M4', 'Polish & UX', '29.12.–04.01.', false], ['M5', 'Doku & Abgabe', '05.–07.01.', false]];
const planText = () => ['# Projektplan', PLAN_SUB, '', ...PLAN.map(([m, t, d, ok]) => `${ok ? '✓' : '○'} ${m}  ${d.padEnd(15)}${t}`)].join('\n');
const planHtml = () => `
  <div class="pv-scroll md"><article class="paper"><h1>Projektplan</h1><p>${PLAN_SUB}</p>
    ${PLAN.map(([m, t, d, ok]) => `<div class="cv-row"><span class="cv-when">${m} · ${d}</span><div><strong>${ok ? '✓' : '○'} ${t}</strong></div></div>`).join('')}
  </article></div>`;
const aboutHtml = () => `
  <div class="ab"><div class="ab-logo">NK</div><h2>MacBook von Nils</h2><p>PortfolioOS 26.12</p>
    <dl>${[['Chip', 'three.js r187 (WebGL)'], ['Speicher', '6.8 MB Szene am Handy, 11 MB am Desktop'], ['Grafik', 'Blender, gebackene Verschattung'], ['Backend', 'Node.js + PostgreSQL'], ['Seriennummer', 'IM5-HS26']].map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
    <div class="fos-btns"><button type="button" class="fos-btn" data-open="cv">Lebenslauf</button><button type="button" class="fos-btn primary" data-mac-msg>Nils schreiben</button></div></div>`;
// Software: Widget auf dem Schreibtisch und Fenster mit allen Programmen
const widgetHtml = () => `
  <section class="fos-widget" aria-label="Software">
    <header><b>Software</b><button type="button" data-tool="">Alle anzeigen</button></header>
    <div class="tl-grid">${TOOLS.map((t) => `<button type="button" data-tool="${t.id}">${toolTile(t)}<span>${esc(t.name)}</span>${t.hours ? `<small>${hoursText(t)}</small>` : ''}</button>`).join('')}</div>
  </section>`;
const toolsHtml = () => `
  <div class="tl-list">${[...TOOLS].sort((a, b) => (b.hours ?? 0) - (a.hours ?? 0)).map((t) => `
    <div class="tl-row" data-row="${t.id}">${toolTile(t)}<div><b>${esc(t.name)}</b><small>${esc(t.kind)}</small></div>
      ${maxHours && t.hours ? `<span class="tl-bar"><i style="width:${Math.round((t.hours / maxHours) * 100)}%"></i></span><em>${hoursText(t)}</em>` : ''}</div>`).join('')}</div>`;
// Nachrichten wie am iPhone: eine Unterhaltung mit Nils, Eingabe unten
const msgsHtml = () => `
  <div class="ms"><aside class="ms-side"><button type="button" class="ms-thread on" data-focus-chat><span class="chat-avatar">NK</span><span><b>Nils Kindlimann</b><small>Schreib mir hier</small></span></button></aside>
    <div class="ms-main"><div class="ms-head"><span class="chat-avatar">NK</span><b>Nils Kindlimann</b></div><div class="chat-log" role="log" aria-live="polite" aria-label="Unterhaltung"></div>
      <form class="chat-input" novalidate><label class="hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>
        <textarea name="text" rows="1" aria-label="Nachricht" placeholder="iMessage"></textarea><button type="submit" aria-label="Senden">↑</button></form></div></div>`;
const quickHtml = () => '<div class="ql"><img alt=""><div><h3></h3><p></p><div class="fos-btns"><button type="button" class="fos-btn primary ql-go">Auf dem Monitor ansehen</button><a class="fos-btn ql-url" target="_blank" rel="noopener">Im Browser öffnen ↗</a></div></div></div>';
const quickBar = () => `<span class="fos-tools r"><button type="button" class="tb" data-step-q="-1" aria-label="Vorheriges Projekt">${ICON.prev}</button><button type="button" class="tb" data-step-q="1" aria-label="Nächstes Projekt">${ICON.next}</button></span>`;
// Finder: zurück/vor und drei Darstellungen in der Titelleiste
const VIEWS = [['icons', 'Symbole', ICON.grid], ['list', 'Liste', ICON.list], ['gallery', 'Galerie', ICON.gallery]];
const finderBar = () => `<span class="fos-tools"><button type="button" class="tb" data-hist="-1" aria-label="Zurück">${ICON.prev}</button><button type="button" class="tb" data-hist="1" aria-label="Vorwärts">${ICON.next}</button></span>
  <span class="fos-tools r seg" role="group" aria-label="Darstellung">${VIEWS.map(([id, n, svg]) => `<button type="button" class="tb" data-view="${id}" aria-label="Als ${n}" title="Als ${n}">${svg}</button>`).join('')}</span>`;
// Hintergrundbilder: id = data-wall (Bilder und Verläufe stehen in mac.css), word = Name im Terminal
const WALLS = [
  { id: '', word: 'nacht', name: 'Zürich bei Nacht' }, { id: 'autumn', word: 'herbst', name: 'Zürich im Herbst' }, { id: 'spring', word: 'frühling', name: 'Zürich im Frühling' },
  { id: 'warm', word: 'abendrot', name: 'Abendrot' }, { id: 'hope', word: 'hope', name: 'Hope', quest: true },
];
const prefsHtml = () => `
  <div class="pr"><h3>Erscheinungsbild</h3>
    <div class="pr-row">${[['light', 'Hell'], ['dark', 'Dunkel']].map(([id, n]) => `<button type="button" class="pr-tile" data-look="${id}"><i class="pr-look ${id}"><b></b></i><span>${n}</span></button>`).join('')}</div>
    <h3>Hintergrundbild</h3><div class="pr-row pr-walls"></div>
    <h3 class="pr-dock">Dock</h3><button type="button" class="pr-switch" role="switch" data-mag><span>Vergrösserung unter der Maus</span><i></i></button></div>`;
const trashNoteHtml = () => '<div class="ql tn"><div><h3></h3><p></p><div class="fos-btns"><button type="button" class="fos-btn primary" data-act="close">OK</button></div></div></div>';
const termHtml = () => '<div class="tm"><pre class="tm-out" role="log" aria-live="polite"></pre><label class="tm-line"><span class="tm-ps">nils@macbook ~ %</span><input aria-label="Terminal-Eingabe" spellcheck="false" autocomplete="off" autocapitalize="off" autocorrect="off"></label></div>';

// «Wo ist?»: Halsband-Tracker von Hope. Links die Liste (ein Eintrag), rechts Formular oder Karte.
// Die Karte ist ein Grundriss des Zimmers von oben (eigene Zeichnung, gedämpfte Kartenfarben).
const PIN = { shelf: [341, 40], home: [205, 128] }; // Punkt im Grundriss (viewBox 400×260)
const roomSvg = () => `
  <svg class="wo-svg" viewBox="0 0 400 260" role="img" aria-label="Grundriss des Zimmers">
    <rect x="10" y="10" width="380" height="240" rx="16" class="wo-floor"/>
    <path d="M10 70v80" class="wo-window"/><text x="22" y="114" class="wo-t">Fenster</text>
    <path d="M44 250h52" class="wo-gap"/><path d="M44 250a52 52 0 0 1 52-52" class="wo-door"/><path d="M44 250v-52" class="wo-door"/><text x="58" y="240" class="wo-t">Tür</text>
    <rect x="92" y="16" width="86" height="9" rx="3" class="wo-cork"/><text x="135" y="40" class="wo-t" text-anchor="middle">Pinnwand</text>
    <rect x="296" y="18" width="88" height="38" rx="5" class="wo-shelf"/><path d="M296 31h88M296 44h88" class="wo-line"/><text x="340" y="72" class="wo-t" text-anchor="middle">Bücherregal</text>
    <rect x="138" y="94" width="134" height="64" rx="9" class="wo-desk"/><rect x="182" y="114" width="46" height="28" rx="4" class="wo-mat"/>
    <circle cx="205" cy="180" r="13" class="wo-chair"/><text x="205" y="88" class="wo-t" text-anchor="middle">Schreibtisch</text>
    <rect x="286" y="192" width="96" height="48" rx="14" class="wo-sofa"/><text x="334" y="220" class="wo-t" text-anchor="middle">Sofa</text>
    <g class="wo-pin"><circle r="24" class="wo-ring"/><circle r="10" class="wo-dot"/><text y="3.5" class="wo-paw" text-anchor="middle">🐾</text><text x="-16" y="4" class="wo-lbl" text-anchor="end">Hope</text></g>
  </svg>`;
const findHtml = () => `
  <div class="wo"><aside class="wo-side"><b>Objekte</b>
      <button type="button" class="wo-item on" data-wo-item><span class="wo-ava">${ICON.paw}</span><span><b>Hope · Halsband-Tracker</b><small class="wo-sub"></small></span></button></aside>
    <div class="wo-main">
      <form class="wo-form" novalidate><h3>Hope · Halsband-Tracker</h3><p class="wo-intro"></p>
        <label class="wo-field"><span>Tracker-Nummer</span><input name="code" placeholder="z. B. HOPE-0000" spellcheck="false" autocomplete="off" autocapitalize="characters" autocorrect="off" aria-describedby="wo-err"></label>
        <p class="wo-err" id="wo-err" aria-live="polite"></p>
        <div class="fos-btns"><button type="submit" class="fos-btn primary">Suchen</button></div></form>
      <div class="wo-map" hidden>${roomSvg()}
        <div class="wo-card"><span class="wo-ava">${ICON.paw}</span><div><b class="wo-where"></b><small class="wo-seen"></small></div></div>
        <p class="wo-status" aria-live="polite"></p>
        <div class="fos-btns"><button type="button" class="fos-btn" data-wo-ping>Ton abspielen</button><button type="button" class="fos-btn primary" data-wo-back>Zum Schreibtisch</button></div></div></div></div>`;

// ---------- Terminal ----------
const CAT = String.raw`
   /\_/\
  ( ^.^ )   Hope ist gefunden 🧡
   > ^ <    Sie liegt wieder auf ihrer Matte.`;
// Was «hope» je nach Stufe der Quest sagt (Index = Stufe)
const HOPE_HINT = [
  'Hope schläft auf ihrer Schneidematte 💤 Aber Vorsicht: Sie versteckt sich gern, wenn keiner hinschaut.',
  'Hope ist nicht auf ihrer Matte! Sie versteckt sich gern. Ihr Halsband hat einen Tracker: probier «ping hope».',
  'Leuchtende Pfoten … Hope schläft gern auf Papier. «ping hope» sucht ihr Halsband.',
  'Auf dem Anhänger steht eine Tracker-Nummer. Öffne «Wo ist?» im Dock oder tipp «find hope».',
  'Zwei Augen beim Bücherregal … Ein Leckerli hilft, dann das Beweisfoto für Mira 📸 (iPhone, Kamera-App)',
  CAT.slice(1),
];
// ---------- Fenster ----------
// x/y/w/h in Prozent der Arbeitsfläche, damit es auch in der schmalen Variante passt.
// c: gleiches in der schmalen Variante (Handy, Standard FULL) · bar: Knöpfe in der Titelleiste
// min/cMin: kleinste Grösse [Breite, Höhe] beim Ziehen, normal und schmal (Standard 360 × 240 und 320 × 220)
// lights: 3 = Schliessen/Ablegen/Vollbild (Apps im Dock), 1 = nur Schliessen (Fenster ohne Dock-App)
const FULL = [3, 8.4, 94, 73.5];
const WINS = {
  msgs: { title: 'Nachrichten', app: 'Nachrichten', r: [18, 12, 52, 72], cls: 'w-msgs', min: [480, 300], html: msgsHtml, lights: 3 },
  about: { title: 'Über diesen Mac', app: 'Finder', r: [33, 14, 34, 64], c: [12, 8.4, 76, 73.5], cls: 'w-about', html: aboutHtml, lights: 1 },
  plan: { title: 'Projektplan.md', app: 'Vorschau', r: [14, 10, 44, 48], cls: 'w-cv', html: planHtml, lights: 1 },
  quick: { title: 'Übersicht', app: 'Finder', r: [26, 12, 48, 68], c: [8, 8.4, 84, 73.5], cls: 'w-quick', min: [420, 300], cMin: [480, 280], html: quickHtml, lights: 1, bar: quickBar },
  note: { title: 'Papierkorb', app: 'Finder', r: [32, 28, 36, 27], c: [16, 22, 68, 44], cls: 'w-note', html: trashNoteHtml, lights: 1 },
  cv: { title: 'Lebenslauf.pdf', app: 'Vorschau', r: [2.5, 5.5, 45, 80], open: true, cls: 'w-cv', html: cvHtml, lights: 3 },
  code: { title: 'skills.js — portfolio', app: 'Code', r: [41, 10, 50, 60], cls: 'w-code dark', html: codeHtml, lights: 3 },
  files: { title: 'Schreibtisch', app: 'Finder', r: [22, 16, 52, 56], cls: 'w-files', min: [430, 290], cMin: [400, 250], html: () => '<div class="fi"><aside class="fi-side"></aside><div class="fi-main"><div class="fi-view"></div><footer class="fi-foot"></footer></div></div>', lights: 3, bar: finderBar },
  term: { title: 'nils — zsh', app: 'Terminal', r: [28, 32, 50, 52], cls: 'w-term dark', html: termHtml, lights: 3 },
  tools: { title: 'Software', app: 'Finder', r: [50, 9, 36, 74], cls: 'w-tools', html: toolsHtml, lights: 1 },
  prefs: { title: 'Einstellungen', app: 'Einstellungen', r: [28, 15, 44, 53], cls: 'w-prefs', html: prefsHtml, lights: 1 },
  find: { title: 'Wo ist?', app: 'Wo ist?', r: [16, 6, 62, 76], cls: 'w-find', min: [580, 380], cMin: [380, 280], html: findHtml, lights: 3 },
};
// Diese Fenster schliesst auch Esc (kurze Einblendungen, «Wo ist?»); sonst bringt Esc zurück zum Tisch
const TRANSIENT = new Set(['about', 'quick', 'note', 'tools', 'prefs', 'find']);
const lightsHtml = (n) => `<span class="fos-lights"><button type="button" class="l1" data-act="close" aria-label="Schliessen">×</button>${n === 3 ? '<button type="button" class="l2" data-act="min" aria-label="Im Dock ablegen">–</button><button type="button" class="l3" data-act="zoom" aria-label="Zoomen">+</button>' : ''}</span>`;

// onGo(id): zu einem Objekt fliegen · onPing(): Hope im Regal miauen lassen · onBack(): zurück zum Schreibtisch
export function createFakeOs(camera, macbook, { onGo, quest, onPing, onBack } = {}) {
  const screen = macbook.getObjectByName('screen');
  // Etwas kleiner als die Bildfläche des Modells, damit die Ecken (in CSS gerundet) nie über
  // Glas und Rahmen hinausragen, auch schräg von der Seite gesehen. Anteile der halben Breite/Höhe.
  const full = macbook.userData.pageRect;
  const INSET_X = 0.012;
  const INSET_Y = 0.018;
  const cy = (full.top + full.bottom) / 2;
  const hh = ((full.top - full.bottom) / 2) * (1 - INSET_Y);
  const rect = { half: full.half * (1 - INSET_X), top: cy + hh, bottom: cy - hh };
  const v = new THREE.Vector3();
  const root = document.createElement('div');
  root.className = 'fos';
  root.style.setProperty('--spring', SOFT);
  root.setAttribute('aria-label', 'macOS auf dem MacBook');
  root.innerHTML = `
    <div class="fos-wall" data-wall=""></div>
    <div class="fos-menu" role="menubar"><button type="button" class="fos-mark" data-menu="nk" aria-label="NK-Menü">NK</button><button type="button" class="fos-app" data-menu="app">Vorschau</button>
      ${['Ablage', 'Darstellung', 'Gehe zu', 'Fenster', 'Hilfe'].map((m) => `<button type="button" class="fos-m" data-menu="${m}">${m}</button>`).join('')}
      <span class="fos-right"><button type="button" class="fos-st fos-paw" data-menu="quest" aria-label="Wo ist Hope?"${quest ? '' : ' hidden'}>${ICON.paw}<i class="fos-badge"></i></button>
      <button type="button" class="fos-st fos-glass" data-spot aria-label="Suchen" title="Suchen (⌘K)">${ICON.glass}</button>
      <button type="button" class="fos-st fos-clock" data-menu="clock"></button></span></div>
    <div class="fos-dd" role="menu" hidden></div>
    <div class="fos-veil" hidden><div class="fos-boot"><b>NK</b><i><em></em></i></div><p>Klicken zum Aufwecken</p></div>
    <div class="fos-toast" role="status" hidden></div>
    <div class="fos-snap" hidden></div>
    <div class="fos-icons"></div>
    ${widgetHtml()}
    ${Object.entries(WINS).map(([id, w]) => `
      <section class="fos-win ${w.cls}" data-win="${id}" data-app="${w.app}" aria-label="${esc(w.title)}"${w.open ? '' : ' hidden'}>
        <div class="fos-bar">${lightsHtml(w.lights)}${w.bar?.() ?? ''}<span class="fos-title">${esc(w.title)}</span></div>
        <div class="fos-body">${w.html()}</div>
        ${['e', 's', 'w', 'se', 'sw'].map((d) => `<i class="rz ${d}" data-rz="${d}"></i>`).join('')}
      </section>`).join('')}
    <nav class="fos-dock">${APPS.map((a) => `<button type="button" class="fos-app-i" data-app-id="${a.id}" style="background:${a.bg}" aria-label="${a.name}">${ICON[a.id]}<span class="fos-label">${a.name}</span><span class="fos-dot"></span></button>`).join('')}
      <span class="fos-sep"></span><button type="button" class="fos-app-i" data-app-id="trash" style="background:linear-gradient(160deg,#f4f5f7,#c9ced4)" aria-label="Papierkorb">${ICON.trash}<span class="fos-label">Papierkorb</span></button></nav>
    <div class="sp" role="dialog" aria-label="Suchen" hidden><label class="sp-in">${ICON.glass}<input type="text" placeholder="Suchen" aria-label="Suchen" role="combobox" aria-expanded="true" aria-controls="sp-list" spellcheck="false" autocomplete="off" autocapitalize="off" autocorrect="off" enterkeyhint="go"></label><div class="sp-list" id="sp-list" role="listbox"></div></div>`;
  document.body.append(root);

  const $ = (s) => root.querySelector(s);
  const wins = Object.fromEntries([...root.querySelectorAll('.fos-win')].map((w) => [w.dataset.win, w]));
  let H = null; // aktuelle Homographie (für Ziehen)
  let W = 0;
  let zTop = 10;
  let paintT = 0; // repaint() läuft schon beim Aufbau (gespeichertes Hintergrundbild)
  let shown = false; // HTML liegt sichtbar über dem Bildschirm
  const stage = () => quest?.stage ?? 0;
  const files = () => FILES;
  // offen auf dem Schreibtisch · w.dataset.gone = 'min' (im Dock) oder 'closing' (blendet gerade aus)
  const visible = () => [...root.querySelectorAll('.fos-win:not([hidden])')].filter((w) => !w.dataset.gone);
  const topmost = (list) => list.sort((a, b) => (b.style.zIndex || 0) - (a.style.zIndex || 0))[0];
  const dock = $('.fos-dock');
  const anims = new WeakMap(); // laufende Bewegung je Fenster
  let compact = false;
  let rest = null; // Dock: Plätze [{ x, w }] in Ruhe, gemessen beim ersten Darüberfahren
  let SH = 0; // Höhe der Arbeitsfläche

  // Feste Arbeitsfläche: 1280 px breit, am Handy 600 (sonst wird die Schrift winzig). Fenster an ihre Startplätze.
  function layout() {
    const small = innerWidth < 700 || innerHeight < 500;
    const w = small ? 600 : 1280;
    if (w === W) return false;
    W = w;
    compact = small;
    SH = Math.round((w * (rect.top - rect.bottom)) / (rect.half * 2));
    root.style.width = `${w}px`;
    root.style.height = `${SH}px`;
    root.classList.toggle('compact', small);
    rest = null; // Dock neu messen
    for (const [id, o] of Object.entries(WINS)) {
      const r = small ? o.c ?? FULL : o.r;
      wins[id].classList.remove('zoomed');
      delete wins[id].dataset.snap;
      setRect(wins[id], (r[0] * W) / 100, (r[1] * SH) / 100, (r[2] * W) / 100, (r[3] * SH) / 100);
    }
    return true;
  }
  function setRect(w, x, y, ww, wh) {
    Object.assign(w.style, { left: `${x}px`, top: `${y}px`, width: `${ww}px`, height: `${wh}px` });
  }
  // Grösse und Platz wechseln federnd (Zoomen, Anordnen)
  function glide(w, change) {
    if (!calm()) {
      w.classList.add('glide');
      clearTimeout(w.glideT);
      w.glideT = setTimeout(() => w.classList.remove('glide'), 480);
      void w.offsetWidth;
    }
    change();
  }
  function play(w, frames, opts, done) {
    anims.get(w)?.cancel();
    if (calm()) { anims.delete(w); done?.(); return null; }
    const a = w.animate(frames, opts);
    anims.set(w, a);
    a.onfinish = () => { if (anims.get(w) === a) anims.delete(w); done?.(); a.cancel(); };
    return a;
  }
  function front(w) {
    root.querySelectorAll('.fos-win.front').forEach((o) => o.classList.remove('front'));
    w.classList.add('front');
    if (zTop > 800) { // unter Dock und Menüleiste bleiben: Reihenfolge neu durchzählen
      zTop = 10;
      Object.values(wins).sort((a, b) => (a.style.zIndex || 0) - (b.style.zIndex || 0)).forEach((o) => { o.style.zIndex = ++zTop; });
    }
    w.style.zIndex = ++zTop;
    $('.fos-app').textContent = w.dataset.app;
    updateDots();
  }
  function frontNext() {
    const next = topmost(visible());
    if (next) return front(next);
    root.querySelectorAll('.fos-win.front').forEach((o) => o.classList.remove('front'));
    $('.fos-app').textContent = 'Finder';
    updateDots();
  }
  function openWin(id) {
    const w = wins[id];
    if (!w) return;
    const fresh = w.hidden || w.dataset.gone === 'closing';
    const back = w.dataset.gone === 'min';
    delete w.dataset.gone;
    if (back) genie(w, true);
    else if (fresh) {
      w.hidden = false;
      play(w, [{ transform: 'scale(.9)', opacity: 0 }, { opacity: 1, offset: 0.35 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: BOUNCY });
      const icon = APPS.find((a) => a.win === id) && root.querySelector(`[data-app-id="${APPS.find((a) => a.win === id).id}"]`);
      if (icon && shown && !calm()) icon.animate([{ translate: '0 0' }, { translate: '0 -20px', easing: 'cubic-bezier(.5,0,.9,.5)' }, { translate: '0 0' }], { duration: 460, easing: 'cubic-bezier(.1,.6,.4,1)' });
    }
    front(w);
    if (id === 'code' && fresh && !back) replay(w);
    if (id === 'term') { greet(); focusSoon(input); }
    if (id === 'msgs') msgChat.open();
    if (id === 'prefs') renderPrefs();
    if (id === 'find') { if (fresh) renderFind(); setTimeout(() => { if (!findForm.hidden) findInput.focus({ preventScroll: true }); }, 30); }
    quest?.emit('mac', { id });
  }
  const focusSoon = (el) => setTimeout(() => { if (shown) el.focus({ preventScroll: true }); }, 30);
  // Zentrale Weiche: Ordner öffnen den Finder, alles andere ein Fenster
  function open(id) {
    if (FOLDERS[id]) { showFolder(id); openWin('files'); return; }
    openWin(id);
  }
  function close(w) {
    if (w.contains(document.activeElement)) document.activeElement.blur();
    if (w.dataset.gone === 'min') { w.hidden = true; delete w.dataset.gone; updateDots(); return; }
    w.dataset.gone = 'closing';
    w.classList.remove('front');
    frontNext();
    play(w, [{ transform: 'none', opacity: 1 }, { transform: 'scale(.95)', opacity: 0 }], { duration: 150, easing: 'ease-in', fill: 'forwards' }, () => {
      if (w.dataset.gone !== 'closing') return; // inzwischen wieder geöffnet
      w.hidden = true;
      w.classList.remove('zoomed');
      delete w.dataset.gone;
    });
  }
  // Gelbe Ampel: das Fenster fliesst ins Dock-Icon (Flaschengeist), das Icon holt es auf demselben Weg zurück
  function genie(w, back) {
    const running = anims.get(w);
    if (running?.genie) { running.reverse(); return; } // mitten in der Bewegung umkehren
    w.hidden = false;
    const icon = root.querySelector(`[data-app-id="${APPS.find((a) => a.name === w.dataset.app)?.id ?? 'files'}"]`);
    const ir = { x: W / 2 - dock.offsetWidth / 2 + icon.offsetLeft, y: SH - 6 - dock.offsetHeight + icon.offsetTop, w: icon.offsetWidth, h: icon.offsetHeight };
    const frames = genieFrames({ x: w.offsetLeft, y: w.offsetTop, w: w.offsetWidth, h: w.offsetHeight }, ir);
    w.style.transformOrigin = '0 0';
    const a = play(w, frames, { duration: 560, direction: back ? 'reverse' : 'normal', fill: 'both' }, () => {
      w.style.transformOrigin = '';
      if (w.dataset.gone === 'min') w.hidden = true;
    });
    if (a) a.genie = true;
  }
  function minimize(w) {
    if (w.contains(document.activeElement)) document.activeElement.blur();
    w.dataset.gone = 'min';
    w.classList.remove('front');
    genie(w, false);
    frontNext();
  }
  const zoom = (w) => glide(w, () => { delete w.dataset.snap; w.classList.toggle('zoomed'); });
  // Halbe Fläche links/rechts oder zurück in die Mitte
  function arrange(w, side) {
    glide(w, () => {
      const f = freeSize(w);
      w.classList.remove('zoomed');
      if (side === 'c') { delete w.dataset.snap; setRect(w, (W - f.w) / 2, Math.max(32, (SH - 72 - f.h) / 2 + 13), f.w, f.h); return; }
      w.dataset.free = `${f.w},${f.h}`;
      w.dataset.snap = side;
      setRect(w, ...snapRect(side));
    });
  }
  const snapRect = (side) => [side === 'l' ? 8 : W / 2 + 4, 34, W / 2 - 12, SH - 34 - dock.offsetHeight - 14];
  function freeSize(w) {
    if (w.dataset.snap && w.dataset.free) { const [a, b] = w.dataset.free.split(',').map(Number); return { w: a, h: b }; }
    return { w: parseFloat(w.style.width), h: parseFloat(w.style.height) };
  }
  function updateDots() {
    for (const a of APPS) {
      const on = Object.values(wins).some((w) => w.dataset.app === a.name && (w.dataset.gone === 'min' || (!w.hidden && !w.dataset.gone)));
      root.querySelector(`[data-app-id="${a.id}"]`).classList.toggle('running', on);
    }
  }
  function replay(w) {
    const code = w.querySelector('.ed-code');
    code.classList.remove('typing');
    void code.offsetWidth; // Animation neu starten
    code.classList.add('typing');
  }
  const contact = () => open('msgs'); // Nachrichten-Fenster auf dem Mac

  // ---------- Menüs (Menüleiste und Statusleiste) ----------
  const dd = $('.fos-dd');
  const veil = $('.fos-veil');
  const toastEl = $('.fos-toast');
  let toastT = 0;
  const toast = (t) => { toastEl.textContent = t; toastEl.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { toastEl.hidden = true; }, Math.max(2600, t.length * 55)); };
  toastEl.addEventListener('click', () => { toastEl.hidden = true; });
  const frontWin = () => root.querySelector('.fos-win.front:not([hidden])');
  const daysLeft = () => Math.max(0, Math.ceil((DEADLINE - new Date()) / 864e5));
  // ---------- Erscheinungsbild und Hintergrund (bleiben auf diesem Gerät gespeichert) ----------
  const look = { dark: false, wall: '', mag: true };
  try { Object.assign(look, JSON.parse(localStorage.getItem('nk-mac') ?? '{}')); } catch { /* privat oder kaputt: Standard */ }
  const saveLook = () => { try { localStorage.setItem('nk-mac', JSON.stringify(look)); } catch { /* privat/voll */ } };
  const walls = () => WALLS.filter((w) => !w.quest || stage() >= DONE);
  function setDark(on) {
    look.dark = !!on;
    root.classList.add('theming'); // Farben kurz weich überblenden
    clearTimeout(setDark.t);
    setDark.t = setTimeout(() => root.classList.remove('theming'), 450);
    root.classList.toggle('dark-mode', look.dark);
    saveLook();
    renderPrefs();
    repaint();
  }
  const layers = () => [...root.querySelectorAll(':scope > .fos-wall')];
  function setWall(id) {
    look.wall = walls().some((w) => w.id === id) ? id : '';
    saveLook();
    renderPrefs();
    const old = layers().pop();
    if (old.dataset.wall === look.wall) return;
    const el = document.createElement('div');
    el.className = 'fos-wall';
    el.dataset.wall = look.wall;
    old.after(el);
    const done = () => { while (el.previousElementSibling?.classList.contains('fos-wall')) el.previousElementSibling.remove(); repaint(); };
    if (!shown || calm()) return done();
    // erst überblenden, wenn das Bild geladen ist
    el.style.opacity = 0;
    const url = getComputedStyle(el).backgroundImage.match(/url\("?([^")]+)/)?.[1];
    const im = new Image();
    im.onload = im.onerror = () => { el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: 'ease' }).onfinish = () => done(); el.style.opacity = ''; };
    if (url) im.src = url; else im.onload();
  }
  function renderPrefs() {
    const w = wins.prefs;
    w.querySelector('.pr-walls').innerHTML = walls().map((x) => `<button type="button" class="pr-tile" data-wallpick="${x.id}"><i class="fos-wall" data-wall="${x.id}"></i><span>${x.name}</span></button>`).join('');
    const on = (el, v) => { el.classList.toggle('on', v); el.setAttribute('aria-pressed', v); };
    w.querySelectorAll('[data-look]').forEach((b) => on(b, (b.dataset.look === 'dark') === look.dark));
    w.querySelectorAll('[data-wallpick]').forEach((b) => on(b, b.dataset.wallpick === look.wall));
    w.querySelector('[data-mag]').setAttribute('aria-checked', look.mag);
  }

  // Einträge: [Text, Befehl, { on: Häkchen, off: gesperrt, key: Taste }] · '-' Trennlinie · { h: Text } Überschrift
  // · { t: Text } Zeile (beides nur Text, keine Aktion) · { html } eigener Inhalt
  const winTitle = (id) => wins[id].querySelector('.fos-title').textContent || WINS[id].title;
  const openList = (app) => Object.entries(wins).filter(([, w]) => (!w.hidden && !w.dataset.gone) || w.dataset.gone === 'min').filter(([, w]) => !app || w.dataset.app === app);
  const winItems = (app) => openList(app).map(([id, w]) => [winTitle(id), `win:${id}`, { on: w === frontWin(), min: w.dataset.gone === 'min' }]);
  // Monatsblatt in der Uhr: heute rot, Abgabetag orange
  function monthHtml() {
    const [y, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Zurich' }).format(new Date()).split('-').map(Number);
    const lead = (new Date(y, m - 1, 1).getDay() + 6) % 7;
    const days = new Date(y, m, 0).getDate();
    const due = DEADLINE.getFullYear() === y && DEADLINE.getMonth() === m - 1 ? DEADLINE.getDate() : 0;
    return `<div class="cal"><b>${new Date(y, m - 1, 1).toLocaleDateString('de-CH', { month: 'long', year: 'numeric' })}</b>${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((t) => `<small>${t}</small>`).join('')}${'<i></i>'.repeat(lead)}${Array.from({ length: days }, (_, i) => `<span${i + 1 === d ? ' class="now"' : i + 1 === due ? ' class="due"' : ''}>${i + 1}</span>`).join('')}</div>`;
  }
  const MENUS = {
    nk: () => [['Über diesen Mac', 'about'], '-', ['Einstellungen …', 'prefs'], '-', ['Ruhezustand', 'sleep'], ['Neustart …', 'restart']],
    app: () => {
      const a = $('.fos-app').textContent;
      return [...(a === 'Finder' ? [['Neues Finder-Fenster', 'finder'], ['Papierkorb öffnen', 'go:trash'], '-'] : []), ['Fenster schliessen', 'close', { off: !frontWin() }], a === 'Finder' ? ['Alle Fenster schliessen', 'closeall', { off: !openList().length }] : [`${a} beenden`, `quit:${a}`]];
    },
    Ablage: () => [['Neues Finder-Fenster', 'finder'], ['Lebenslauf öffnen', 'cv'], ['Projektplan öffnen', 'plan'], '-', ['Suchen …', 'spot', { key: '⌘K' }], ['Link zu nkstudios.ch kopieren', 'copy'], '-', ['Fenster schliessen', 'close', { off: !frontWin() }]],
    Darstellung: () => {
      const f = frontWin();
      return [...(f === wins.files ? [...VIEWS.map(([id, n]) => [`Als ${n}`, `view:${id}`, { on: view === id }]), '-'] : []),
        ['Heller Modus', 'light', { on: !look.dark }], ['Dunkler Modus', 'dark', { on: look.dark }], '-',
        ['Hintergrundbild wechseln', 'wall'], ['Hintergrundbild auswählen …', 'prefs'], '-', [f?.classList.contains('zoomed') ? 'Zoom beenden' : 'Fenster zoomen', 'zoom', { off: !f }]];
    },
    'Gehe zu': () => [['Zurück', 'hist:-1', { off: frontWin() !== wins.files || hist.at < 1 }], '-', ...Object.entries(FOLDERS).map(([id, f]) => [f.name, `go:${id}`]), '-', ['nkstudios.ch ↗', 'url:website'], ['GitHub ↗', 'url:github'], ['LinkedIn ↗', 'url:linkedin']],
    Fenster: () => {
      const f = frontWin();
      const list = winItems();
      return [['Im Dock ablegen', 'min', { off: !f?.querySelector('.l2') }], ...(compact ? [] : [['Links anordnen', 'tile:l', { off: !f }], ['Rechts anordnen', 'tile:r', { off: !f }]]), ['Zentrieren', 'tile:c', { off: !f }], '-',
        ...(list.length ? [...list, '-', ['Alle schliessen', 'closeall']] : [{ h: 'Keine Fenster offen' }])];
    },
    Hilfe: () => [['Was kann ich hier tun?', 'tips'], ['Terminal-Befehle', 'help'], '-', ['Nils schreiben', 'contact']],
    clock: () => [{ h: new Intl.DateTimeFormat('de-CH', { timeZone: 'Europe/Zurich', dateStyle: 'full' }).format(new Date()) }, { html: monthHtml() }, '-', [daysLeft() ? `Abgabe IM5 am 8. Januar · noch ${daysLeft()} ${daysLeft() === 1 ? 'Tag' : 'Tage'}` : 'Projektplan IM5', 'plan']],
    quest: () => {
      const s = stage();
      return [{ h: 'Wo ist Hope?' }, { t: QUEST_LINE[s] ?? QUEST_LINE[0] }, '-', ['«Wo ist?» öffnen', 'find'], ...(s > 0 ? [['Quest zurücksetzen', 'q:reset']] : [])];
    },
  };
  let menuKeep = 0; // bis dahin schliesst ein Klick auf denselben Menüknopf nicht (Wechsel per Hover, Drücken und Ziehen)
  let menuFocus = null; // Fokus vor dem Öffnen, Esc gibt ihn zurück
  function fillMenu(id, items) {
    dd.innerHTML = items.map((m) => (m === '-' ? '<hr>' : m.h ? `<p class="fos-dd-h">${esc(m.h)}</p>` : m.t ? `<p class="fos-dd-t">${esc(m.t)}</p>` : m.html
      ?? `<button type="button" role="menuitem" data-cmd="${esc(m[1])}"${m[2]?.off ? ' aria-disabled="true"' : ''}><i>${m[2]?.min ? '◆' : m[2]?.on ? '✓' : ''}</i><span>${esc(m[0])}</span>${m[2]?.key ? `<kbd>${m[2].key}</kbd>` : ''}</button>`)).join('');
    dd.classList.toggle('marks', items.some((m) => m[2]?.on || m[2]?.min));
    if (dd.hidden) menuFocus = root.contains(document.activeElement) ? document.activeElement : null;
    dd.dataset.for = id;
    dd.hidden = false;
    toastEl.hidden = true; // Meldung würde das Menü oben rechts verdecken
    root.querySelectorAll('[data-menu].open').forEach((b) => b.classList.remove('open'));
  }
  const menuItems = () => [...dd.querySelectorAll('[data-cmd]:not([aria-disabled])')];
  function openMenu(btn, keys) {
    const id = btn.dataset.menu;
    if (dd.dataset.for === id && !dd.hidden) return performance.now() > menuKeep && closeMenu(); // zweiter Klick schliesst
    closeSpot();
    fillMenu(id, MENUS[id]());
    dd.style.left = `${Math.max(6, Math.min(btn.offsetLeft + (btn.closest('.fos-right')?.offsetLeft ?? 0), W - dd.offsetWidth - 6))}px`;
    dd.style.top = '';
    btn.classList.add('open');
    if (keys) menuItems()[0]?.focus({ preventScroll: true });
  }
  // Kontextmenü (Rechtsklick, langes Drücken) an der Stelle x/y
  function openContext(x, y, items) {
    closeSpot();
    fillMenu('ctx', items);
    dd.style.left = `${Math.max(6, Math.min(x, W - dd.offsetWidth - 6))}px`;
    dd.style.top = `${Math.max(compact ? 32 : 28, Math.min(y, SH - dock.offsetHeight - dd.offsetHeight - 14))}px`;
  }
  function closeMenu(giveBack) {
    const had = dd.contains(document.activeElement);
    dd.hidden = true;
    dd.dataset.for = '';
    root.querySelectorAll('[data-menu].open').forEach((b) => b.classList.remove('open'));
    if (giveBack && had) menuFocus?.focus({ preventScroll: true });
  }
  // Menü offen: über die Leiste fahren wechselt das Menü (wie am Mac), der Eintrag unter der Maus hat den Fokus
  root.addEventListener('pointerover', (e) => {
    if (dd.hidden) return;
    const mb = e.target.closest('[data-menu]');
    if (mb && dd.dataset.for !== mb.dataset.menu && dd.dataset.for !== 'ctx') { openMenu(mb); menuKeep = performance.now() + 400; }
    const it = e.target.closest('[data-cmd]:not([aria-disabled])');
    if (it) it.focus({ preventScroll: true });
    else if (dd.contains(document.activeElement) && e.pointerType === 'mouse') document.activeElement.blur();
  });
  // Drücken öffnet sofort; wer gedrückt bis zum Eintrag zieht und loslässt, wählt ihn
  let pressed = false;
  let skipClick = false;
  root.addEventListener('pointerdown', (e) => {
    skipClick = false;
    const mb = e.pointerType === 'mouse' && e.button === 0 && e.target.closest('[data-menu]');
    pressed = !!mb;
    if (mb && dd.dataset.for !== mb.dataset.menu) { openMenu(mb); menuKeep = performance.now() + 60000; }
  });
  root.addEventListener('pointerup', (e) => {
    const c = pressed && e.target.closest('[data-cmd]:not([aria-disabled])');
    if (c) { skipClick = true; cmd(c.dataset.cmd); }
    else if (pressed && !e.target.closest('[data-menu], .fos-dd')) { skipClick = true; closeMenu(); }
    pressed = false;
  });
  // Tasten im Menü: hoch/runter, links/rechts zum Nachbarmenü, Anfangsbuchstabe. true = verarbeitet
  function menuKey(key) {
    const list = menuItems();
    const at = list.indexOf(document.activeElement);
    if (key === 'ArrowDown') list[(at + 1) % list.length]?.focus({ preventScroll: true });
    else if (key === 'ArrowUp') list[(at < 1 ? list.length : at) - 1]?.focus({ preventScroll: true });
    else if (key === 'Home') list[0]?.focus({ preventScroll: true });
    else if (key === 'End') list[list.length - 1]?.focus({ preventScroll: true });
    else if ((key === 'ArrowLeft' || key === 'ArrowRight') && dd.dataset.for !== 'ctx') {
      const bar = [...root.querySelectorAll('[data-menu]:not([hidden])')];
      const i = bar.findIndex((b) => b.dataset.menu === dd.dataset.for);
      openMenu(bar[(i + (key === 'ArrowRight' ? 1 : -1) + bar.length) % bar.length], true);
    } else if (key === 'Tab') closeMenu(true);
    else if (key.length === 1 && key !== ' ') list.find((b) => b.textContent.trim().toLowerCase().startsWith(key.toLowerCase()))?.focus({ preventScroll: true });
    else return false;
    return true;
  }
  // Rechtsklick: Dock-Icon, Fenster-Titelleiste oder Schreibtisch
  root.addEventListener('contextmenu', (e) => {
    if (!H || e.target.closest('input, textarea, a')) return;
    e.preventDefault();
    if (e.target.closest('.fos-dd, .fos-menu, .sp, .fos-veil')) return;
    const [x, y] = unproject(H, e.clientX, e.clientY);
    const app = APPS.find((a) => a.id === e.target.closest('[data-app-id]')?.dataset.appId);
    const w = e.target.closest('.fos-win');
    if (app) {
      const list = winItems(app.name);
      openContext(x - 60, SH, [...(list.length ? [...list, '-'] : []), ['Öffnen', app.win === 'files' ? 'finder' : app.win], ...(list.length ? [['Beenden', `quit:${app.name}`]] : [])]);
      dd.style.top = `${SH - dock.offsetHeight - dd.offsetHeight - 14}px`;
    } else if (e.target.closest('[data-app-id=trash]')) openContext(x, SH - 120, [['Öffnen', 'go:trash']]);
    else if (w) { if (e.target.closest('.fos-bar')) { front(w); openContext(x, y, [['Im Dock ablegen', 'min', { off: !w.querySelector('.l2') }], ...(compact ? [] : [['Links anordnen', 'tile:l'], ['Rechts anordnen', 'tile:r']]), ['Zentrieren', 'tile:c'], '-', ['Schliessen', 'close']]); } } else openContext(x, y, [['Neues Finder-Fenster', 'finder'], ['Terminal öffnen', 'term'], '-', ['Hintergrundbild wechseln', 'wall'], ['Einstellungen …', 'prefs'], '-', [look.dark ? 'Heller Modus' : 'Dunkler Modus', look.dark ? 'light' : 'dark']]);
  });
  function boot(sleepOnly) {
    veil.hidden = false;
    veil.classList.toggle('sleep', !!sleepOnly);
    if (sleepOnly) return;
    void veil.offsetWidth;
    veil.classList.add('booting');
    setTimeout(() => { veil.hidden = true; veil.classList.remove('booting'); }, 2200);
  }
  veil.addEventListener('click', () => { if (veil.classList.contains('sleep')) veil.hidden = true; });
  function cmd(c) {
    closeMenu();
    const [kind, arg] = c.split(/:(.*)/s);
    const f = frontWin();
    if (kind === 'win' || kind === 'go') return open(arg);
    if (kind === 'url') return window.open(LINKS[arg], '_blank', 'noopener');
    if (kind === 'view') return setView(arg);
    if (kind === 'hist') return step(Number(arg));
    if (kind === 'tile') return f && arrange(f, arg);
    if (kind === 'quit') return openList(arg).forEach(([, w]) => close(w));
    if (kind === 'q') { quest?.reset(); return toast('Quest zurückgesetzt. Hope liegt wieder auf ihrer Matte.'); }
    const act = {
      sleep: () => boot(true), restart: () => { openList().forEach(([, w]) => close(w)); boot(false); }, spot: openSpot,
      finder: () => open('desk'), contact, close: () => f && close(f), min: () => f && minimize(f), closeall: () => openList().forEach(([, w]) => close(w)),
      copy: () => { navigator.clipboard?.writeText(LINKS.website).then(() => toast('Link kopiert: nkstudios.ch'), () => toast('Kopieren nicht erlaubt – nkstudios.ch')); },
      dark: () => setDark(true), light: () => setDark(false), zoom: () => f && zoom(f),
      wall: () => { const all = walls(); const next = all[(all.findIndex((w) => w.id === look.wall) + 1) % all.length]; setWall(next.id); toast(`Hintergrundbild: ${next.name}`); },
      tips: () => toast(`Lupe oben rechts findet alles. Fenster an der Titelleiste ziehen${compact ? '' : ', am Rand loslassen teilt den Bildschirm'}. Im Terminal «help» tippen, im Papierkorb stöbern. «Wo ist?» findet Hope.`),
      help: () => { open('term'); enter('help'); },
    }[kind];
    if (act) act(); else open(kind); // sonst ist es der Name eines Fensters
  }

  // ---------- Finder ----------
  const KIND = { pdf: 'PDF-Dokument', js: 'JavaScript', md: 'Markdown', folder: 'Ordner', web: 'Weblink', film: 'Film', img: 'Bild', doc: 'Dokument' };
  const FOLDERS = {
    desk: { name: 'Schreibtisch', items: () => files() },
    docs: { name: 'Dokumente', items: () => [
      { name: 'Lebenslauf.pdf', icon: 'pdf', open: 'cv' },
      { name: 'skills.js', icon: 'js', open: 'code' },
      { name: 'Projektplan.md', icon: 'md', open: 'plan' },
    ] },
    proj: { name: 'Projekte', items: () => PROJECTS.map((p, i) => ({ name: p.name, icon: p.icon, quick: i, img: p.img, text: p.text })) },
    apps: { name: 'Programme', items: () => [...APPS.map((a) => ({ name: a.name, app: a, open: a.win === 'files' ? 'desk' : a.win })), { name: 'Einstellungen', app: PREFS_APP, open: 'prefs' }] },
    trash: { name: 'Papierkorb', items: () => TRASH.map((t, i) => ({ name: t.name, icon: t.icon, trash: i, text: 'Im Papierkorb. Öffnen zeigt, warum.' })) },
  };
  let folder = 'desk';
  let view = 'icons';
  let sel = 0; // gewähltes Objekt in der Galerie
  const hist = { list: ['desk'], at: 0 };
  // Programme erscheinen als kleine App-Kachel (gleiche Farbe wie im Dock), Filme und Seiten mit Vorschaubild
  const artHtml = (f, big) => (f.app ? `<i class="fos-tile" style="background:${f.app.bg}">${ICON[f.app.id]}</i>` : f.img && (big || view !== 'list') ? `<img class="fi-pic" src="${import.meta.env.BASE_URL}${f.img}" alt="" draggable="false">` : ICON[f.icon] ?? ICON.doc);
  const itemAttr = (f) => `${f.open ? ` data-open="${f.open}"` : ''}${f.quick !== undefined ? ` data-quick="${f.quick}"` : ''}${f.trash !== undefined ? ` data-trash="${f.trash}"` : ''}`;
  const kindOf = (f) => (f.app ? 'Programm' : KIND[f.icon] ?? KIND.doc);
  const itemHtml = (f, cls) => `<button type="button" class="${cls}"${itemAttr(f)}>${artHtml(f)}<span>${cls === 'fi-item' && view === 'icons' ? esc(f.name).replace(/\.(?=\w+$)/, '<wbr>.').replace(/_/g, '_<wbr>') : esc(f.name)}</span>${view === 'list' && cls === 'fi-item' ? `<small>${kindOf(f)}</small>` : ''}</button>`;
  function showFolder(id, fromHist) {
    if (id !== folder) sel = 0;
    folder = id;
    if (!fromHist && hist.list[hist.at] !== id) { hist.list = [...hist.list.slice(0, hist.at + 1), id]; hist.at = hist.list.length - 1; }
    const w = wins.files;
    const items = FOLDERS[id].items();
    w.querySelector('.fi-side').innerHTML = `<b>Favoriten</b>${Object.entries(FOLDERS).map(([k, f]) => `<button type="button" class="fi-nav${k === id ? ' on' : ''}" data-folder="${k}">${ICON[k === 'trash' ? 'trash' : 'folder']} ${f.name}</button>`).join('')}`;
    const box = w.querySelector('.fi-view');
    box.className = `fi-view ${view}`;
    if (view === 'gallery') {
      sel = Math.min(sel, items.length - 1);
      const f = items[sel];
      box.innerHTML = `<div class="fi-big">${artHtml(f, true)}<h3>${esc(f.name)}</h3><p>${esc(f.text ?? kindOf(f))}</p><button type="button" class="fos-btn"${itemAttr(f)}>Öffnen</button></div>
        <div class="fi-strip">${items.map((x, i) => `<button type="button" class="fi-thumb${i === sel ? ' on' : ''}" data-sel="${i}" aria-label="${esc(x.name)}">${artHtml(x)}</button>`).join('')}</div>`;
    } else box.innerHTML = (view === 'list' ? '<div class="fi-head"><span>Name</span><small>Art</small></div>' : '') + items.map((f) => itemHtml(f, 'fi-item')).join('');
    box.scrollTop = 0;
    w.querySelector('.fi-foot').textContent = `${items.length} Objekte`;
    w.querySelector('.fos-title').textContent = FOLDERS[id].name;
    w.querySelectorAll('[data-view]').forEach((b) => { b.classList.toggle('on', b.dataset.view === view); b.setAttribute('aria-pressed', b.dataset.view === view); });
    w.querySelectorAll('[data-hist]').forEach((b) => { b.disabled = !hist.list[hist.at + Number(b.dataset.hist)]; });
  }
  function setView(v) { view = v; showFolder(folder, true); }
  function step(n) {
    const id = hist.list[hist.at + n];
    if (!id) return;
    hist.at += n;
    showFolder(id, true);
  }
  function pick(i, focus) {
    const n = FOLDERS[folder].items().length;
    sel = (i + n) % n;
    showFolder(folder, true);
    const t = wins.files.querySelector('.fi-thumb.on');
    const strip = t.parentElement;
    strip.scrollLeft = t.offsetLeft - strip.clientWidth / 2 + t.offsetWidth / 2;
    if (focus) t.focus({ preventScroll: true });
  }
  // Pfeiltasten im Finder: Nachbar in der Zeile, hoch/runter nach Lage
  function finderKey(key, el) {
    if (view === 'gallery') {
      if (key !== 'ArrowLeft' && key !== 'ArrowRight') return false;
      pick(sel + (key === 'ArrowRight' ? 1 : -1), true);
      return true;
    }
    const list = [...wins.files.querySelectorAll('.fi-item')];
    const i = list.indexOf(el);
    if (i < 0) return false;
    let to = null;
    if (key === 'ArrowRight') to = list[i + 1];
    if (key === 'ArrowLeft') to = list[i - 1];
    const down = key === 'ArrowDown';
    if (down || key === 'ArrowUp') {
      const row = list.filter((o) => (down ? o.offsetTop > el.offsetTop : o.offsetTop < el.offsetTop));
      const y = row.length && (down ? row[0] : row[row.length - 1]).offsetTop;
      to = row.filter((o) => o.offsetTop === y).sort((a, b) => Math.abs(a.offsetLeft - el.offsetLeft) - Math.abs(b.offsetLeft - el.offsetLeft))[0];
    }
    to?.focus();
    return true;
  }
  const renderIcons = () => { $('.fos-icons').innerHTML = files().map((f) => itemHtml(f, 'fos-icon')).join(''); };
  showFolder('desk');
  renderIcons();
  let quickAt = 0;
  function quick(i) {
    quickAt = (i + PROJECTS.length) % PROJECTS.length;
    const p = PROJECTS[quickAt];
    const w = wins.quick;
    const img = w.querySelector('img');
    img.hidden = !p.img;
    if (p.img) img.src = import.meta.env.BASE_URL + p.img;
    w.querySelector('h3').textContent = p.title;
    w.querySelector('p').textContent = p.text;
    w.querySelector('.fos-title').textContent = p.name;
    w.querySelector('.ql-go').onclick = () => { close(w); onGo?.(p.go); };
    w.querySelector('.ql-url').hidden = !p.url;
    if (p.url) w.querySelector('.ql-url').href = p.url;
    open('quick');
  }
  function trashNote(i) {
    const t = TRASH[i];
    const w = wins.note;
    w.querySelector('h3').textContent = t.name;
    w.querySelector('p').textContent = t.text;
    open('note');
  }

  // ---------- Suche (Lupe in der Menüleiste oder ⌘K / Ctrl+K) ----------
  const sp = $('.sp');
  const spIn = sp.querySelector('input');
  const spList = sp.querySelector('.sp-list');
  let spHits = [];
  let spAt = 0;
  const sysTile = `<i class="fos-tile" style="background:${PREFS_APP.bg}">${ICON.gear}</i>`;
  const appTile = (a) => `<i class="fos-tile" style="background:${a.bg}">${ICON[a.id]}</i>`;
  function spIndex() {
    const it = (t, d, icon, run, k = [], boost = 0) => ({ t, d, icon, run, k, boost });
    return [
      ...APPS.map((a) => it(a.name, 'Programm', appTile(a), () => open(a.win === 'files' ? 'desk' : a.win), { find: ['Hope', 'Katze', 'Tracker', 'verschwunden'], mail: ['Kontakt', 'schreiben', 'Chat', 'Mail'], term: ['Shell', 'zsh', 'Konsole'], cv: ['PDF'], code: ['Editor'], files: ['Dateien', 'Ordner'] }[a.id], 5)),
      it('Einstellungen', 'Programm', appTile(PREFS_APP), () => open('prefs'), ['Hintergrundbild', 'Wallpaper', 'Erscheinungsbild', 'Dark Mode'], 5),
      it('Lebenslauf.pdf', 'Dokument', ICON.pdf, () => open('cv'), ['CV', 'Ausbildung', 'Arbeit', 'Studium', 'FHGR', CV.name], 6),
      it('skills.js', 'Dokument', ICON.js, () => open('code'), ['Code', 'Können']),
      it('Projektplan.md', 'Dokument', ICON.md, () => open('plan'), ['Termine', 'Abgabe', 'IM5']),
      ...Object.entries(FOLDERS).map(([id, f]) => it(f.name, 'Ordner', id === 'trash' ? ICON.trash : ICON.folder, () => open(id), id === 'proj' ? ['Arbeiten', 'Portfolio', 'Videos'] : [])),
      ...PROJECTS.map((p, i) => it(p.title, p.icon === 'web' ? 'Website' : 'Film', ICON[p.icon], () => quick(i), [p.icon === 'web' ? 'Website' : 'Film', 'Projekt', p.text.split('.')[0]])),
      ...TOOLS.map((t) => it(t.name, `Software · ${t.kind}`, toolTile(t), () => showTool(t.id), [t.kind])),
      ...SKILLS.flatMap((g) => g.items.filter((s) => !TOOLS.some((t) => t.name === s)).map((s) => it(s, `Skill · ${g.label}`, ICON.js, () => open('code'), [g.label]))),
      it('Dunkler Modus', 'Erscheinungsbild', sysTile, () => setDark(true), ['Dark', 'Nacht', 'Theme']), it('Heller Modus', 'Erscheinungsbild', sysTile, () => setDark(false), ['Light', 'Tag', 'Theme']),
      it('Über diesen Mac', 'System', sysTile, () => open('about'), ['System', 'Info']),
      it('nkstudios.ch', 'Link', ICON.link, () => cmd('url:website'), ['Website']), it('GitHub', 'Link', ICON.link, () => cmd('url:github'), ['Code']), it('LinkedIn', 'Link', ICON.link, () => cmd('url:linkedin')),
    ];
  }
  function renderSpot() {
    const q = spIn.value.trim();
    const all = spIndex();
    const sum = calc(q);
    if (/^hope[-\s_]*\d+$/i.test(q)) spHits = [{ t: q, d: 'Tracker in «Wo ist?» suchen', icon: appTile(APPS.find((a) => a.id === 'find')), run: () => shellFind(q) }];
    else if (sum !== null) { const t = sum.toLocaleString('de-CH', { maximumFractionDigits: 8 }); spHits = [{ t: `= ${t}`, d: 'Rechner · Enter kopiert das Ergebnis', icon: ICON.sum, run: () => navigator.clipboard?.writeText(String(sum)).then(() => toast(`Kopiert: ${t}`), () => {}) }]; }
    else spHits = q ? search(q, all, compact ? 5 : 7) : ['Lebenslauf.pdf', 'Projekte', 'Nachrichten', 'Terminal'].map((t) => all.find((x) => x.t === t));
    spAt = 0;
    spList.innerHTML = (q ? '' : '<p>Vorschläge</p>') + (spHits.length ? spHits.map((h, i) => `<button type="button" role="option" id="sp-${i}" data-hit="${i}" tabindex="-1">${`<span class="sp-ic">${h.icon}</span>`}<b>${esc(h.t)}</b><small>${esc(h.d)}</small></button>`).join('') : `<p class="sp-none">Nichts gefunden für «${esc(q)}». Vielleicht weiss es Hope.</p>`);
    markSpot();
  }
  function markSpot() {
    spList.querySelectorAll('[data-hit]').forEach((b, i) => { b.classList.toggle('on', i === spAt); b.setAttribute('aria-selected', i === spAt); });
    if (spHits.length) spIn.setAttribute('aria-activedescendant', `sp-${spAt}`); else spIn.removeAttribute('aria-activedescendant');
  }
  function openSpot() {
    if (!sp.hidden) return closeSpot();
    closeMenu();
    toastEl.hidden = true;
    spIn.value = '';
    sp.hidden = false;
    renderSpot();
    if (!calm()) sp.animate([{ transform: 'translateX(-50%) scale(.96)', opacity: 0 }, { transform: 'translateX(-50%)', opacity: 1 }], { duration: 260, easing: SOFT });
    spIn.focus({ preventScroll: true });
  }
  function closeSpot() {
    if (sp.hidden) return;
    if (sp.contains(document.activeElement)) document.activeElement.blur();
    sp.hidden = true;
  }
  function runHit(i) {
    const h = spHits[i];
    if (!h) return;
    closeSpot();
    h.run();
  }
  spIn.addEventListener('input', renderSpot);
  spIn.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    const n = spHits.length;
    if (e.key === 'Enter') { e.preventDefault(); runHit(spAt); } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && n) { e.preventDefault(); spAt = (spAt + (e.key === 'ArrowDown' ? 1 : -1) + n) % n; markSpot(); } else if (e.key === 'Tab') { e.preventDefault(); closeSpot(); }
  });
  spList.addEventListener('pointermove', (e) => { const b = e.target.closest('[data-hit]'); if (b && Number(b.dataset.hit) !== spAt) { spAt = Number(b.dataset.hit); markSpot(); } });
  function showTool(id) {
    open('tools');
    wins.tools.querySelectorAll('.tl-row').forEach((r) => {
      const on = r.dataset.row === id;
      r.classList.toggle('on', on);
      if (on) r.parentElement.scrollTop = r.offsetTop - r.parentElement.clientHeight / 2 + r.offsetHeight / 2; // nur die Liste, nicht die Seite
    });
  }

  // Klicks: Ampel, Dock, Dateien, Menüs. «data-mac-msg» statt data-contact: main.js fängt data-contact
  // global ab und fliegt zum iPhone, am Mac soll das Nachrichten-Fenster aufgehen
  root.addEventListener('click', (e) => {
    if (skipClick) { skipClick = false; return; } // Menü schon durch Loslassen bedient
    const mb = e.target.closest('[data-menu]');
    if (mb) { openMenu(mb, e.detail === 0); menuKeep = 0; return; }
    const c = e.target.closest('[data-cmd]');
    if (c) return c.hasAttribute('aria-disabled') ? undefined : cmd(c.dataset.cmd);
    if (e.target.closest('[data-spot]')) return openSpot();
    if (!dd.hidden) { if (dd.contains(e.target)) return; closeMenu(); }
    const hit = e.target.closest('[data-hit]');
    if (hit) return runHit(Number(hit.dataset.hit));
    if (!sp.hidden && !sp.contains(e.target)) closeSpot();
    const on = (n) => e.target.closest(`[data-${n}]`)?.getAttribute(`data-${n}`);
    if (on('view')) return setView(on('view'));
    if (on('hist')) return step(Number(on('hist')));
    if (on('sel')) return pick(Number(on('sel')));
    if (on('step-q')) return quick(quickAt + Number(on('step-q')));
    if (on('look')) return setDark(on('look') === 'dark');
    if (on('wallpick') !== undefined) return setWall(on('wallpick'));
    if (e.target.closest('[data-mag]')) { look.mag = !look.mag; saveLook(); return renderPrefs(); }
    if (e.target.closest('[data-mac-msg]')) return contact();
    if (e.target.closest('[data-focus-chat]')) return wins.msgs.querySelector('textarea').focus({ preventScroll: true });
    if (e.target.closest('[data-replay]')) return replay(wins.code);
    if (e.target.closest('[data-wo-item]')) return findForm.hidden ? renderFind(true) : findInput.focus({ preventScroll: true });
    if (e.target.closest('[data-wo-ping]')) return ping();
    if (e.target.closest('[data-wo-back]')) return onBack?.();
    const fo = e.target.closest('[data-folder]');
    if (fo) return showFolder(fo.dataset.folder);
    const q = e.target.closest('[data-quick]');
    if (q) return quick(Number(q.dataset.quick));
    const tool = e.target.closest('[data-tool]');
    if (tool) return showTool(tool.dataset.tool);
    const tr = e.target.closest('[data-trash]');
    if (tr) return trashNote(Number(tr.dataset.trash));
    const act = e.target.closest('[data-act]');
    if (act) {
      const w = act.closest('.fos-win');
      if (act.dataset.act === 'zoom') zoom(w);
      else if (act.dataset.act === 'min') minimize(w);
      else close(w);
      return;
    }
    const app = e.target.closest('[data-app-id]');
    if (app) {
      if (app.dataset.appId === 'trash') return open('trash');
      const a = APPS.find((x) => x.id === app.dataset.appId);
      return open(a.win);
    }
    const f = e.target.closest('[data-open]');
    if (f) open(f.dataset.open);
  });

  // Tasten, bevor main.js sie sieht (Capture). Esc schliesst Suche, Menü, Ruhezustand und kurze Einblendungen, ohne die
  // Nahansicht zu verlassen, sonst geht es weiter an main.js (zurück zum Tisch). ⌘K / Ctrl+K öffnet die Suche.
  addEventListener('keydown', (e) => {
    if (!shown) return;
    const el = document.activeElement;
    const typing = el?.matches?.('input, textarea');
    let used = false;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && !(veil.hidden === false)) { openSpot(); used = true; }
    else if (e.metaKey || e.ctrlKey || e.altKey) return;
    else if (!veil.hidden && veil.classList.contains('sleep')) { veil.hidden = true; used = true; }
    else if (e.key === 'Escape') {
      if (!sp.hidden) closeSpot();
      else if (!dd.hidden) closeMenu(true);
      else {
        const f = frontWin();
        if (typing && wins.msgs.contains(el)) el.blur(); // Chat: zuerst das Textfeld verlassen
        else if (!f || !TRANSIENT.has(f.dataset.win)) return;
        else close(f);
      }
      used = true;
    } else if (!dd.hidden) used = menuKey(e.key);
    else if (typing || !e.key.startsWith('Arrow')) return;
    else if (el?.matches?.('[data-menu]') && e.key === 'ArrowDown') { openMenu(el, true); used = true; }
    else if (frontWin() === wins.quick && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { quick(quickAt + (e.key === 'ArrowRight' ? 1 : -1)); used = true; }
    else if (wins.files.contains(el)) used = finderKey(e.key, el);
    if (!used) return;
    e.stopPropagation();
    e.preventDefault();
  }, true);
  // Klick ausserhalb des Macs schliesst ein offenes Menü
  addEventListener('pointerdown', (e) => { if (!dd.hidden && !dd.contains(e.target) && !e.target.closest?.('[data-menu]')) closeMenu(); if (!sp.hidden && !root.contains(e.target)) closeSpot(); }, true);

  // Fenster nach vorne holen und an der Titelleiste ziehen (Mausposition über die Homographie
  // zurückrechnen, weil der Bildschirm schräg im Raum steht)
  const snapEl = $('.fos-snap');
  root.addEventListener('pointerdown', (e) => {
    const w = e.target.closest('.fos-win');
    if (!w || w.dataset.gone) return;
    front(w);
    if (!H || e.button > 0) return;
    const rz = e.target.closest('[data-rz]')?.dataset.rz;
    const bar = e.target.closest('.fos-bar');
    if (!rz && (!bar || e.target.closest('button'))) return;
    if (rz && w.classList.contains('zoomed')) return;
    e.preventDefault();
    const [sx, sy] = unproject(H, e.clientX, e.clientY);
    const from = { x: w.offsetLeft, y: w.offsetTop, w: w.offsetWidth, h: w.offsetHeight };
    const floor = SH - dock.offsetHeight - 10; // Titelleiste bleibt immer über dem Dock greifbar
    let moved = false;
    let side = '';
    const mv = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      const [x, y] = unproject(H, ev.clientX, ev.clientY);
      const [dx, dy] = [x - sx, y - sy];
      if (!moved && Math.hypot(dx, dy) < 4) return;
      if (rz) {
        const [minW, minH] = WINS[w.dataset.win][compact ? 'cMin' : 'min'] ?? (compact ? [320, 220] : [360, 240]);
        // nie über den Bildschirmrand hinaus; steht das Fenster schon darüber, bleibt es höchstens so breit
        const room = Math.max(from.w, rz.includes('w') ? from.x + from.w : W - from.x);
        const nw = /[ew]/.test(rz) ? Math.min(Math.max(from.w + (rz.includes('w') ? -dx : dx), minW), room) : from.w;
        const nh = rz.includes('s') ? Math.min(Math.max(from.h + dy, minH), SH - from.y) : from.h;
        delete w.dataset.snap;
        setRect(w, rz.includes('w') ? from.x + from.w - nw : from.x, from.y, nw, nh);
        moved = true;
        return;
      }
      if (!moved && (w.classList.contains('zoomed') || w.dataset.snap)) { // gross oder angeordnet: löst sich unter dem Zeiger in alter Grösse
        const f = freeSize(w);
        w.classList.remove('zoomed');
        delete w.dataset.snap;
        from.x = sx - f.w * Math.min(0.9, Math.max(0.1, (sx - from.x) / from.w));
        from.w = f.w;
        w.style.width = `${f.w}px`;
        w.style.height = `${f.h}px`;
      }
      moved = true;
      w.style.left = `${Math.min(Math.max(from.x + dx, 90 - from.w), W - 90)}px`;
      w.style.top = `${Math.min(Math.max(from.y + dy, compact ? 30 : 26), floor - 38)}px`;
      // Zeiger am Rand: Vorschau, wohin das Fenster beim Loslassen springt
      const next = compact ? '' : x < 14 ? 'l' : x > W - 14 ? 'r' : y < 20 ? 'z' : '';
      if (next === side) return;
      side = next;
      snapEl.hidden = !side;
      if (side) setRect(snapEl, ...(side === 'z' ? [6, 32, W - 12, SH - 32 - dock.offsetHeight - 12] : snapRect(side)));
    };
    const up = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      for (const t of ['pointermove', 'pointerup', 'pointercancel']) removeEventListener(t, t === 'pointermove' ? mv : up);
      root.classList.remove('dragging');
      snapEl.hidden = true;
      if (!side || ev.type === 'pointercancel') return;
      if (side === 'z') zoom(w); else arrange(w, side);
    };
    root.classList.add('dragging');
    addEventListener('pointermove', mv);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
  });
  // Doppelklick auf die Titelleiste: zoomen (wie am Mac)
  root.addEventListener('dblclick', (e) => {
    const bar = e.target.closest('.fos-bar');
    if (bar && !e.target.closest('button')) zoom(bar.closest('.fos-win'));
  });

  // Dock-Vergrösserung wie macOS: die Icons werden wirklich breiter, Nachbarn rücken zur Seite und das Dock
  // wächst mit. Gerechnet wird mit den Plätzen in Ruhe, und das Dock verschiebt sich so, dass die Stelle unter
  // dem Zeiger liegen bleibt. Sonst würden die Icons unter der Maus hin- und herspringen.
  const slots = [...dock.children];
  const DOCK_MAX = 0.5; // grösstes Icon = 150 %
  dock.addEventListener('pointermove', (e) => {
    if (!H || e.pointerType === 'touch' || !look.mag) return;
    if (!rest) {
      rest = { left: (W - dock.offsetWidth) / 2, slots: slots.map((a) => ({ x: a.offsetLeft, w: a.offsetWidth })) };
    }
    const first = rest.slots[0];
    const last = rest.slots[rest.slots.length - 1];
    const [px] = unproject(H, e.clientX, e.clientY);
    const x = Math.min(Math.max(px - rest.left, first.x), last.x + last.w);
    let grown = 0; // so viel ist alles links davon breiter geworden
    let moved = 0; // so weit wandert die Stelle unter dem Zeiger
    rest.slots.forEach((r, i) => {
      const icon = slots[i].classList.contains('fos-app-i');
      const d = x - (r.x + r.w / 2);
      const s = icon ? 1 + DOCK_MAX * Math.exp(-(d * d) / (2 * 58 * 58)) : 1;
      if (x >= r.x) moved = grown + Math.min(x - r.x, r.w) * (s - 1);
      grown += r.w * (s - 1);
      if (icon) slots[i].style.setProperty('--s', s.toFixed(3));
    });
    dock.style.setProperty('--dx', `${(grown / 2 - moved).toFixed(1)}px`);
  });
  dock.addEventListener('pointerleave', () => {
    slots.forEach((a) => a.style.removeProperty('--s'));
    dock.style.removeProperty('--dx');
  });

  // Terminal: Befehle stehen in mac-shell.js, hier nur Ein- und Ausgabe
  const out = root.querySelector('.tm-out');
  const input = root.querySelector('.tm-line input');
  const ps = root.querySelector('.tm-ps');
  const shellFind = (text) => { open('find'); if (text && !findForm.hidden) findInput.value = text; };
  const upTime = () => { const m = Math.floor(performance.now() / 60000); return m < 1 ? 'weniger als einer Minute' : m === 1 ? '1 Minute' : `${m} Minuten`; };
  const shell = createShell({
    tree: { name: '~', items: Object.entries(FOLDERS).map(([id, d]) => ({
      name: d.name, run: () => open(id),
      items: d.items().map((f) => (f.icon === 'folder' ? { name: f.name, run: () => open(f.open), text: 'Alias auf ~/Projekte. Probier «cd ~/Projekte».' } : {
        name: f.app ? `${f.name}.app` : f.name,
        run: () => (f.quick !== undefined ? quick(f.quick) : f.trash !== undefined ? trashNote(f.trash) : open(f.open)),
        text: f.open === 'code' && !f.app ? codeLines(true).join('\n') : f.trash !== undefined ? TRASH[f.trash].text : f.open === 'plan' ? planText() : f.text,
      })),
    })) },
    act: {
      open, link: (l) => cmd(`url:${l}`), dark: setDark, isDark: () => look.dark, walls, wall: setWall, uptime: upTime, closeTerm: () => close(wins.term),
    },
    info: () => [['OS', 'PortfolioOS 26.12'], ['Kernel', `three.js r${THREE.REVISION}`], ['Shell', 'zsh (fast)'], ['Auflösung', `${W} × ${SH}`], ['Thema', look.dark ? 'dunkel' : 'hell'], ['Läuft seit', upTime()], ['Katze', stage() > 0 && stage() < DONE ? '0 (vermisst)' : '1']],
    about: CV, skills: SKILLS, software: TOOLS,
    hope: {
      text: () => HOPE_HINT[stage()] ?? HOPE_HINT[0],
      ping: () => {
        const s = stage();
        if (s >= 1 && s < DONE) { setTimeout(shellFind, 700); return 'PING hope.local …\nhope.local antwortet über Bluetooth … Signal schwach.\nÖffne «Wo ist?» …'; }
        return `PING hope.local …\nhope.local: liegt ${s === DONE ? 'wieder ' : ''}auf der Matte, 0.3 m entfernt 🐾`;
      },
      number: (t) => { shellFind(t); return 'Das sieht nach einer Tracker-Nummer aus. Öffne «Wo ist?» …'; },
    },
  });
  const COLOR = { 0: '</span>', 1: '<span class="b">', 31: '<span class="r">', 32: '<span class="g">', 33: '<span class="y">', 34: '<span class="d">', 90: '<span class="m">' };
  const print = (t) => { out.insertAdjacentHTML('beforeend', `${esc(t).replace(/\x1b\[(\d+)m/g, (_, c) => COLOR[c] ?? '')}\n`); };
  const bottom = () => { out.parentElement.scrollTop = out.parentElement.scrollHeight; };
  // Begrüssung beim ersten Öffnen: das Terminal stellt sich selbst vor
  function greet() {
    if (out.dataset.met) return;
    out.dataset.met = '1';
    print(`\x1b[90mLast login: ${new Date().toLocaleDateString('de-CH')} on ttys001\x1b[0m`);
    enter('neofetch');
    print('Tipp \x1b[32mhelp\x1b[0m für alle Befehle.\n');
    bottom();
  }
  let hi = 0;
  function enter(line) {
    print(`\x1b[32m${shell.prompt}\x1b[0m ${line}`);
    const res = shell.run(line);
    if (res.clear) out.textContent = ''; else if (res.out) print(res.out);
    hi = shell.past.length;
    ps.textContent = shell.prompt;
    bottom();
  }
  input.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (e.key === 'Escape') { input.blur(); return; }
    if (e.ctrlKey && e.key === 'l') { e.preventDefault(); out.textContent = ''; return; }
    if (e.ctrlKey && e.key === 'c' && input.selectionStart === input.selectionEnd) { e.preventDefault(); print(`\x1b[32m${shell.prompt}\x1b[0m ${input.value}^C`); input.value = ''; bottom(); return; }
    // Pfeil hoch/runter: frühere Befehle
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      hi = Math.max(0, Math.min(shell.past.length, hi + (e.key === 'ArrowUp' ? -1 : 1)));
      input.value = shell.past[hi] ?? '';
      return;
    }
    if (e.key === 'Tab' && !e.shiftKey && input.value.trim()) {
      e.preventDefault();
      const r = shell.complete(input.value);
      input.value = r.text;
      if (r.list.length) { print(`\x1b[90m${r.list.join('   ')}\x1b[0m`); bottom(); }
      return;
    }
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const line = input.value;
    input.value = '';
    enter(line);
  });
  root.querySelector('.tm').addEventListener('click', () => { if (!String(getSelection())) input.focus({ preventScroll: true }); });

  // Uhr: Zürcher Zeit
  const clock = $('.fos-clock');
  const fmt = new Intl.DateTimeFormat('de-CH', { timeZone: 'Europe/Zurich', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const tick = () => { clock.textContent = compact ? new Date().toLocaleTimeString('de-CH', { timeZone: 'Europe/Zurich', hour: '2-digit', minute: '2-digit' }) : fmt.format(new Date()).replace(/,/g, ''); };
  tick();
  setInterval(tick, 10000);

  // Nachrichten-Fenster: derselbe Chat wie im Handy (eigene Unterhaltung)
  const msgChat = createChat(wins.msgs.querySelector('.ms-main'), { isOpen: () => !wins.msgs.hidden && root.classList.contains('on') });

  // «Wo ist?»: Formular, bis Hope geortet ist, danach die Karte. Die Quest prüft die Nummer selbst.
  const fw = wins.find;
  const findForm = fw.querySelector('.wo-form');
  const findInput = findForm.querySelector('input');
  const findErr = fw.querySelector('.wo-err');
  const findMap = fw.querySelector('.wo-map');
  const findStatus = fw.querySelector('.wo-status');
  fw.querySelector('[data-wo-back]').hidden = !onBack; // ohne Rückweg kein toter Knopf
  let earlyLook = false; // Nummer stimmt, Hope ist aber noch gar nicht weg (Stufe 0): Karte mit Hope zuhause
  const hopeHome = () => stage() === 0 || stage() >= DONE;
  function renderFind(again) {
    const s = stage();
    const map = s >= 4 || (s === 0 && earlyLook);
    findForm.hidden = map;
    findMap.hidden = !map;
    findStatus.textContent = '';
    fw.querySelector('.wo-sub').textContent = map ? (hopeHome() ? 'Zuhause' : 'Bücherregal · gerade eben') : s === 0 ? 'Nummer eingeben' : 'Nicht geortet';
    if (!map) {
      fw.querySelector('.wo-intro').textContent = s === 0
        ? 'Finde Geräte und Haustiere mit ihrer Tracker-Nummer.'
        : 'Hope ist nicht auf ihrer Matte. Die Nummer steht auf dem Anhänger an ihrem Halsband.';
      return;
    }
    const home = hopeHome();
    const [x, y] = home ? PIN.home : PIN.shelf;
    const pin = fw.querySelector('.wo-pin');
    pin.setAttribute('transform', `translate(${x} ${y})`);
    if (again) { pin.classList.remove('wo-pop'); void pin.getBoundingClientRect(); pin.classList.add('wo-pop'); }
    fw.querySelector('.wo-where').textContent = home ? (s === 0 ? 'Hope liegt zuhause auf ihrer Matte 🐾' : 'Zuhause') : 'Beim Bücherregal · gerade eben';
    fw.querySelector('.wo-seen').textContent = home ? 'Schreibtisch · Schneidematte' : 'Zuletzt gesehen: gerade eben';
  }
  findForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = findInput.value;
    if (!text.trim()) { findErr.textContent = 'Bitte gib die Tracker-Nummer ein.'; findInput.focus({ preventScroll: true }); return; }
    const r = quest ? quest.emit('locate', { text }) : 'wrong';
    if (r === 'wrong') { findErr.textContent = 'Kein Tracker mit dieser Nummer.'; findInput.select(); return; }
    findErr.textContent = '';
    findInput.value = '';
    if (r === 'early') earlyLook = true;
    renderFind(true);
    fw.querySelector('[data-wo-ping]').focus({ preventScroll: true });
  });
  findInput.addEventListener('input', () => { findErr.textContent = ''; });
  // Enter selbst abschicken (main.js hört global auf Tasten, die Formular-Automatik ist nicht überall verlässlich)
  findInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); findForm.requestSubmit(); } });
  function ping() {
    onPing?.();
    findStatus.textContent = hopeHome() ? 'Hope miaut auf ihrer Matte … 🐾' : 'Hope miaut beim Regal …';
  }

  // Quest: Pfote in der Menüleiste zeigt den Stand (Punkt, solange Hope verschwunden ist)
  const QUEST_LINE = [
    'Hope schläft auf ihrer Matte.',
    'Hope ist verschwunden! Mira hat dir geschrieben.',
    'Leuchtende Pfoten … wohin führen sie?',
    'Ein Anhänger mit Tracker-Nummer.',
    'Hope sitzt beim Regal. Beweisfoto an Mira?',
    'Hope ist gefunden 🧡',
  ];
  const paw = $('.fos-paw');
  function syncQuest(s) {
    paw.dataset.stage = s;
    paw.title = `Wo ist Hope? · ${QUEST_LINE[s] ?? ''}`;
    if (s !== 0) earlyLook = false; // Hope ist inzwischen woanders
    if (s < DONE && look.wall === 'hope') setWall('');
    if (!fw.hidden) renderFind(true);
    if (!dd.hidden && dd.dataset.for === 'quest') { closeMenu(); openMenu(paw); }
  }
  if (quest) {
    syncQuest(quest.stage); // ?quest=N springt schon vor createFakeOs
    quest.on((m) => {
      if (m.type !== 'stage') return;
      if (m.reason === 'reset') earlyLook = false;
      syncQuest(m.stage);
    });
  }

  layout();
  tick();
  root.classList.toggle('dark-mode', look.dark);
  setWall(look.wall);
  front(wins.cv);

  // ---------- Bildschirm in der Übersicht: Abbild dieses HTML auf der Textur (mac-paint.js) ----------
  function paint() {
    const map = screen.material?.emissiveMap;
    if (!map?.image?.getContext) return;
    paintMac(root, map.image, W, SH, { x: INSET_X, y: INSET_Y }, repaint);
    map.needsUpdate = true;
  }
  // nur wenn niemand hinschaut (in der Nahansicht liegt das echte HTML darüber), mehrere Wünsche gesammelt
  function repaint() {
    clearTimeout(paintT);
    if (!shown) paintT = setTimeout(paint, 60);
  }
  repaint();
  addEventListener('resize', () => { if (!shown && layout()) { tick(); repaint(); } });

  let glow = null; // Leuchtkraft des 3D-Bildschirms, solange das HTML-macOS darüber liegt
  let shownFor = 0;
  let fade = 0; // Restzeit des Ausblendens: so lange folgt die Fläche noch dem Bildschirm
  // jedes Bild aufrufen; active = MacBook ist im Fokus
  function update(dt, active) {
    shownFor = active ? shownFor + dt : 0;
    const show = active && shownFor > 1.15; // erst nach Kameraflug und Aufklappen des Deckels
    if (show !== shown) {
      shown = show;
      if (!show) { // Bewegungen beenden, dann den letzten Stand auf die Textur zeichnen
        closeMenu();
        closeSpot();
        toastEl.hidden = true;
        wins.code.querySelector('.ed-code').classList.remove('typing');
        root.classList.remove('theming');
        root.getAnimations({ subtree: true }).forEach((a) => { try { a.finish(); } catch { /* endlos: läuft weiter */ } });
        paint();
        repaint(); // nochmals, sobald beendete Bewegungen aufgeräumt haben (geschlossene Fenster)
      }
      root.classList.toggle('on', show);
      // Gezeichneter Bildschirm darunter wird schwarzes Glas, sonst blitzt er im Rand um die Fläche auf
      const m = screen.material;
      if (m && 'emissiveIntensity' in m) {
        if (show) { glow = m.emissiveIntensity; m.emissiveIntensity = 0; } else if (glow !== null) { m.emissiveIntensity = glow; glow = null; }
      }
      if (show && !wins.code.hidden) replay(wins.code);
      if (!show) { if (root.contains(document.activeElement)) document.activeElement.blur(); }
    }
    fade = show ? 0.4 : fade - dt;
    if (fade <= 0) return;
    if (show && layout()) tick();
    camera.updateMatrixWorld();
    H = homography(W, SH, screenCorners(screen, rect, camera, v));
    root.style.transform = cssMatrix(H);
  }
  // Für den Einstieg (src/intro.js): Schreibtisch ohne bestimmte Teile auf ein Canvas zeichnen, Plätze der Teile
  // lesen (Anteile der Arbeitsfläche), und der normale Stand auf den Bildschirm
  const forIntro = {
    screen, rect, pad: { x: INSET_X, y: INSET_Y }, paint,
    draw: (canvas, without) => paintMac(root, canvas, W, SH, forIntro.pad, () => {}, without),
    places(sel) {
      const keep = root.style.transform;
      root.style.transform = 'none';
      const list = [...root.querySelectorAll(sel)].map((el) => [el.getBoundingClientRect(), parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0])
        .filter(([r]) => r.width).map(([r, rad]) => ({ x: r.left / W, y: r.top / SH, w: r.width / W, h: r.height / SH, r: rad / W }));
      root.style.transform = keep;
      return list;
    },
    get radius() { return (parseFloat(getComputedStyle(root).borderTopLeftRadius) || 0) / W; },
  };
  return { update, open, forIntro };
}
