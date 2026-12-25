// Kleines iOS auf dem iPhone (Nahansicht): echtes HTML, wie das macOS auf dem MacBook perspektivisch
// auf den Bildschirm gelegt (Homographie). Sperrbildschirm mit «nach oben wischen», zwei Seiten
// Home-Bildschirm mit Widgets, Dock und Apps. Keine App führt aus dem Handy hinaus: Instagram,
// LinkedIn und GitHub sind Nachbauten im Handy, Kontakt läuft als Nachrichten-Chat (src/chat.js).
// Icons sind eigene Zeichnungen, keine Apple-Grafiken.
import * as THREE from 'three';
import { homography, cssMatrix, unproject, screenCorners } from './homography.js';
import { PROFILE, REELS, SKETCH_BOOKS, SECTIONS, CV, SKILLS } from './content.js';
import { createChat } from './chat.js';
import { getCatCount } from './api.js';
import { QUEST_TEXT } from './quest.js';

const W = 390; // logische iPhone-Punkte
const H = 844;
const BASE = import.meta.env.BASE_URL;
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

// ---------- Icons (eigene Glyphen, weiss auf Verlauf) ----------
const G = {
  messages: '<path d="M12 4C7 4 3 7.2 3 11.2c0 2.3 1.3 4.3 3.4 5.6L5.6 20l3.9-2.1c.8.2 1.6.3 2.5.3 5 0 9-3.2 9-7.2S17 4 12 4z" fill="#fff"/>',
  reels: '<rect x="4" y="3" width="16" height="18" rx="4.5" fill="none" stroke="#fff" stroke-width="2"/><path d="m10 9 5 3-5 3z" fill="#fff"/><path d="M4 7.5h16" stroke="#fff" stroke-width="1.6"/>',
  insta: '<rect x="4" y="4" width="16" height="16" rx="5" fill="none" stroke="#fff" stroke-width="2"/><circle cx="12" cy="12" r="3.7" fill="none" stroke="#fff" stroke-width="2"/><circle cx="16.9" cy="7.2" r="1.2" fill="#fff"/>',
  linkedin: '<rect x="5" y="9.5" width="3" height="9" fill="#fff"/><circle cx="6.5" cy="6.3" r="1.8" fill="#fff"/><path d="M10.5 9.5h2.9v1.4c.6-1 1.8-1.7 3.3-1.7 2.4 0 3.3 1.5 3.3 4.1v5.2h-3v-4.6c0-1.3-.4-2.1-1.5-2.1s-1.9.8-1.9 2.2v4.5h-3.1z" fill="#fff"/>',
  github: '<path d="M12 3.5a8.5 8.5 0 0 0-2.7 16.6c.4.1.6-.2.6-.4v-1.5c-2.4.5-2.9-1-2.9-1-.4-1-1-1.3-1-1.3-.8-.5.1-.5.1-.5.9.1 1.3.9 1.3.9.8 1.3 2 1 2.5.7.1-.6.3-1 .6-1.2-1.9-.2-3.9-1-3.9-4.2 0-.9.3-1.7.9-2.3-.1-.2-.4-1.1.1-2.3 0 0 .7-.2 2.3.9a8 8 0 0 1 4.2 0c1.6-1.1 2.3-.9 2.3-.9.5 1.2.2 2.1.1 2.3.5.6.9 1.4.9 2.3 0 3.3-2 4-3.9 4.2.3.3.6.8.6 1.6v2.4c0 .2.2.5.6.4A8.5 8.5 0 0 0 12 3.5z" fill="#fff"/>',
  photos: '<g transform="translate(12 12)">' + [0, 45, 90, 135, 180, 225, 270, 315].map((a, i) => `<ellipse rx="2.6" ry="5.2" cy="-4.4" transform="rotate(${a})" fill="${['#f5b13d', '#f07f3c', '#e8505b', '#c94ea8', '#7d5bd9', '#3f8ee8', '#3fbfa6', '#8fcf4a'][i]}" opacity=".9"/>`).join('') + '</g>',
  weather: '<circle cx="9" cy="9" r="3.6" fill="#ffd54a"/><path d="M8 18.5h8.6a3.4 3.4 0 0 0 .2-6.8 4.6 4.6 0 0 0-8.7 1.2A2.8 2.8 0 0 0 8 18.5z" fill="#fff"/>',
  notes: '<rect x="5" y="3.5" width="14" height="17" rx="2.5" fill="#fff"/><path d="M5 8h14" stroke="#ffc93c" stroke-width="2.6"/><path d="M8 12h8M8 15h8M8 18h5" stroke="#c9c2b0" stroke-width="1.3"/>',
  contacts: '<circle cx="12" cy="9.5" r="3.6" fill="#fff"/><path d="M5.5 19.5c.8-3.3 3.4-5 6.5-5s5.7 1.7 6.5 5z" fill="#fff"/>',
  cat: '<path d="M6 8.5 5.4 4l3.7 2.6a7.6 7.6 0 0 1 5.8 0L18.6 4 18 8.5a6.8 6.8 0 0 1 1.3 4c0 4-3.3 6.8-7.3 6.8s-7.3-2.8-7.3-6.8c0-1.5.5-2.9 1.3-4z" fill="#fff"/><circle cx="9.4" cy="12.2" r="1" fill="#e07a3a"/><circle cx="14.6" cy="12.2" r="1" fill="#e07a3a"/><path d="m11 14.3 1 .8 1-.8" stroke="#e07a3a" stroke-width="1" fill="none"/>',
  camera: '<rect x="3.5" y="7" width="17" height="12" rx="3" fill="#2b2b30"/><path d="M9 7l1.3-2h3.4L15 7z" fill="#2b2b30"/><circle cx="12" cy="13" r="3.6" fill="#55555c" stroke="#d7d7dc" stroke-width="1.4"/>',
  safari: '<circle cx="12" cy="12" r="8.6" fill="none" stroke="#fff" stroke-width="1.4"/><path d="m15.8 8.2-2.4 5.2-5.2 2.4 2.4-5.2z" fill="#ff3b30"/><path d="m8.2 15.8 2.4-5.2 2.8 2.8z" fill="#fff"/>',
  settings: '<g transform="translate(12 12)" fill="#fff">' + Array.from({ length: 8 }, (_, i) => `<rect x="-1.6" y="-9" width="3.2" height="4" rx="1" transform="rotate(${i * 45})"/>`).join('') + '<circle r="6" /><circle r="2.6" fill="#8e8e93"/></g>',
};
const glyph = (id) => `<svg viewBox="0 0 24 24" aria-hidden="true">${G[id]}</svg>`;
const CAM_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 8.5A1.5 1.5 0 0 1 5 7h2.6l1.5-2h5.8l1.5 2H19a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5z" fill="currentColor"/><circle cx="12" cy="13" r="3.4" fill="none" stroke="#fff" stroke-width="1.8"/></svg>';

// Apps: bg = Verlauf des Icons
const APPS = {
  messages: { name: 'Nachrichten', bg: 'linear-gradient(180deg,#6ff07c,#1fba38)' },
  reels: { name: 'NK Reels', bg: 'linear-gradient(160deg,#ff7a45,#ff2d55 55%,#7b2ff7)' },
  insta: { name: 'Instagram', bg: 'radial-gradient(circle at 30% 110%,#fdf497 0,#fd5949 40%,#d6249f 62%,#285aeb 95%)' },
  linkedin: { name: 'LinkedIn', bg: 'linear-gradient(180deg,#2f8de4,#0a66c2)' },
  github: { name: 'GitHub', bg: 'linear-gradient(180deg,#3a3a40,#111114)' },
  photos: { name: 'Fotos', bg: '#fff' },
  weather: { name: 'Wetter', bg: 'linear-gradient(180deg,#56b6ff,#1f6fe0)' },
  notes: { name: 'Notizen', bg: 'linear-gradient(180deg,#fff,#f2f0ea)' },
  contacts: { name: 'Kontakte', bg: 'linear-gradient(180deg,#b9bcc4,#8a8e98)' },
  cat: { name: 'Hope', bg: 'linear-gradient(180deg,#ffbe7d,#f0803c)' },
  camera: { name: 'Kamera', bg: 'linear-gradient(180deg,#e8e8ed,#b4b4bc)' },
  safari: { name: 'Safari', bg: 'linear-gradient(180deg,#5ac8fa,#1a7cf5)' },
  settings: { name: 'Einstellungen', bg: 'linear-gradient(180deg,#a2a2a8,#6c6c72)' },
};
const PAGE1 = ['insta', 'linkedin', 'github', 'photos', 'weather', 'notes', 'contacts', 'cat'];
const PAGE2 = ['settings'];
const DOCK = ['messages', 'reels', 'safari', 'camera'];

// Quest-Doppelseite (Anhänger mit Tracker-Nummer) nicht in Fotos zeigen, sonst ist das Rätsel verraten
const SKETCHES = SKETCH_BOOKS.flatMap((b) => b.spreads.filter((s) => !s.clue).flatMap((s) => [s.left, s.right, s.wide].filter(Boolean).map((v) => v.src ?? v)));
const CAT = SECTIONS.cat;

const icon = (id, label = true) => `
  <button type="button" class="ios-icon" data-app="${id}" aria-label="${APPS[id].name}">
    <span class="ios-sq" style="background:${APPS[id].bg}">${glyph(id)}</span>${label ? `<span class="ios-lbl">${APPS[id].name}</span>` : ''}
  </button>`;

const STATUS = `
  <svg width="18" height="12" viewBox="0 0 18 12" aria-hidden="true"><rect x="0" y="8" width="3" height="4" rx="1" fill="currentColor"/><rect x="5" y="5.5" width="3" height="6.5" rx="1" fill="currentColor"/><rect x="10" y="3" width="3" height="9" rx="1" fill="currentColor"/><rect x="15" y="0" width="3" height="12" rx="1" fill="currentColor"/></svg>
  <svg width="16" height="12" viewBox="0 0 16 12" aria-hidden="true"><path d="M8 11.5 5.6 9a3.4 3.4 0 0 1 4.8 0zM3.5 6.9a6.4 6.4 0 0 1 9 0l-1.4 1.4a4.4 4.4 0 0 0-6.2 0zM1.3 4.7a9.5 9.5 0 0 1 13.4 0l-1.4 1.4a7.5 7.5 0 0 0-10.6 0z" fill="currentColor"/></svg>
  <svg width="27" height="13" viewBox="0 0 27 13" aria-hidden="true"><rect x=".5" y=".5" width="23" height="12" rx="3.8" fill="none" stroke="currentColor" opacity=".4"/><rect x="2" y="2" width="17" height="9" rx="2.4" fill="currentColor"/><path d="M25 4.5v4c.8-.3 1.3-1.1 1.3-2s-.5-1.7-1.3-2z" fill="currentColor" opacity=".4"/></svg>`;

const navBar = (title, { dark = false, back = 'Home' } = {}) => `
  <header class="ios-nav${dark ? ' dark' : ''}"><button type="button" class="ios-back" data-home>‹ ${esc(back)}</button><span class="ios-nav-t">${esc(title)}</span></header>`;

// ---------- Apps (Inhalt als HTML; mount verdrahtet Interaktion) ----------
const APP_VIEWS = {
  // Nachrichten: Liste der Unterhaltungen, darüber geschoben der Chat mit Nils (Kontakt, src/chat.js)
  // und ab Quest-Stufe 1 die Unterhaltung mit Mira (nur Fotos senden, keine Texteingabe)
  messages: () => `
    <div class="ios-msgs">
      <div class="ios-mpane ios-mlist" data-pane="list">${navBar('Nachrichten')}
        <div class="ios-scroll"><h1 class="ios-large">Nachrichten</h1><div class="ios-mrows"></div></div></div>
      <div class="ios-chat ios-mpane" data-pane="nils">
        <header class="ios-chat-head"><button type="button" class="ios-back" data-mview="list" aria-label="Alle Nachrichten">‹<span class="ios-mback-n"></span></button>
          <span class="ios-chat-av">NK</span><b>Nils Kindlimann</b><small>iMessage</small></header>
        <div class="chat-log" role="log" aria-live="polite" aria-label="Unterhaltung"></div>
        <form class="chat-input" novalidate>
          <label class="hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>
          <textarea name="text" rows="1" aria-label="Nachricht" placeholder="iMessage"></textarea>
          <button type="submit" aria-label="Senden">↑</button>
        </form>
      </div>
      <div class="ios-chat ios-mpane ios-qchat" data-pane="quest">
        <header class="ios-chat-head"><button type="button" class="ios-back" data-mview="list" aria-label="Alle Nachrichten">‹</button>
          <span class="ios-chat-av q">${glyph('contacts')}</span><b>${esc(QUEST_TEXT.sender)}</b><small>${esc(QUEST_TEXT.role)}</small></header>
        <div class="chat-log" role="log" aria-live="polite" aria-label="Unterhaltung mit ${esc(QUEST_TEXT.sender)}"></div>
        <div class="ios-qbar"><button type="button" class="ios-qphoto" data-qcam>${CAM_ICON}Foto senden</button></div>
      </div>
    </div>`,
  reels: () => `
    <div class="ios-reels" tabindex="-1">
      ${REELS.map((r, i) => `
        <article class="reel" data-i="${i}">
          <img class="reel-poster" src="${BASE}${r.poster}" alt="" loading="lazy">
          ${r.src ? `<video class="reel-video" data-src="${BASE}${r.src}" muted loop playsinline preload="none" poster="${BASE}${r.poster}"></video>` : ''}
          <div class="reel-shade"></div>
          <div class="reel-side">
            <button type="button" class="reel-btn" data-like aria-label="Gefällt mir"><svg viewBox="0 0 24 24"><path d="M12 20.5 4.6 13.3A4.8 4.8 0 0 1 12 6.6a4.8 4.8 0 0 1 7.4 6.7z"/></svg><span>${120 + i * 37}</span></button>
            ${r.src ? '<button type="button" class="reel-btn" data-sound aria-label="Ton an/aus"><svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path class="wave" d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" fill="none" stroke-width="1.8"/></svg></button>' : ''}
          </div>
          <div class="reel-cap"><b>@nk_st_dios</b><p>${esc(r.title)}</p><small>${esc(r.tag)}${r.src ? '' : ' · Video folgt'}</small></div>
          <div class="reel-heart" aria-hidden="true"></div>
        </article>`).join('')}
    </div>
    <header class="ios-reels-top"><button type="button" class="ios-back light" data-home>‹</button><b>NK Reels</b><span class="reel-count">1 / ${REELS.length}</span></header>`,
  insta: () => {
    const ig = PROFILE.instagram;
    return `${navBar(ig.user, { dark: true })}
      <div class="ios-scroll ig">
        <div class="ig-top"><span class="ig-ring"><img src="${BASE}${ig.avatar}" alt=""></span>
          ${ig.stats.map(([n, l]) => `<div><b>${esc(n)}</b><small>${esc(l)}</small></div>`).join('')}</div>
        <p class="ig-name"><b>${esc(ig.name)}</b><br>${esc(ig.bio)}</p>
        <div class="ig-btns"><button type="button" data-open="reels">Reels ansehen</button><button type="button" data-open="messages">Nachricht</button></div>
        <div class="ig-grid">${ig.posts.map((src, i) => `<button type="button" class="ig-post" data-post="${i}"><img src="${BASE}${src}" alt="Beitrag ${i + 1}" loading="lazy"></button>`).join('')}</div>
      </div>
      <div class="ig-view" hidden><button type="button" class="ios-back light" data-close-view>‹ Beiträge</button><img alt=""></div>`;
  },
  linkedin: () => {
    const li = PROFILE.linkedin;
    return `${navBar('LinkedIn')}
      <div class="ios-scroll li">
        <div class="li-card"><div class="li-banner" style="background-image:url(${BASE}${li.banner})"></div>
          <img class="li-av" src="${BASE}${li.avatar}" alt="">
          <h2>${esc(li.name)}</h2><p>${esc(li.headline)}</p><small>${esc(li.place)}</small><small>🎓 ${esc(li.school)}</small>
          <span class="li-con">${esc(li.contacts)}</span>
          <div class="ig-btns"><button type="button" class="li-pri" data-open="messages">Nachricht</button><button type="button" data-open="contacts">Kontaktinfo</button></div></div>
        <div class="li-card"><h3>Info</h3><p>${esc(li.about)}</p></div>
        <div class="li-card"><h3>Erfahrung</h3>${CV.work.map((e) => `<div class="li-row"><b>${esc(e.what)}</b><span>${esc(e.where)}${e.when ? ` · ${esc(e.when)}` : ''}</span></div>`).join('')}</div>
        <div class="li-card"><h3>Ausbildung</h3>${CV.education.map((e) => `<div class="li-row"><b>${esc(e.what)}</b><span>${esc(e.where)}${e.when ? ` · ${esc(e.when)}` : ''}</span></div>`).join('')}</div>
      </div>`;
  },
  github: () => `${navBar('GitHub', { dark: true })}
    <div class="ios-scroll gh">
      <div class="gh-me"><span class="gh-av">NK</span><div><b>NilsKindlimann</b><small>Media Engineer · Zürich</small></div></div>
      ${[
        ['nils-kindlimann-portfolio', 'Dieses Portfolio: three.js, Blender, Node.js + PostgreSQL.', 'JavaScript', '#f1e05a'],
        ['gefunden-game', '3D-Browsergame «Gefunden!» aus Visualisieren V.', 'JavaScript', '#f1e05a'],
      ].map(([n, d, l, c]) => `<div class="gh-repo"><b>📦 ${n}</b><p>${d}</p><small><i style="background:${c}"></i>${l} · Public</small></div>`).join('')}
      <div class="gh-graph" aria-label="Beitragsgrafik">${Array.from({ length: 7 * 22 }, (_, i) => `<i style="opacity:${[0.12, 0.3, 0.55, 0.85, 1][(i * 7 + (i >> 3)) % 5]}"></i>`).join('')}</div>
      <p class="gh-note">Commits seit dem Kick-off im Dezember 2026</p>
    </div>`,
  photos: () => `${navBar('Skizzen')}
    <div class="ios-scroll ph"><h1 class="ios-large">Skizzen</h1><p class="ios-sub">${SKETCHES.length} Seiten · ${SKETCH_BOOKS.length} Skizzenbücher</p>
      <div class="ph-grid">${SKETCHES.map((src, i) => `<button type="button" class="ph-cell" data-photo="${i}"><img src="${BASE}${src}" alt="Skizze ${i + 1}" loading="lazy"></button>`).join('')}</div></div>
    <div class="ph-view" hidden><button type="button" class="ios-back light" data-close-view>‹ Alle Fotos</button><img alt=""><div class="ph-nav"><button type="button" data-step="-1" aria-label="Vorheriges Foto">‹</button><span></span><button type="button" data-step="1" aria-label="Nächstes Foto">›</button></div></div>`,
  weather: () => `<div class="wx">${navBar('Wetter', { dark: true })}<div class="wx-body"></div></div>`,
  notes: () => `${navBar('Notizen')}
    <div class="ios-scroll nt"><h1 class="ios-large">To-do</h1>
      <label><input type="checkbox" checked> Portfolio bauen</label>
      <label><input type="checkbox"> Hope füttern 🐈</label>
      <label><input type="checkbox"> Vorhang aufziehen</label>
      <label><input type="checkbox"> ↑ ↑ ↓ ↓ ← → ← → B A</label>
      <p class="nt-p">Psst: Das Letzte funktioniert wirklich. Auf der Tastatur ausprobieren.</p></div>`,
  contacts: () => `${navBar('Kontakte')}
    <div class="ios-scroll ct"><span class="ct-av">NK</span><h2>Nils Kindlimann</h2><p>${esc(CV.role)} · ${esc(CV.place)}</p>
      <div class="ct-acts">
        <button type="button" data-open="messages"><span>${glyph('messages')}</span>Nachricht</button>
        <button type="button" data-open="insta"><span>${glyph('insta')}</span>Instagram</button>
        <button type="button" data-open="linkedin"><span>${glyph('linkedin')}</span>LinkedIn</button>
        <button type="button" data-open="github"><span>${glyph('github')}</span>GitHub</button></div>
      <div class="ios-group"><div><small>Website</small><b>nkstudios.ch</b></div><div><small>Ort</small><b>${esc(CV.place)}</b></div>
        <div><small>Skills</small><b>${esc(SKILLS.flatMap((g) => g.items).slice(0, 6).join(', '))}</b></div></div>
      <div class="ios-group"><div><small>Notiz</small><b>Am liebsten per Nachricht – ich antworte persönlich.</b></div></div></div>`,
  cat: () => `${navBar(CAT.name)}
    <div class="ios-scroll cat">
      <div class="cat-hero"><img src="${BASE}hope.jpg" alt="${esc(CAT.name)}" onerror="this.remove()"><span>🐈</span></div>
      <h1 class="ios-large">${esc(CAT.name)}</h1><p class="ios-sub">${esc(CAT.breed)}</p>
      <div class="ios-group"><div><small>Gestreichelt (alle Besucher)</small><b class="cat-count">…</b></div>
        <div><small>Fell</small><b>dreilagig, wasserabweisend, Halskrause</b></div>
        <div><small>Lieblingsplatz</small><b>die Schneidematte auf dem Schreibtisch</b></div></div>
      <button type="button" class="ios-pill cat-pet">Hope streicheln</button><p class="cat-msg" role="status"></p></div>`,
  camera: () => `
    <div class="cam"><div class="cam-view"><img class="cam-shot" alt="" draggable="false"><div class="cam-grid"></div><span class="cam-hint">↔ Wischen zum Schwenken</span></div>
      <div class="cam-modes"><span>VIDEO</span><b>FOTO</b><span>PORTRÄT</span></div>
      <button type="button" class="ios-cam-send" hidden>An ${esc(QUEST_TEXT.sender)} senden</button>
      <div class="cam-bar"><button type="button" class="cam-thumb" aria-label="Letztes Foto"></button><button type="button" class="cam-shutter" aria-label="Foto aufnehmen"></button><button type="button" class="ios-back light cam-close" data-home aria-label="Zurück">✕</button></div>
      <div class="cam-flash"></div>
      <div class="cam-review" hidden><img alt="Foto vom Schreibtisch"><div class="cam-rbar"><button type="button" data-close-view>Fertig</button><button type="button" class="cam-save">Sichern</button></div></div></div>`,
  safari: () => `
    <div class="sf"><div class="sf-page">
      <h1>Du bist schon da 👋</h1><p>Dieses Portfolio läuft auf meinem eigenen Server: <b>nkstudios.ch</b>. Alles, was du suchst, liegt auf diesem Schreibtisch.</p>
      <div class="sf-fav"><b>Favoriten</b>${['reels', 'insta', 'linkedin', 'github'].map((id) => `<button type="button" data-open="${id}"><span class="ios-sq" style="background:${APPS[id].bg}">${glyph(id)}</span><small>${APPS[id].name}</small></button>`).join('')}</div></div>
      <div class="sf-bar"><button type="button" class="ios-back" data-home>‹</button><span class="sf-url">🔒 nkstudios.ch</span><span>⋯</span></div></div>`,
  settings: () => `${navBar('Einstellungen')}
    <div class="ios-scroll st"><h1 class="ios-large">Info</h1>
      <div class="ios-group">${[
        ['Name', 'iPhone von Nils'], ['Softwareversion', 'PortfolioOS 26.12'], ['Modell', 'three.js r187'],
        ['Szene', 'Blender, gebacken'], ['Backend', 'Node.js + PostgreSQL'], ['Katzenfell', '36 Schalen'], ['Kaffee heute', '3 Tassen'],
      ].map(([k, v]) => `<div class="st-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>
      <div class="ios-group"><div class="st-row"><span>Dunkelmodus</span><label class="ios-switch"><input type="checkbox" data-dark><i></i></label></div></div>
      <p class="ios-sub">Gebaut im Modul Interaktive Medien V, FHGR.</p></div>`,
};

export function createFakeIos(camera, phone, { onPet, snapshot, onInteract, quest, hopeInShot } = {}) {
  const screen = phone.getObjectByName('screen');
  const rect = phone.userData.pageRect;
  const v = new THREE.Vector3();
  const root = document.createElement('div');
  root.className = `ios${fine ? ' mouse' : ''}`;
  root.setAttribute('aria-label', 'iPhone');
  root.style.width = `${W}px`;
  root.style.height = `${H}px`;
  const widgetReel = REELS[0];
  root.innerHTML = `
    <div class="ios-wall"></div>
    <div class="ios-status"><span class="ios-time"></span><span class="ios-island"></span><span class="ios-sys">${STATUS}</span></div>
    <section class="ios-home" aria-label="Home-Bildschirm">
      <div class="ios-pages">
        <div class="ios-page">
          <button type="button" class="wd wd-clock" data-app="weather" aria-label="Uhr Zürich"><svg viewBox="-50 -50 100 100" class="wd-face">
            ${Array.from({ length: 12 }, (_, i) => `<text transform="rotate(${i * 30}) translate(0 -38) rotate(${-i * 30})" text-anchor="middle" dominant-baseline="central">${i || 12}</text>`).join('')}
            <line class="h" y2="-22"/><line class="m" y2="-33"/><line class="s" y1="8" y2="-36"/><circle r="2.6"/></svg><small>ZÜRICH</small></button>
          <button type="button" class="wd wd-reel" data-app="reels" style="background-image:url(${BASE}${widgetReel.poster})"><span class="wd-tag">NK REELS</span><b>${esc(widgetReel.title)}</b><small>${esc(widgetReel.tag)}</small></button>
          <span class="wd-lbl">Uhr</span><span class="wd-lbl">NK Reels</span>
          <div class="ios-grid">${PAGE1.map((id) => icon(id)).join('')}</div>
        </div>
        <div class="ios-page">
          <button type="button" class="wd wd-wide wd-cat" data-app="cat"><span class="wd-cat-pic">🐈</span><div><span class="wd-tag">HOPE</span><b>${esc(CAT.breed)}</b><small class="wd-cat-n">Streichel mich auf dem Tisch</small></div></button>
          <span class="wd-lbl wide">Hope</span>
          <button type="button" class="wd wd-wx" data-app="weather"><small>Zürich</small><b class="wd-wx-t">–°</b><span class="wd-wx-d"></span></button>
          <button type="button" class="wd wd-now" data-app="github"><span class="wd-tag">IN ARBEIT</span><b>Desk Portfolio</b><small>Abgabe 08.01.</small><i><em></em></i></button>
          <span class="wd-lbl">Wetter</span><span class="wd-lbl">Projekt</span>
          <div class="ios-grid">${PAGE2.map((id) => icon(id)).join('')}</div>
        </div>
      </div>
      <div class="ios-dots"><i class="on"></i><i></i></div>
      <nav class="ios-dock">${DOCK.map((id) => icon(id, false)).join('')}</nav>
    </section>
    <section class="ios-app" hidden></section>
    <section class="ios-lock" aria-label="Sperrbildschirm">
      <div class="ios-lock-top"><svg class="ios-padlock" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="currentColor"/><path class="shackle" d="M8 10.5V8a4 4 0 0 1 8 0v2.5" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>
        <p class="ios-date"></p><p class="ios-clock"></p></div>
      <div class="ios-notifs">
        <button type="button" class="ios-notif ios-qnotif" data-unlock-to="messages" data-thread="quest" hidden><span class="ios-sq" style="background:${APPS.messages.bg}">${glyph('messages')}</span>
          <span><b>${esc(QUEST_TEXT.sender)}</b><small>jetzt</small><em></em></span></button>
        <button type="button" class="ios-notif" data-unlock-to="messages" data-thread="nils"><span class="ios-sq" style="background:${APPS.messages.bg}">${glyph('messages')}</span>
          <span><b>Nils Kindlimann</b><small>jetzt</small><em>Hey 👋 Schön, dass du da bist. Schreib mir!</em></span></button>
      </div>
      <div class="ios-lock-btns"><span>🔦</span><span>📷</span></div>
      <button type="button" class="ios-unlock-hint" data-unlock><span class="chev">⌃</span>Zum Entsperren nach oben wischen</button>
    </section>
    <button type="button" class="ios-banner" data-thread="quest" aria-label="Neue Nachricht öffnen" hidden><span class="ios-sq" style="background:${APPS.messages.bg}">${glyph('messages')}</span>
      <span><b>${esc(QUEST_TEXT.sender)}</b><small>jetzt</small><em></em></span></button>
    <button type="button" class="ios-homebar" aria-label="Zum Home-Bildschirm"></button>
    <div class="ios-toast" role="status" hidden></div>
    <div class="ios-touch" aria-hidden="true"></div>`;
  document.body.append(root);

  const $ = (s) => root.querySelector(s);
  const lock = $('.ios-lock');
  const home = $('.ios-home');
  const appEl = $('.ios-app');
  const pages = $('.ios-pages');
  let Hm = null; // aktuelle Homographie (Bildschirm → HTML-Koordinaten)
  let locked = true;
  let unlockedOnce = false;
  let page = 0;
  let current = null; // offene App
  let weather = null;
  let catCount = null;
  let chat = null;
  let msgsNode = null;
  let mview = 'list'; // sichtbare Ansicht in Nachrichten: list | nils | quest
  let nextView = null; // Ansicht für das nächste Öffnen (z. B. nach dem Entsperren)
  let camFor = null; // 'quest': Kamera wurde aus der Unterhaltung mit Mira geöffnet

  // ---------- Uhrzeit ----------
  const tz = { timeZone: 'Europe/Zurich' };
  const fmtTime = new Intl.DateTimeFormat('de-CH', { ...tz, hour: '2-digit', minute: '2-digit', hour12: false });
  const fmtDate = new Intl.DateTimeFormat('de-CH', { ...tz, weekday: 'long', day: 'numeric', month: 'long' });
  function tickClock() {
    const now = new Date();
    const t = fmtTime.format(now);
    $('.ios-time').textContent = t;
    $('.ios-clock').textContent = t;
    $('.ios-date').textContent = fmtDate.format(now);
    const [h, m, s] = new Intl.DateTimeFormat('en-GB', { ...tz, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(now).split(':').map(Number);
    const face = $('.wd-face');
    face.querySelector('.h').setAttribute('transform', `rotate(${(h % 12) * 30 + m / 2})`);
    face.querySelector('.m').setAttribute('transform', `rotate(${m * 6 + s / 10})`);
    face.querySelector('.s').setAttribute('transform', `rotate(${s * 6})`);
  }
  tickClock();
  setInterval(tickClock, 1000);

  // ---------- kleine Meldung im Handy ----------
  let toastT = 0;
  function toast(text) {
    const el = $('.ios-toast');
    el.textContent = text;
    el.hidden = false;
    clearTimeout(toastT);
    toastT = setTimeout(() => { el.hidden = true; }, 2200);
  }

  // ---------- Sperrbildschirm ----------
  function unlock(to) {
    if (!locked) return;
    locked = false;
    unlockedOnce = true;
    root.classList.remove('locked');
    lock.classList.add('opening');
    lock.style.transform = '';
    root.classList.remove('first');
    setTimeout(() => {
      lock.hidden = true;
      lock.classList.remove('opening');
      if (to) openApp(to, nextView);
      showBanner();
    }, reduced() ? 0 : 420);
  }
  function relock() {
    locked = true;
    root.classList.add('locked');
    lock.hidden = false;
    lock.style.transform = '';
    closeApp(true);
    hideBanner();
    setPage(0, true);
    root.classList.toggle('first', !unlockedOnce);
  }
  root.classList.add('first', 'locked');
  // nach oben ziehen (Maus oder Finger); Klick/Enter auf den Hinweis entsperrt auch
  const lockDrag = {
    move: (dy) => { lock.style.transition = 'none'; if (dy < 0) lock.style.transform = `translateY(${dy}px)`; },
    end: (dy, vy) => { lock.style.transition = ''; if (dy < -110 || vy < -0.6) unlock(); else lock.style.transform = ''; },
  };
  dragY(lock, lockDrag);

  // ---------- Home: zwei Seiten, wischen ----------
  function setPage(i, instant) {
    page = Math.max(0, Math.min(1, i));
    pages.style.transition = instant || reduced() ? 'none' : '';
    pages.style.transform = `translateX(${-page * W}px)`;
    root.querySelectorAll('.ios-dots i').forEach((d, k) => d.classList.toggle('on', k === page));
  }
  dragX(pages, {
    move: (dx) => { pages.style.transition = 'none'; pages.style.transform = `translateX(${-page * W + dx * (dx > 0 === (page === 0) ? 0.35 : 1)}px)`; },
    end: (dx, vx) => setPage(dx < -70 || vx < -0.5 ? page + 1 : dx > 70 || vx > 0.5 ? page - 1 : page),
  });
  root.querySelector('.ios-dots').addEventListener('click', () => setPage(1 - page));

  // ---------- Apps öffnen/schliessen ----------
  function openApp(id, view) {
    if (!APP_VIEWS[id]) return;
    if (locked) { nextView = view ?? null; return unlock(id); }
    nextView = null;
    if (id !== 'camera') camFor = null;
    if (id === 'messages' && current === 'messages') return setView(view ?? mview);
    if (current === 'reels') stopReels();
    current = id;
    appEl.className = `ios-app app-${id}`;
    // Nachrichten bleiben bestehen (halb geschriebene Unterhaltung geht nicht verloren)
    const keep = id === 'messages' && msgsNode;
    if (keep) appEl.replaceChildren(msgsNode);
    else appEl.innerHTML = APP_VIEWS[id]();
    appEl.hidden = false;
    root.classList.add('in-app');
    appEl.classList.add('enter');
    requestAnimationFrame(() => appEl.classList.remove('enter'));
    root.classList.toggle('dark-status', ['reels', 'insta', 'github', 'camera', 'weather'].includes(id));
    if (id === 'messages' && !keep) msgsNode = appEl.querySelector('.ios-msgs');
    if (!keep) MOUNT[id]?.(appEl);
    if (id === 'messages') setView(view ?? (qUnread() ? 'list' : mview), true);
  }
  function closeApp(instant) {
    if (!current) return;
    if (current === 'reels') stopReels();
    const el = appEl;
    current = null;
    camFor = null;
    root.classList.remove('dark-status', 'in-app');
    if (instant || reduced()) { el.hidden = true; el.innerHTML = ''; return; }
    el.classList.add('leave');
    setTimeout(() => { if (!current) { el.hidden = true; el.innerHTML = ''; } el.classList.remove('leave'); }, 300);
  }

  root.addEventListener('pointerdown', () => onInteract?.());
  root.addEventListener('click', (e) => {
    if (root.dataset.dragged) return; // nach einem Wisch kein Klick
    const t = e.target;
    const u = t.closest('[data-unlock-to]');
    if (u && locked) { nextView = u.dataset.thread ?? null; return unlock(u.dataset.unlockTo); }
    if (t.closest('[data-unlock]')) return unlock();
    if (t.closest('.ios-banner')) { hideBanner(); return openApp('messages', 'quest'); }
    if (t.closest('.ios-homebar')) return locked ? unlock() : current ? closeApp() : setPage(0);
    if (t.closest('[data-home]')) return closeApp();
    const mv = t.closest('[data-mview]');
    if (mv) return openApp('messages', mv.dataset.mview);
    if (t.closest('[data-qcam]')) { if (qBusy || !photoOpen()) return; camFor = 'quest'; return openApp('camera'); }
    // Symbol im Dock/Home = Liste der Unterhaltungen, «Nachricht»-Knöpfe in Apps = direkt zu Nils
    const a = t.closest('[data-app], [data-open]');
    if (a) { camFor = null; openApp(a.dataset.app ?? a.dataset.open, a.dataset.open === 'messages' ? 'nils' : undefined); }
  });
  root.addEventListener('keydown', (e) => {
    if (locked && (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowUp')) { e.preventDefault(); unlock(); }
    if (!locked && !current && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) setPage(page + (e.key === 'ArrowRight' ? 1 : -1));
  });
  // Home-Balken hochziehen = zurück
  // Home-Balken hochziehen: gesperrt = entsperren (der Sperrbildschirm zieht mit), sonst zurück
  dragY($('.ios-homebar'), {
    move: (dy) => { if (locked) lockDrag.move(dy); },
    end: (dy, vy) => { if (locked) return lockDrag.end(dy * 1.5, vy); if (dy < -30) current ? closeApp() : setPage(0); },
  });

  // ---------- Verdrahtung je App ----------
  let reelObs = null;
  function stopReels() {
    reelObs?.disconnect();
    reelObs = null;
    appEl.querySelectorAll('video').forEach((vd) => { vd.pause(); vd.removeAttribute('src'); vd.load(); });
  }
  const MOUNT = {
    messages(el) {
      chat = createChat(el.querySelector('[data-pane=nils]'), { isOpen: () => current === 'messages' && mview === 'nils' && root.classList.contains('on') });
      chat.open();
      renderThread();
    },
    reels(el) {
      const box = el.querySelector('.ios-reels');
      const count = el.querySelector('.reel-count');
      let muted = true;
      reelObs = new IntersectionObserver((entries) => {
        for (const en of entries) {
          const vd = en.target.querySelector('video');
          if (en.isIntersecting && en.intersectionRatio > 0.6) {
            count.textContent = `${Number(en.target.dataset.i) + 1} / ${REELS.length}`;
            if (vd) {
              if (!vd.src) vd.src = vd.dataset.src; // erst laden, wenn sichtbar
              vd.muted = muted;
              vd.play().catch(() => {});
            }
          } else if (vd) vd.pause();
        }
      }, { root: box, threshold: [0, 0.6, 1] });
      box.querySelectorAll('.reel').forEach((r) => reelObs.observe(r));
      // Ziehen (Finger und Maus) scrollt um ein Reel weiter; Pfeiltasten springen
      dragY(box, {
        start: () => { box.style.scrollSnapType = 'none'; return box.scrollTop; },
        move: (dy, s0) => { box.scrollTop = s0 - dy; },
        end: (dy, vy, s0) => {
          const i = Math.round(s0 / H) + (dy < -60 || vy < -0.5 ? 1 : dy > 60 || vy > 0.5 ? -1 : 0);
          box.style.scrollSnapType = '';
          box.scrollTo({ top: Math.max(0, Math.min(REELS.length - 1, i)) * H, behavior: reduced() ? 'auto' : 'smooth' });
        },
      });
      box.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); box.scrollBy({ top: e.key === 'ArrowDown' ? H : -H, behavior: 'smooth' }); }
      });
      const like = (reel) => {
        const b = reel.querySelector('[data-like]');
        if (b.classList.contains('on')) return;
        b.classList.add('on');
        const n = b.querySelector('span');
        n.textContent = Number(n.textContent) + 1;
      };
      box.addEventListener('click', (e) => {
        const reel = e.target.closest('.reel');
        if (!reel) return;
        if (e.target.closest('[data-like]')) {
          const b = e.target.closest('[data-like]');
          if (b.classList.contains('on')) { b.classList.remove('on'); const n = b.querySelector('span'); n.textContent = Number(n.textContent) - 1; } else like(reel);
          return;
        }
        if (e.target.closest('[data-sound]')) {
          muted = !muted;
          box.querySelectorAll('video').forEach((vd) => { vd.muted = muted; });
          box.querySelectorAll('[data-sound]').forEach((b) => b.classList.toggle('on', !muted));
          return;
        }
        // Doppeltipp = Herz
        const now = performance.now();
        if (now - (reel.lastTap ?? 0) < 320) {
          like(reel);
          const h = reel.querySelector('.reel-heart');
          h.classList.remove('pop');
          void h.offsetWidth;
          h.classList.add('pop');
        }
        reel.lastTap = now;
      });
      box.focus({ preventScroll: true });
    },
    insta(el) {
      const view = el.querySelector('.ig-view');
      el.addEventListener('click', (e) => {
        const p = e.target.closest('[data-post]');
        if (p) { view.querySelector('img').src = p.querySelector('img').src; view.hidden = false; }
        if (e.target.closest('[data-close-view]')) view.hidden = true;
      });
    },
    photos(el) {
      const view = el.querySelector('.ph-view');
      let i = 0;
      const show = (k) => {
        i = (k + SKETCHES.length) % SKETCHES.length;
        view.querySelector('img').src = BASE + SKETCHES[i];
        view.querySelector('span').textContent = `${i + 1} / ${SKETCHES.length}`;
        view.hidden = false;
      };
      el.addEventListener('click', (e) => {
        const c = e.target.closest('[data-photo]');
        if (c) show(Number(c.dataset.photo));
        const s = e.target.closest('[data-step]');
        if (s) show(i + Number(s.dataset.step));
        if (e.target.closest('[data-close-view]')) view.hidden = true;
      });
      dragX(view, { end: (dx) => { if (Math.abs(dx) > 50) show(i + (dx < 0 ? 1 : -1)); } });
    },
    weather(el) { renderWeather(el.querySelector('.wx')); },
    cat(el) {
      const n = el.querySelector('.cat-count');
      const msg = el.querySelector('.cat-msg');
      n.textContent = catCount == null ? '–' : catCount.toLocaleString('de-CH');
      getCatCount().then((c) => { if (c != null) { catCount = c; n.textContent = c.toLocaleString('de-CH'); } });
      el.querySelector('.cat-pet').addEventListener('click', async () => {
        const r = await onPet?.();
        if (r === false) { msg.textContent = 'Hope ist gerade beschäftigt … gleich nochmal.'; return; }
        msg.textContent = 'Purrr … schau mal auf den Tisch.';
        if (typeof r === 'number') { catCount = r; n.textContent = r.toLocaleString('de-CH'); }
      });
    },
    camera(el) {
      const view = el.querySelector('.cam-view');
      const shot = el.querySelector('.cam-shot');
      const thumb = el.querySelector('.cam-thumb');
      const review = el.querySelector('.cam-review');
      const sendBtn = el.querySelector('.ios-cam-send');
      // aus der Unterhaltung geöffnet: ✕ führt dorthin zurück statt zum Home-Bildschirm
      if (camFor === 'quest') { const x = el.querySelector('.cam-close'); delete x.dataset.home; x.dataset.mview = 'quest'; }
      let url = null;
      let shotHope = false;
      // Quest: das Foto an Mira schicken (einzige Hauptaktion, erscheint erst nach dem Auslösen)
      sendBtn.addEventListener('click', () => {
        if (!url || qBusy || !photoOpen()) return;
        sendBtn.hidden = true;
        sendPhoto(url, shotHope);
      });
      // Sucher: Blick auf den Schreibtisch (erst nach dem Öffnen, damit der Klick nicht wartet)
      let yaw = 0; // Schwenk des Suchers: Wischen nach rechts schaut nach links
      const live = () => snapshot?.(yaw).then((u) => { if (u) shot.src = u; });
      requestAnimationFrame(() => requestAnimationFrame(live));
      let drag = null;
      let pending = false;
      view.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, yaw }; view.setPointerCapture(e.pointerId); el.querySelector('.cam-hint')?.remove(); });
      view.addEventListener('pointermove', (e) => {
        if (!drag) return;
        yaw = Math.max(-0.9, Math.min(0.9, drag.yaw + (e.clientX - drag.x) * 0.004));
        // höchstens ~10 Bilder pro Sekunde: jedes Bild liest die GPU synchron aus
        if (pending) return;
        pending = true;
        setTimeout(() => live().finally(() => (pending = false)), 100);
      });
      const end = () => { if (drag) live(); drag = null; }; // am Ende scharf auf die letzte Lage
      view.addEventListener('pointerup', end);
      view.addEventListener('pointercancel', end);
      el.querySelector('.cam-shutter').addEventListener('click', async () => {
        el.querySelector('.cam-flash').classList.remove('go');
        void el.offsetWidth;
        el.querySelector('.cam-flash').classList.add('go');
        url = await snapshot?.(yaw);
        shotHope = !!hopeInShot?.(yaw); // was auf dem Foto ist, zählt im Moment der Aufnahme
        if (url) { shot.src = url; thumb.style.backgroundImage = `url(${url})`; thumb.classList.add('has'); }
        sendBtn.hidden = !url || !photoOpen() || qBusy;
        view.classList.add('snap');
        setTimeout(() => view.classList.remove('snap'), 200);
      });
      thumb.addEventListener('click', () => { if (!url) return; review.querySelector('img').src = url; review.hidden = false; });
      el.addEventListener('click', (e) => { if (e.target.closest('[data-close-view]')) review.hidden = true; });
      el.querySelector('.cam-save').addEventListener('click', () => {
        if (!url) return;
        const a = document.createElement('a');
        a.href = url;
        a.download = 'nils-schreibtisch.jpg';
        a.click();
        toast('In Downloads gesichert');
      });
    },
    settings(el) {
      const box = el.querySelector('[data-dark]');
      box.checked = root.classList.contains('dark');
      box.addEventListener('change', () => root.classList.toggle('dark', box.checked));
    },
  };

  // ---------- Nachrichten: Liste und Ansichten ----------
  const nilsTime = fmtTime.format(new Date());
  function setView(v, instant) {
    if (v === 'quest' && !qMsgs.length) v = 'list';
    mview = v;
    const box = msgsNode;
    if (!box) return;
    box.querySelectorAll('.ios-mpane').forEach((p) => {
      const k = p.dataset.pane;
      p.style.transition = instant || reduced() ? 'none' : '';
      p.style.transform = k === v ? '' : k === 'list' ? 'translateX(-30%)' : 'translateX(100%)';
      p.inert = k !== v;
    });
    if (instant) requestAnimationFrame(() => box.querySelectorAll('.ios-mpane').forEach((p) => { p.style.transition = ''; }));
    if (v === 'quest') {
      qUnreadN = 0;
      bannerText = null;
      hideBanner();
      updateBadges();
      const log = qLog();
      if (log) log.scrollTop = log.scrollHeight;
    }
    if (v === 'nils' && fine && current === 'messages') box.querySelector('[data-pane=nils] textarea')?.focus({ preventScroll: true });
    renderList();
  }
  function renderList() {
    const rows = msgsNode?.querySelector('.ios-mrows');
    if (!rows) return;
    const nb = [...msgsNode.querySelectorAll('[data-pane=nils] .bubble:not(.typing)')].pop();
    const ql = qMsgs[qMsgs.length - 1];
    const row = (pane, av, name, prev, time, unread) => `
      <button type="button" class="ios-mrow" data-mview="${pane}" aria-label="${esc(name)}${unread ? ', ungelesen' : ''}"><i class="ios-mdot${unread ? ' on' : ''}"></i>
        <span class="ios-chat-av${pane === 'quest' ? ' q' : ''}">${av}</span>
        <span class="ios-mtxt"><b>${esc(name)}</b><small>${esc(time)} ›</small><em>${esc(prev)}</em></span></button>`;
    rows.innerHTML = (ql ? row('quest', glyph('contacts'), QUEST_TEXT.sender, ql.img ? 'Foto' : ql.text, qTime, qUnreadN > 0) : '')
      + row('nils', 'NK', 'Nils Kindlimann', nb?.textContent ?? 'Hey 👋 Schön, dass du vorbeischaust.', nilsTime, false);
  }

  // ---------- Quest «Wo ist Hope?»: Unterhaltung mit Mira ----------
  // Der Verlauf wird aus der Stufe gebaut (nach dem Neuladen gleich wie vorher); gesendete Fotos
  // und Tipps bleiben nur bis zum Neuladen, danach steht dort «📷 Foto».
  let qMsgs = []; // { who: 'them' | 'me', text?, img? }
  let qUnreadN = 0;
  let qTime = '';
  let qBusy = false; // Antwort wird gerade «getippt»
  let qGen = 0; // steigt beim Neuaufbau/Zurücksetzen: laufende Antworten verfallen
  let qChain = Promise.resolve();
  let builtStage = 0;
  let bannerText = null; // Banner wartet, bis das Handy sichtbar und entsperrt ist
  let bannerT = 0;
  const qUnread = () => qUnreadN > 0;
  const qLog = () => msgsNode?.querySelector('[data-pane=quest] .chat-log');
  const qVisible = () => current === 'messages' && mview === 'quest' && !locked && shown;
  const them = (text) => ({ who: 'them', text });
  const DONE_STAGE = QUEST_TEXT.lines.length - 1;
  // Was beim Erreichen einer Stufe im Verlauf steht; vor dem Schluss das (gesendete) Foto
  const linesFor = (st) => [
    ...(st === DONE_STAGE ? [{ who: 'me', text: '📷 Foto' }] : []),
    ...(QUEST_TEXT.lines[st] ?? []).map(them),
  ];
  const linesBetween = (from, to) => { const l = []; for (let k = from; k <= to; k++) l.push(...linesFor(k)); return l; };
  /** Foto senden ist möglich, solange Hope weg ist (Abkürzung erlaubt) */
  const photoOpen = () => { const st = quest?.stage ?? 0; return st >= 1 && st < DONE_STAGE; };
  const wait = (ms) => new Promise((r) => setTimeout(r, reduced() ? 0 : ms));

  function bubbleEl(m) {
    const el = document.createElement('p');
    el.className = `bubble ${m.who}${m.img ? ' img' : ''}`;
    if (m.img) {
      const i = new Image();
      i.src = m.img;
      i.alt = 'Foto vom Schreibtisch';
      el.append(i);
    } else el.textContent = m.text;
    return el;
  }
  function setQBar() {
    const pane = msgsNode?.querySelector('[data-pane=quest]');
    if (!pane) return;
    pane.querySelector('.ios-qbar').hidden = !photoOpen();
    pane.querySelector('[data-qcam]').disabled = qBusy;
  }
  function renderThread() {
    const log = qLog();
    if (log) {
      log.replaceChildren(...qMsgs.map(bubbleEl));
      log.scrollTop = log.scrollHeight;
    }
    setQBar();
    renderList();
  }
  function addMsg(m) {
    qMsgs.push(m);
    qTime = fmtTime.format(new Date());
    const log = qLog();
    if (log) {
      log.append(bubbleEl(m));
      log.scrollTop = log.scrollHeight;
    }
    renderList();
  }
  // Mira tippt: Punkte, dann die Nachricht (nur wenn die Unterhaltung offen ist)
  async function typing(ms) {
    const log = qLog();
    if (!log) return;
    const dots = document.createElement('p');
    dots.className = 'bubble them typing';
    dots.setAttribute('aria-label', `${QUEST_TEXT.sender} schreibt …`);
    log.append(dots);
    log.scrollTop = log.scrollHeight;
    await wait(ms);
    dots.remove();
  }
  function deliver(lines) {
    const gen = qGen;
    qChain = qChain.then(async () => {
      let first = true;
      for (const [k, m] of lines.entries()) {
        if (gen !== qGen) return;
        if (m.who === 'them' && qVisible()) await typing(k ? 1000 : 1200);
        if (gen !== qGen) return;
        addMsg(m);
        if (m.who === 'them' && !qVisible()) {
          qUnreadN++;
          if (first) notifyNew(m.text);
          first = false;
        }
      }
      updateBadges();
    });
    return qChain;
  }
  function notifyNew(text) {
    $('.ios-qnotif em').textContent = text;
    bannerText = text;
    showBanner();
  }
  function showBanner() {
    if (!bannerText || locked || !shown || qVisible()) return;
    const b = $('.ios-banner');
    b.querySelector('em').textContent = bannerText;
    bannerText = null;
    b.hidden = false;
    b.classList.remove('in');
    void b.offsetWidth;
    b.classList.add('in');
    clearTimeout(bannerT);
    bannerT = setTimeout(hideBanner, 6000);
  }
  function hideBanner() {
    clearTimeout(bannerT);
    $('.ios-banner').hidden = true;
  }
  function updateBadges() {
    const n = qUnreadN;
    root.querySelectorAll('.ios-icon[data-app=messages]').forEach((ic) => {
      let b = ic.querySelector('.ios-badge');
      ic.setAttribute('aria-label', n ? `${APPS.messages.name}, ${n} ungelesen` : APPS.messages.name);
      if (!n) return b?.remove();
      if (!b) { b = document.createElement('span'); b.className = 'ios-badge'; ic.append(b); }
      b.textContent = n;
    });
    $('.ios-qnotif').hidden = !n;
    const bn = msgsNode?.querySelector('.ios-mback-n');
    if (bn) bn.textContent = n || '';
    renderList();
  }
  function rebuild(stage) {
    qGen++;
    qBusy = false;
    qChain = Promise.resolve();
    qMsgs = linesBetween(1, stage);
    if (qMsgs.length && !qTime) qTime = fmtTime.format(new Date());
    builtStage = stage;
    renderThread();
  }
  // Foto aus der Kamera schicken: Quest entscheidet, Mira antwortet nach kurzem Tippen
  async function sendPhoto(url, hope) {
    if (qBusy || !photoOpen()) return;
    qBusy = true;
    const gen = qGen;
    addMsg({ who: 'me', img: url });
    openApp('messages', 'quest');
    setQBar();
    // 'ok': die Stufe springt auf «done», die Antwort kommt über das Stufen-Ereignis (ohne zweites Foto)
    const r = quest.emit('photo', { hope });
    if (r === 'nohope') deliver([them(QUEST_TEXT.noHope)]);
    await qChain;
    if (gen !== qGen) return;
    qBusy = false;
    setQBar();
  }
  function clearUnread() {
    qUnreadN = 0;
    bannerText = null;
    hideBanner();
  }
  quest?.on((ev) => {
    if (ev.type === 'hint') {
      const text = QUEST_TEXT.hints[ev.stage]?.[ev.n];
      if (text && ev.stage === builtStage) deliver([them(text)]);
      return;
    }
    if (ev.type !== 'stage') return;
    const { stage, prev, reason } = ev;
    if (reason === 'restore' && stage === builtStage) return;
    if (reason === 'restore' || reason === 'reset' || stage <= prev) {
      rebuild(stage);
      clearUnread();
      if (mview === 'quest' && !qMsgs.length) setView('list');
      return updateBadges();
    }
    // live weiter: neue Nachrichten mit Mitteilung (Sperrbildschirm, Banner, Kennzeichen).
    // Sprung zum Testen: Verlauf bis zur Vorstufe sofort, nur die neue Stufe wird «getippt».
    let from = Math.max(1, builtStage + 1);
    if (reason === 'debug' && stage > 1) { rebuild(stage - 1); from = stage; }
    let lines = linesBetween(from, stage);
    if (reason === 'photo') lines = lines.filter((m) => m.who !== 'me'); // das echte Foto steht schon da
    builtStage = stage;
    setQBar();
    deliver(lines);
  });

  // ---------- Wetter (App und Widget) ----------
  const WX_BG = { clear: ['#3d8bdb', '#82bff0'], cloudy: ['#5f7a95', '#9fb2c4'], rain: ['#3b4b5e', '#6d7f93'], snow: ['#8ea6bf', '#d5e1ec'], fog: ['#7d8994', '#b7c0c8'], storm: ['#2c3440', '#566273'] };
  function wxColors() {
    const night = weather && !weather.isDay;
    const c = WX_BG[weather?.state] ?? WX_BG.cloudy;
    return night ? ['#0f1b33', '#2b3d63'] : c;
  }
  function renderWeather(box) {
    if (!box) return;
    const [a, b] = wxColors();
    box.style.background = `linear-gradient(180deg,${a},${b})`;
    const body = box.querySelector('.wx-body');
    if (!weather?.ok) { body.innerHTML = '<p class="wx-city">Zürich</p><p class="wx-text">Gerade keine Live-Daten</p>'; return; }
    body.innerHTML = `
      <p class="wx-city">Zürich</p><p class="wx-temp">${weather.temp}°</p><p class="wx-text">${esc(weather.text)}</p>
      <div class="wx-card"><div><small>GEFÜHLT</small><b>${weather.feels}°</b></div><div><small>WIND</small><b>${weather.wind} km/h</b></div>
        <div><small>SONNENAUFGANG</small><b>${esc(weather.sunriseText)}</b></div><div><small>SONNENUNTERGANG</small><b>${esc(weather.sunsetText)}</b></div></div>
      <p class="wx-src">Daten: Open-Meteo.com (CC BY 4.0)</p>`;
  }
  function renderWeatherWidget() {
    const [a, b] = wxColors();
    const w = $('.wd-wx');
    w.style.background = `linear-gradient(180deg,${a},${b})`;
    $('.wd-wx-t').textContent = weather?.ok ? `${weather.temp}°` : '–°';
    $('.wd-wx-d').textContent = weather?.ok ? weather.text : 'keine Live-Daten';
  }

  // ---------- Touch-Anzeige statt Mauszeiger (nur mit Maus) ----------
  // Ein runder «Finger» wie im iOS-Simulator; beim Drücken kleiner, beim Ziehen zieht er eine Spur.
  const touch = $('.ios-touch');
  let down = false;
  let lastTrail = 0;
  const local = (e) => (Hm ? unproject(Hm, e.clientX, e.clientY) : [e.offsetX, e.offsetY]);
  if (fine) {
    root.addEventListener('pointermove', (e) => {
      const [x, y] = local(e);
      touch.style.transform = `translate(${x}px, ${y}px)`;
      touch.classList.add('show');
      if (down && performance.now() - lastTrail > 16) {
        lastTrail = performance.now();
        const t = document.createElement('i');
        t.className = 'ios-trail';
        t.style.transform = `translate(${x}px, ${y}px)`;
        root.append(t);
        setTimeout(() => t.remove(), 380);
      }
    });
    root.addEventListener('pointerdown', () => { down = true; touch.classList.add('down'); });
    addEventListener('pointerup', () => { down = false; touch.classList.remove('down'); });
    root.addEventListener('pointerleave', () => touch.classList.remove('show'));
  }

  // ---------- Finger-Scrollen in Listen ----------
  // Natives Scrollen ist im per matrix3d gekippten Handy nicht verlässlich (Browser rechnen die Geste
  // nicht immer durch die Transformation). Darum scrollen Listen per Finger selbst, mit Schwung.
  root.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' || e.button !== 0) return;
    const box = e.target.closest('.ios-scroll, .ios-chat .chat-log');
    if (!box || e.target.closest('textarea, input')) return;
    const y0 = local(e)[1];
    const s0 = box.scrollTop;
    let last = [y0, performance.now()];
    let v = 0;
    const mv = (ev) => {
      const y = local(ev)[1];
      const now = performance.now();
      v = (y - last[0]) / Math.max(1, now - last[1]);
      last = [y, now];
      box.scrollTop = s0 - (y - y0);
      if (Math.abs(y - y0) > 8) { root.dataset.dragged = '1'; }
    };
    const up = () => {
      removeEventListener('pointermove', mv);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
      setTimeout(() => delete root.dataset.dragged, 0);
      // Schwung: Geschwindigkeit (px/ms) klingt ab
      let vel = -v * 16;
      const step = () => {
        if (Math.abs(vel) < 0.4) return;
        box.scrollTop += vel;
        vel *= 0.94;
        requestAnimationFrame(step);
      };
      if (!reduced()) requestAnimationFrame(step);
    };
    addEventListener('pointermove', mv);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
  });

  // ---------- Ziehen auf dem schrägen Bildschirm: Wege in HTML-Koordinaten ----------
  function drag(el, axis, { start, move, end, mouseOnly } = {}) {
    el.addEventListener('pointerdown', (e) => {
      if (mouseOnly && e.pointerType !== 'mouse') return;
      if (e.button !== 0 || e.target.closest('textarea, input, .ios-switch')) return;
      const p0 = local(e);
      const t0 = performance.now();
      const s0 = start?.();
      let d = 0;
      let last = [p0, t0];
      let v = 0;
      let moved = false;
      const mv = (ev) => {
        const p = local(ev);
        d = p[axis] - p0[axis];
        const now = performance.now();
        v = (p[axis] - last[0][axis]) / Math.max(1, now - last[1]);
        last = [p, now];
        if (!moved && Math.abs(d) > 8) { moved = true; el.setPointerCapture?.(e.pointerId); }
        if (moved) move?.(d, s0);
      };
      const up = () => {
        removeEventListener('pointermove', mv);
        removeEventListener('pointerup', up);
        removeEventListener('pointercancel', up);
        if (moved) {
          root.dataset.dragged = '1';
          setTimeout(() => delete root.dataset.dragged, 0);
          end?.(d, v, s0);
        } else if (end && Math.abs(d) <= 8 && axis === 1 && start) end(0, 0, s0);
      };
      addEventListener('pointermove', mv);
      addEventListener('pointerup', up);
      addEventListener('pointercancel', up);
    });
  }
  function dragX(el, o) { drag(el, 0, o); }
  function dragY(el, o) { drag(el, 1, o); }

  // ---------- jedes Bild ----------
  let shownFor = 0;
  let shown = false;
  let wasActive = false;
  function update(dt, active) {
    if (active !== wasActive) {
      wasActive = active;
      if (!active) relock();
      else if (unlockedOnce) setTimeout(() => wasActive && unlock(), 1600); // schon einmal entsperrt: entsperrt sich (wie Face ID)
    }
    shownFor = active ? shownFor + dt : 0;
    const show = active && shownFor > 1.0; // erst nach dem Anheben des Handys
    if (show !== shown) {
      shown = show;
      root.classList.toggle('on', show);
      if (show) showBanner();
      if (!show && root.contains(document.activeElement)) document.activeElement.blur();
    }
    if (!show) return;
    camera.updateMatrixWorld();
    Hm = homography(W, H, screenCorners(screen, rect, camera, v));
    root.style.transform = cssMatrix(Hm);
  }

  // gespeicherten Stand zeigen (?quest=… springt schon vor dem Aufbau, ohne Ereignis)
  rebuild(quest?.stage ?? 0);
  // Quest läuft noch: die Nachrichten der aktuellen Stufe gelten als ungelesen (Erinnerung)
  if (photoOpen()) {
    const cur = QUEST_TEXT.lines[quest.stage] ?? [];
    qUnreadN = cur.length;
    if (cur.length) $('.ios-qnotif em').textContent = cur[0];
  }
  updateBadges();

  return {
    update,
    /** Quest-Nachricht noch ungelesen? (Erinnerungs-Summen auf dem Tisch) */
    questUnread: () => qUnread(),
    // Kontakt von aussen (Info-Panel, MacBook): Nachrichten-App öffnen
    openMessages() { openApp('messages', 'nils'); },
    setWeather(w) {
      weather = w;
      renderWeatherWidget();
      if (current === 'weather') renderWeather(appEl.querySelector('.wx'));
    },
    setCatCount(n) { catCount = n; },
    toast,
  };
}
