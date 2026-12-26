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
// Seitenleiste und Tab sind echte Knöpfe: skills.js tippt den Code neu, die anderen öffnen Fenster
const codeHtml = () => `
  <div class="ed">
    <aside class="ed-side"><b>PORTFOLIO</b><button type="button" class="on" data-replay>${ICON.js} skills.js</button><button type="button" data-open="cv">${ICON.pdf} Lebenslauf.pdf</button><button type="button" data-open="plan">${ICON.md} Projektplan.md</button></aside>
    <div class="ed-main"><button type="button" class="ed-tab" data-replay title="Neu abspielen">${ICON.js} skills.js</button>
      <pre class="ed-code">${codeLines().map((l, i) => `<div class="ln" style="--d:${i}"><em>${i + 1}</em><span>${l}</span></div>`).join('')}<span class="caret"></span></pre></div>
  </div>`;

// Finder: Ordner in der Seitenleiste. Projekte öffnen eine Übersicht (Quick Look) mit Bild und Text.
const PROJECTS = [
  ...SITES.filter((s) => s.url).map((s) => ({ name: `${s.title}.webloc`, icon: 'web', title: s.title, text: `${s.sub}. Läuft live auf dem Monitor.`, img: s.img, go: 'monitor' })),
  ...VIDEOS.map((v) => ({ name: `${v.title}.mp4`, icon: 'film', title: v.title, text: `${v.tag}. ${v.text}`, img: v.img, go: 'monitor' })),
];
// Papierkorb: kleine Geschichten statt leerer Ordner
const TRASH = [
  { name: 'logo_final_v17_FINAL_wirklich.ai', icon: 'doc', text: 'Version 17 war es dann doch nicht. Version 23 ist das Logo, das heute auf der Visitenkarte liegt.' },
  { name: 'portfolio-v1-greybox.blend', icon: 'doc', text: 'Der erste Schreibtisch: graue Kisten statt Möbel. So hat dieses Portfolio am 09.12.2026 angefangen.' },
  { name: 'katze-ohne-fell.png', icon: 'img', text: 'Hope vor dem Fell-Shader. Wir reden nicht darüber.' },
  { name: 'meine-erste-website.html', icon: 'doc', text: '<marquee>Willkommen auf meiner Homepage!</marquee> – mit Besucherzähler. Ein Klassiker.' },
];

const planHtml = () => `
  <div class="pv-scroll md"><article class="paper"><h1>Projektplan</h1><p>Desk Portfolio · Interaktive Medien V · Abgabe 08.01.2027</p>
    ${[['M0', 'Setup', '09.–10.12.', true], ['M1', 'Greybox mit Grundformen', '11.–15.12.', true], ['M2', 'Blender-Szene', '16.–21.12.', true], ['M3', 'Inhalte + Backend', '22.–28.12.', true], ['M4', 'Polish & UX', '29.12.–04.01.', false], ['M5', 'Doku & Abgabe', '05.–07.01.', false]]
      .map(([m, t, d, ok]) => `<div class="cv-row"><span class="cv-when">${m} · ${d}</span><div><strong>${ok ? '✓' : '○'} ${t}</strong></div></div>`).join('')}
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
const quickHtml = () => '<div class="ql"><img alt=""><div><h3></h3><p></p><div class="fos-btns"><button type="button" class="fos-btn primary ql-go">Auf dem Monitor ansehen</button></div></div></div>';
const trashNoteHtml = () => '<div class="ql tn"><div><h3></h3><p></p><div class="fos-btns"><button type="button" class="fos-btn primary" data-act="close">OK</button></div></div></div>';
const termHtml = () => '<div class="tm"><pre class="tm-out"></pre><label class="tm-line"><span>nils@macbook ~ %</span><input aria-label="Terminal-Eingabe" spellcheck="false" autocomplete="off" autocapitalize="off" autocorrect="off"></label></div>';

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
const help = () => 'Befehle: whoami · skills · ls · open <datei> · projekte · kontakt · hope · ping hope · clear · exit';
// Antwort als Text, null = Bildschirm leeren
function runCommand(cmd, api) {
  const raw = cmd.trim();
  const c = raw.toLowerCase().replace(/\s+/g, ' ');
  const stage = api.quest?.stage ?? 0;
  if (!c) return '';
  if (c === 'help') return help();
  if (c === 'whoami') return `${CV.name} – ${CV.role}, ${CV.place}`;
  if (c === 'skills') return SKILLS.map((g) => `${g.label.padEnd(12)} ${g.items.join(', ')}`).join('\n');
  if (c === 'ls') return api.files().map((f) => f.name).join('    ');
  if (c === 'clear') return null;
  if (c === 'exit') { api.closeTerm(); return ''; }
  if (c === 'projekte' || c === 'open projekte') { api.open('proj'); return 'öffne Projekte …'; }
  if (c === 'cv' || c === 'open lebenslauf.pdf') { api.open('cv'); return 'öffne Lebenslauf.pdf …'; }
  if (c === 'code' || c === 'open skills.js') { api.open('code'); return 'öffne skills.js …'; }
  if (c === 'kontakt' || c === 'mail') { api.contact(); return 'öffne Nachrichten …'; }
  if (/^open (wo ist\??|«wo ist\?»|find ?my)$/.test(c)) { api.find(); return 'öffne «Wo ist?» …'; }
  if (c.startsWith('open ')) return `open: ${raw.slice(5)}: Datei nicht gefunden. Probier «ls».`;
  if (c === 'hope') return HOPE_HINT[stage] ?? HOPE_HINT[0];
  if (c === 'ping hope' || c === 'find hope') {
    if (stage >= 1 && stage < DONE) { setTimeout(api.find, 700); return 'PING hope.local …\nhope.local antwortet über Bluetooth … Signal schwach.\nÖffne «Wo ist?» …'; }
    return `PING hope.local …\nhope.local: liegt ${stage === DONE ? 'wieder ' : ''}auf der Matte, 0.3 m entfernt 🐾`;
  }
  // sieht aus wie die Tracker-Nummer (hope-1234): ab damit in «Wo ist?»
  if (/^hope[-\s_]*\d+$/i.test(raw)) { api.find(raw); return 'Das sieht nach einer Tracker-Nummer aus. Öffne «Wo ist?» …'; }
  return `zsh: command not found: ${raw}\n${help()}`;
}

// ---------- Fenster ----------
// x/y/w/h in Prozent der Arbeitsfläche, damit es auch in der schmalen Variante passt.
// lights: 3 = Schliessen/Ablegen/Vollbild (Apps im Dock), 1 = nur Schliessen (Fenster ohne Dock-App)
const WINS = {
  msgs: { title: 'Nachrichten', app: 'Nachrichten', r: [18, 12, 52, 72], cls: 'w-msgs', html: msgsHtml, lights: 3 },
  about: { title: 'Über diesen Mac', app: 'Finder', r: [33, 14, 34, 70], cls: 'w-about', html: aboutHtml, lights: 1 },
  plan: { title: 'Projektplan.md', app: 'Vorschau', r: [10, 7, 44, 77], cls: 'w-cv', html: planHtml, lights: 1 },
  quick: { title: 'Übersicht', app: 'Finder', r: [26, 14, 48, 64], cls: 'w-quick', html: quickHtml, lights: 1 },
  note: { title: 'Papierkorb', app: 'Finder', r: [30, 24, 40, 40], cls: 'w-quick', html: trashNoteHtml, lights: 1 },
  cv: { title: 'Lebenslauf.pdf', app: 'Vorschau', r: [2.5, 5.5, 45, 80], open: true, cls: 'w-cv', html: cvHtml, lights: 3 },
  code: { title: 'skills.js — portfolio', app: 'Code', r: [41, 10, 50, 60], cls: 'w-code dark', html: codeHtml, lights: 3 },
  files: { title: 'Schreibtisch', app: 'Finder', r: [24, 18, 46, 50], cls: 'w-files', html: () => '<div class="fi"><aside class="fi-side"></aside><div class="fi-grid"></div></div>', lights: 3 },
  term: { title: 'nils — zsh — 80×24', app: 'Terminal', r: [30, 38, 46, 46], cls: 'w-term dark', html: termHtml, lights: 3 },
  tools: { title: 'Software', app: 'Finder', r: [50, 9, 36, 74], cls: 'w-tools', html: toolsHtml, lights: 1 },
  find: { title: 'Wo ist?', app: 'Wo ist?', r: [16, 6, 62, 76], cls: 'w-find', html: findHtml, lights: 3 },
};
// Diese Fenster schliesst auch Esc (kurze Einblendungen, «Wo ist?»); sonst bringt Esc zurück zum Tisch
const TRANSIENT = new Set(['about', 'quick', 'note', 'tools', 'find']);
const lightsHtml = (n) => `<span class="fos-lights"><button type="button" class="l1" data-act="close" aria-label="Schliessen">×</button>${n === 3 ? '<button type="button" class="l2" data-act="min" aria-label="Im Dock ablegen">–</button><button type="button" class="l3" data-act="zoom" aria-label="Vollbild">+</button>' : ''}</span>`;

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
  root.setAttribute('aria-label', 'macOS auf dem MacBook');
  root.innerHTML = `
    <div class="fos-menu"><button type="button" class="fos-mark" data-menu="nk" aria-label="NK-Menü">NK</button><button type="button" class="fos-app" data-menu="app">Vorschau</button>
      ${['Ablage', 'Darstellung', 'Gehe zu', 'Fenster', 'Hilfe'].map((m) => `<button type="button" class="fos-m" data-menu="${m}">${m}</button>`).join('')}
      <span class="fos-right"><button type="button" class="fos-st fos-paw" data-menu="quest" aria-label="Wo ist Hope?"${quest ? '' : ' hidden'}>${ICON.paw}<i class="fos-badge"></i></button>
      <button type="button" class="fos-st fos-clock" data-menu="clock"></button></span></div>
    <div class="fos-dd" role="menu" hidden></div>
    <div class="fos-veil" hidden><div class="fos-boot"><b>NK</b><i><em></em></i></div><p>Klicken zum Aufwecken</p></div>
    <div class="fos-toast" role="status" hidden></div>
    <div class="fos-icons"></div>
    ${widgetHtml()}
    ${Object.entries(WINS).map(([id, w]) => `
      <section class="fos-win ${w.cls}" data-win="${id}" data-app="${w.app}" style="left:${w.r[0]}%;top:${w.r[1]}%;width:${w.r[2]}%;height:${w.r[3]}%"${w.open ? '' : ' hidden'}>
        <div class="fos-bar">${lightsHtml(w.lights)}<span class="fos-title">${esc(w.title)}</span></div>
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
  const stage = () => quest?.stage ?? 0;
  const files = () => FILES;
  const visible = () => [...root.querySelectorAll('.fos-win:not([hidden])')];

  function front(w) {
    root.querySelectorAll('.fos-win.front').forEach((o) => o.classList.remove('front'));
    w.classList.add('front');
    w.style.zIndex = ++zTop;
    $('.fos-app').textContent = w.dataset.app;
    updateDots();
  }
  function openWin(id) {
    const w = wins[id];
    if (!w) return;
    const fresh = w.hidden;
    w.hidden = false;
    w.classList.remove('minimizing'); // beim Verkleinern wieder geöffnet
    front(w);
    if (fresh) { w.classList.remove('pop'); void w.offsetWidth; w.classList.add('pop'); }
    if (id === 'code' && fresh) replay(w);
    if (id === 'term') setTimeout(() => input.focus({ preventScroll: true }), 30);
    if (id === 'msgs') msgChat.open();
    if (id === 'find') { if (fresh) renderFind(); setTimeout(() => { if (!findForm.hidden) findInput.focus({ preventScroll: true }); }, 30); }
    quest?.emit('mac', { id });
  }
  // Zentrale Weiche: Ordner öffnen den Finder, alles andere ein Fenster
  function open(id) {
    if (FOLDERS[id]) { openWin('files'); showFolder(id); return; }
    openWin(id);
  }
  function close(w) {
    w.hidden = true;
    w.classList.remove('front', 'zoomed', 'pop', 'minimizing');
    const next = visible().sort((a, b) => (b.style.zIndex || 0) - (a.style.zIndex || 0))[0];
    if (next) front(next);
    else { $('.fos-app').textContent = 'Finder'; updateDots(); }
  }
  // Gelbe Ampel: Fenster schrumpft Richtung Dock, das Dock-Icon holt es zurück
  function minimize(w) {
    w.classList.add('minimizing');
    setTimeout(() => { if (w.classList.contains('minimizing')) close(w); }, 240); // inzwischen wieder geöffnet: offen lassen
  }
  function updateDots() {
    for (const a of APPS) {
      root.querySelector(`[data-app-id="${a.id}"]`).classList.toggle('running', visible().some((w) => w.dataset.app === a.name));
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
  const toast = (t) => { toastEl.textContent = t; toastEl.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { toastEl.hidden = true; }, 2600); };
  toastEl.addEventListener('click', () => { toastEl.hidden = true; });
  const frontWin = () => root.querySelector('.fos-win.front:not([hidden])');
  const daysLeft = () => Math.max(0, Math.ceil((DEADLINE - new Date()) / 864e5));
  // Einträge: [Text, Befehl] · '-' Trennlinie · { h: Text } Überschrift · { t: Text } Zeile (beides nur Text, keine Aktion)
  const MENUS = {
    nk: () => [['Über diesen Mac', 'about'], '-', ['Ruhezustand', 'sleep'], ['Neustart …', 'restart']],
    app: () => {
      const a = $('.fos-app').textContent;
      return a === 'Finder' ? [['Neues Finder-Fenster', 'finder'], ['Alle Fenster schliessen', 'closeall']] : [[`${a} beenden`, 'quit']];
    },
    Ablage: () => [['Neues Finder-Fenster', 'finder'], ['Lebenslauf öffnen', 'cv'], ['Projektplan öffnen', 'plan'], '-', ['Link zu nkstudios.ch kopieren', 'copy'], ...(frontWin() ? ['-', ['Fenster schliessen', 'close']] : [])],
    Darstellung: () => [[root.classList.contains('dark-mode') ? 'Heller Modus' : 'Dunkler Modus', 'dark'], ...(frontWin() ? [[frontWin().classList.contains('zoomed') ? 'Vollbild beenden' : 'Vollbild', 'zoom']] : []), ['Hintergrundbild wechseln', 'wall']],
    'Gehe zu': () => [...Object.entries(FOLDERS).map(([id, f]) => [f.name, `go:${id}`]), '-', ['nkstudios.ch ↗', 'url:website'], ['GitHub ↗', 'url:github'], ['LinkedIn ↗', 'url:linkedin']],
    Fenster: () => {
      const list = Object.entries(WINS).filter(([id]) => !wins[id].hidden).map(([id, w]) => [wins[id].querySelector('.fos-title').textContent || w.title, `win:${id}`]);
      return list.length ? [...list, '-', ['Alle schliessen', 'closeall']] : [{ h: 'Keine Fenster offen' }, ['Neues Finder-Fenster', 'finder']];
    },
    Hilfe: () => [['Was kann ich hier tun?', 'tips'], ['Terminal-Befehle', 'help'], '-', ['Nils schreiben', 'contact']],
    clock: () => [{ h: new Intl.DateTimeFormat('de-CH', { timeZone: 'Europe/Zurich', dateStyle: 'full' }).format(new Date()) }, [`Abgabe IM5 · 08.01.2027 (noch ${daysLeft()} Tage)`, 'plan']],
    quest: () => {
      const s = stage();
      return [{ h: 'Wo ist Hope?' }, { t: QUEST_LINE[s] ?? QUEST_LINE[0] }, '-', ['«Wo ist?» öffnen', 'find'], ...(s > 0 ? [['Quest zurücksetzen', 'q:reset']] : [])];
    },
  };
  const WALLS = ['', 'autumn', 'spring', 'warm']; // '' = Zürich bei Nacht
  let hoverAt = 0;
  function openMenu(btn) {
    const id = btn.dataset.menu;
    // zweiter Klick schliesst; aber nicht direkt nach dem Wechsel per Hover (Klick folgt der Bewegung)
    if (dd.dataset.for === id && !dd.hidden) return performance.now() - hoverAt > 400 && closeMenu();
    dd.innerHTML = MENUS[id]().map((m) => (m === '-' ? '<hr>' : m.h ? `<p class="fos-dd-h">${esc(m.h)}</p>` : m.t ? `<p class="fos-dd-t">${esc(m.t)}</p>` : `<button type="button" role="menuitem" data-cmd="${m[1]}">${esc(m[0])}</button>`)).join('');
    dd.dataset.for = id;
    dd.hidden = false;
    toastEl.hidden = true; // Meldung würde das Menü oben rechts verdecken
    dd.style.left = `${Math.max(6, Math.min(btn.offsetLeft + (btn.closest('.fos-right')?.offsetLeft ?? 0), W - dd.offsetWidth - 6))}px`;
    root.querySelectorAll('[data-menu].open').forEach((b) => b.classList.remove('open'));
    btn.classList.add('open');
  }
  function closeMenu() {
    dd.hidden = true;
    dd.dataset.for = '';
    root.querySelectorAll('[data-menu].open').forEach((b) => b.classList.remove('open'));
  }
  // Menü offen: über die Leiste fahren wechselt das Menü (wie am Mac)
  root.addEventListener('pointerover', (e) => {
    const mb = e.target.closest('[data-menu]');
    if (mb && !dd.hidden && dd.dataset.for !== mb.dataset.menu) { openMenu(mb); hoverAt = performance.now(); }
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
    if (c.startsWith('win:')) return open(c.slice(4));
    if (c.startsWith('go:')) return open(c.slice(3));
    if (c.startsWith('url:')) return window.open(LINKS[c.slice(4)], '_blank', 'noopener');
    if (c.startsWith('q:')) {
      if (c === 'q:reset') { quest?.reset(); toast('Quest zurückgesetzt. Hope liegt wieder auf ihrer Matte.'); }
      return;
    }
    const f = frontWin();
    ({
      about: () => open('about'), sleep: () => boot(true), restart: () => boot(false),
      finder: () => open('desk'), cv: () => open('cv'), plan: () => open('plan'), term: () => open('term'), find: () => open('find'),
      contact, close: () => f && close(f), closeall: () => visible().forEach(close),
      quit: () => f && visible().filter((w) => w.dataset.app === f.dataset.app).forEach(close),
      copy: () => { navigator.clipboard?.writeText(LINKS.website).then(() => toast('Link kopiert: nkstudios.ch'), () => toast('Kopieren nicht erlaubt – nkstudios.ch')); },
      dark: () => root.classList.toggle('dark-mode'), zoom: () => f?.classList.toggle('zoomed'),
      wall: () => { const all = stage() >= DONE ? [...WALLS, 'hope'] : WALLS; root.dataset.wall = all[(all.indexOf(root.dataset.wall ?? '') + 1) % all.length]; },
      tips: () => toast('Fenster an der Titelleiste ziehen, Dock antippen, Dateien öffnen, Papierkorb durchsuchen, im Terminal «help» tippen. «Wo ist?» findet Hope über ihr Halsband.'),
      help: () => { open('term'); input.value = 'help'; input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })); },
    })[c]?.();
  }

  // ---------- Finder ----------
  const FOLDERS = {
    desk: { name: 'Schreibtisch', items: () => files() },
    docs: { name: 'Dokumente', items: () => [
      { name: 'Lebenslauf.pdf', icon: 'pdf', open: 'cv' },
      { name: 'skills.js', icon: 'js', open: 'code' },
      { name: 'Projektplan.md', icon: 'md', open: 'plan' },
    ] },
    proj: { name: 'Projekte', items: () => PROJECTS.map((p, i) => ({ name: p.name, icon: p.icon, quick: i })) },
    apps: { name: 'Programme', items: () => APPS.map((a) => ({ name: a.name, app: a, open: a.win === 'files' ? 'desk' : a.win })) },
    trash: { name: 'Papierkorb', items: () => TRASH.map((t, i) => ({ name: t.name, icon: t.icon, trash: i })) },
  };
  let folder = 'desk';
  // Programme erscheinen als kleine App-Kachel (gleiche Farbe wie im Dock), alles andere als Datei-Icon
  const itemHtml = (f, cls) => `<button type="button" class="${cls}"${f.open ? ` data-open="${f.open}"` : ''}${f.quick !== undefined ? ` data-quick="${f.quick}"` : ''}${f.trash !== undefined ? ` data-trash="${f.trash}"` : ''}>${f.app ? `<i class="fos-tile" style="background:${f.app.bg}">${ICON[f.app.id]}</i>` : ICON[f.icon] ?? ICON.doc}<span>${esc(f.name)}</span></button>`;
  function showFolder(id) {
    folder = id;
    const w = wins.files;
    w.querySelector('.fi-side').innerHTML = `<b>Favoriten</b>${Object.entries(FOLDERS).map(([k, f]) => `<button type="button" class="fi-nav${k === id ? ' on' : ''}" data-folder="${k}">${ICON[k === 'trash' ? 'trash' : 'folder']} ${f.name}</button>`).join('')}`;
    w.querySelector('.fi-grid').innerHTML = FOLDERS[id].items().map((f) => itemHtml(f, 'fi-item')).join('');
    w.querySelector('.fos-title').textContent = FOLDERS[id].name;
  }
  const renderIcons = () => { $('.fos-icons').innerHTML = files().map((f) => itemHtml(f, 'fos-icon')).join(''); };
  showFolder('desk');
  renderIcons();
  function quick(i) {
    const p = PROJECTS[i];
    const w = wins.quick;
    const img = w.querySelector('img');
    img.hidden = !p.img;
    if (p.img) img.src = import.meta.env.BASE_URL + p.img;
    w.querySelector('h3').textContent = p.title;
    w.querySelector('p').textContent = p.text;
    w.querySelector('.fos-title').textContent = p.name;
    w.querySelector('.ql-go').onclick = () => { close(w); onGo?.(p.go); };
    open('quick');
  }
  function trashNote(i) {
    const t = TRASH[i];
    const w = wins.note;
    w.querySelector('h3').textContent = t.name;
    w.querySelector('p').textContent = t.text;
    open('note');
  }

  // Klicks: Ampel, Dock, Dateien, Menüs. «data-mac-msg» statt data-contact: main.js fängt data-contact
  // global ab und fliegt zum iPhone, am Mac soll das Nachrichten-Fenster aufgehen
  root.addEventListener('click', (e) => {
    const mb = e.target.closest('[data-menu]');
    if (mb) return openMenu(mb);
    const c = e.target.closest('[data-cmd]');
    if (c) return cmd(c.dataset.cmd);
    if (!dd.hidden) closeMenu();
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
    if (tool) {
      open('tools');
      wins.tools.querySelectorAll('.tl-row').forEach((r) => {
        const on = r.dataset.row === tool.dataset.tool;
        r.classList.toggle('on', on);
        if (on) r.parentElement.scrollTop = r.offsetTop - r.parentElement.clientHeight / 2 + r.offsetHeight / 2; // nur die Liste, nicht die Seite
      });
      return;
    }
    const tr = e.target.closest('[data-trash]');
    if (tr) return trashNote(Number(tr.dataset.trash));
    const act = e.target.closest('[data-act]');
    if (act) {
      const w = act.closest('.fos-win');
      if (act.dataset.act === 'zoom') w.classList.toggle('zoomed');
      else if (act.dataset.act === 'min') minimize(w);
      else close(w);
      return;
    }
    const app = e.target.closest('[data-app-id]');
    if (app) {
      if (app.dataset.appId === 'trash') return open('trash');
      const a = APPS.find((x) => x.id === app.dataset.appId);
      if (a.win === 'files') { if (wins.files.hidden) showFolder(folder); }
      return open(a.win);
    }
    const f = e.target.closest('[data-open]');
    if (f) open(f.dataset.open);
  });

  // Esc schliesst Menü, Ruhezustand und kurze Einblendungen, ohne die Nahansicht zu verlassen.
  // Sonst geht Esc weiter an main.js (zurück zum Tisch). Capture, damit wir vor main.js dran sind.
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !root.classList.contains('on')) return;
    if (!dd.hidden) closeMenu();
    else if (!veil.hidden && veil.classList.contains('sleep')) veil.hidden = true;
    else {
      const f = frontWin();
      if (!f || !TRANSIENT.has(f.dataset.win)) return;
      close(f);
    }
    e.stopPropagation();
    e.preventDefault();
  }, true);
  // Klick ausserhalb des Macs schliesst ein offenes Menü
  addEventListener('pointerdown', (e) => { if (!dd.hidden && !dd.contains(e.target) && !e.target.closest?.('[data-menu]')) closeMenu(); }, true);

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
  // Doppelklick auf die Titelleiste: Vollbild an/aus (wie am Mac)
  root.addEventListener('dblclick', (e) => {
    const bar = e.target.closest('.fos-bar');
    if (bar && !e.target.closest('[data-act]')) bar.closest('.fos-win').classList.toggle('zoomed');
  });

  // Dock-Vergrösserung wie macOS: die Icons werden wirklich breiter, Nachbarn rücken zur Seite und das Dock
  // wächst mit. Gerechnet wird mit den Plätzen in Ruhe, und das Dock verschiebt sich so, dass die Stelle unter
  // dem Zeiger liegen bleibt. Sonst würden die Icons unter der Maus hin- und herspringen.
  const dock = $('.fos-dock');
  const slots = [...dock.children];
  const DOCK_MAX = 0.5; // grösstes Icon = 150 %
  let rest = null; // [{ x, w }] in Ruhe, gemessen beim ersten Darüberfahren
  dock.addEventListener('pointermove', (e) => {
    if (!H || e.pointerType === 'touch') return;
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

  // Terminal
  const out = root.querySelector('.tm-out');
  const input = root.querySelector('.tm-line input');
  const api = { open, contact, quest, files, find: (text) => { open('find'); if (text && !findForm.hidden) findInput.value = text; }, closeTerm: () => close(wins.term) };
  out.textContent = `Last login: ${new Date().toLocaleDateString('de-CH')} auf ttys001\nnils@macbook ~ % whoami\n${CV.name} – ${CV.role}\n${help()}\n`;
  const history = [];
  let hi = 0;
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { input.blur(); return; }
    // Pfeil hoch/runter: frühere Befehle
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      hi = Math.max(0, Math.min(history.length, hi + (e.key === 'ArrowUp' ? -1 : 1)));
      input.value = history[hi] ?? '';
      return;
    }
    if (e.key !== 'Enter') return;
    const line = input.value;
    if (line.trim()) { history.push(line); hi = history.length; }
    input.value = '';
    const res = runCommand(line, api);
    if (res === null) out.textContent = '';
    else out.textContent += `nils@macbook ~ % ${line}\n${res ? `${res}\n` : ''}`;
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
    findStatus.textContent = hopeHome() ? 'Hope miaut auf ihrer Matte … 🐾' : 'Hope miaut im Regal …';
  }

  // Quest: Pfote in der Menüleiste zeigt den Stand (Punkt, solange Hope verschwunden ist)
  const QUEST_LINE = [
    'Hope schläft auf ihrer Matte.',
    'Hope ist verschwunden! Mira hat dir geschrieben.',
    'Leuchtende Pfoten … wohin führen sie?',
    'Ein Anhänger mit Tracker-Nummer.',
    'Hope sitzt im Regal. Beweisfoto an Mira?',
    'Hope ist gefunden 🧡',
  ];
  const paw = $('.fos-paw');
  function syncQuest(s) {
    paw.dataset.stage = s;
    paw.title = `Wo ist Hope? · ${QUEST_LINE[s] ?? ''}`;
    if (s !== 0) earlyLook = false; // Hope ist inzwischen woanders
    if (s < DONE && root.dataset.wall === 'hope') root.dataset.wall = '';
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

  front(wins.cv);
  updateDots();

  let glow = null; // Leuchtkraft des 3D-Bildschirms, solange das HTML-macOS darüber liegt
  let shownFor = 0;
  let shown = false;
  // jedes Bild aufrufen; active = MacBook ist im Fokus
  function update(dt, active) {
    shownFor = active ? shownFor + dt : 0;
    const show = active && shownFor > 1.15; // erst nach Kameraflug und Aufklappen des Deckels
    if (show !== shown) {
      shown = show;
      root.classList.toggle('on', show);
      // Gezeichneter Bildschirm darunter wird schwarzes Glas, sonst blitzt er im Rand um die Fläche auf
      const m = screen.material;
      if (m && 'emissiveIntensity' in m) {
        if (show) { glow = m.emissiveIntensity; m.emissiveIntensity = 0; } else if (glow !== null) { m.emissiveIntensity = glow; glow = null; }
      }
      if (show && !wins.code.hidden) replay(wins.code);
      if (!show) { closeMenu(); if (root.contains(document.activeElement)) document.activeElement.blur(); }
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
      rest = null; // Dock neu messen
    }
    camera.updateMatrixWorld();
    H = homography(w, h, screenCorners(screen, rect, camera, v));
    root.style.transform = cssMatrix(H);
  }
  return { update, open };
}
