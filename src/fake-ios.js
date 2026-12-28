// Kleines iOS auf dem iPhone (Nahansicht): echtes HTML, wie das macOS auf dem MacBook perspektivisch
// auf den Bildschirm gelegt (Homographie). Sperrbildschirm mit «nach oben wischen», zwei Seiten
// Home-Bildschirm mit Widgets, Dock und Apps. Keine App führt aus dem Handy hinaus: Instagram,
// LinkedIn und GitHub sind Nachbauten im Handy, Kontakt läuft als Nachrichten-Chat (src/chat.js).
// Icons sind eigene Zeichnungen, keine Apple-Grafiken.
import * as THREE from 'three';
import { homography, cssMatrix, unproject, screenCorners } from './homography.js';
import { PROFILE, REELS, SKETCH_BOOKS, SECTIONS, CV, SKILLS } from './content.js';
import { createChat } from './chat.js';
import { getCatCount, getReelLikes, likeReel } from './api.js';
import { QUEST_TEXT } from './quest.js';
import { createSpring, createPan, createScroller, clamp, rubber } from './ios-motion.js';
import { createIsland, createControls, createViewer, createStopwatch, UI } from './ios-panels.js';
import { WALLS, wallCss } from './ios-walls.js';
import { tr, num, locale, lang, LIVE } from './i18n.js';
import { nameOf, switchLang } from './lang-choice.js';
import './ios.css';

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
  clock: '<circle cx="12" cy="12" r="9.4" fill="#fff"/><path d="M12 12V6.2M12 12l3.8 2.2" stroke="#111" stroke-width="1.7" stroke-linecap="round"/><path d="M12 13.6V5" stroke="#ff9500" stroke-width=".7" transform="rotate(200 12 12)"/>',
  settings: '<g transform="translate(12 12)" fill="#fff">' + Array.from({ length: 8 }, (_, i) => `<rect x="-1.6" y="-9" width="3.2" height="4" rx="1" transform="rotate(${i * 45})"/>`).join('') + '<circle r="6" /><circle r="2.6" fill="#8e8e93"/></g>',
};
const glyph = (id) => `<svg viewBox="0 0 24 24" aria-hidden="true">${G[id]}</svg>`;
const CAM_ICON = UI.camera;

// Apps: bg = Verlauf des Icons
const APPS = {
  messages: { name: tr('phone.messages'), bg: 'linear-gradient(180deg,#6ff07c,#1fba38)' },
  reels: { name: 'NK Reels', bg: 'linear-gradient(160deg,#ff7a45,#ff2d55 55%,#7b2ff7)' },
  insta: { name: 'Instagram', bg: 'radial-gradient(circle at 30% 110%,#fdf497 0,#fd5949 40%,#d6249f 62%,#285aeb 95%)' },
  linkedin: { name: 'LinkedIn', bg: 'linear-gradient(180deg,#2f8de4,#0a66c2)' },
  github: { name: 'GitHub', bg: 'linear-gradient(180deg,#3a3a40,#111114)' },
  photos: { name: tr('phone.photos'), bg: '#fff' },
  weather: { name: tr('phone.weather'), bg: 'linear-gradient(180deg,#56b6ff,#1f6fe0)' },
  notes: { name: tr('phone.notes'), bg: 'linear-gradient(180deg,#fff,#f2f0ea)' },
  contacts: { name: tr('phone.contacts'), bg: 'linear-gradient(180deg,#b9bcc4,#8a8e98)' },
  cat: { name: 'Hope', bg: 'linear-gradient(180deg,#ffbe7d,#f0803c)' },
  camera: { name: tr('phone.camera'), bg: 'linear-gradient(180deg,#e8e8ed,#b4b4bc)' },
  safari: { name: 'Safari', bg: 'linear-gradient(180deg,#5ac8fa,#1a7cf5)' },
  clock: { name: tr('phone.clock'), bg: 'linear-gradient(180deg,#2c2c30,#0b0b0d)' },
  settings: { name: tr('phone.settings'), bg: 'linear-gradient(180deg,#a2a2a8,#6c6c72)' },
};
const PAGE1 = ['insta', 'linkedin', 'github', 'photos', 'weather', 'notes', 'contacts', 'cat'];
const PAGE2 = ['clock', 'settings'];
const DOCK = ['messages', 'reels', 'safari', 'camera'];

// Quest-Doppelseite (Anhänger mit Tracker-Nummer) nicht in Fotos zeigen, sonst ist das Rätsel verraten
const SKETCHES = SKETCH_BOOKS.flatMap((b) => b.spreads.filter((s) => !s.clue).flatMap((s) => [s.left, s.right, s.wide].filter(Boolean).map((v) => v.src ?? v)));
const CAT = SECTIONS.cat;
// bleibt bis zum Neuladen: abgehakte Notizen und Fotos aus der Kamera-App
const TODO = [...tr('phone.todo').map((text, i) => ({ text, done: i === 0 })), { text: '↑ ↑ ↓ ↓ ← → ← → B A' }];
const roll = [];
// Widget «Projekt»: echte Tage bis zur Abgabe statt eines erfundenen Fortschritts
const daysLeft = () => Math.ceil((new Date('2027-01-08T00:00:00+01:00') - Date.now()) / 864e5);

const icon = (id, label = true) => `
  <button type="button" class="ios-icon" data-app="${id}" aria-label="${APPS[id].name}">
    <span class="ios-sq" style="background:${APPS[id].bg}">${glyph(id)}</span>${label ? `<span class="ios-lbl">${APPS[id].name}</span>` : ''}
  </button>`;

const STATUS = `
  <svg width="18" height="12" viewBox="0 0 18 12" aria-hidden="true"><rect x="0" y="8" width="3" height="4" rx="1" fill="currentColor"/><rect x="5" y="5.5" width="3" height="6.5" rx="1" fill="currentColor"/><rect x="10" y="3" width="3" height="9" rx="1" fill="currentColor"/><rect x="15" y="0" width="3" height="12" rx="1" fill="currentColor"/></svg>
  <svg width="16" height="12" viewBox="0 0 16 12" aria-hidden="true"><path d="M8 11.5 5.6 9a3.4 3.4 0 0 1 4.8 0zM3.5 6.9a6.4 6.4 0 0 1 9 0l-1.4 1.4a4.4 4.4 0 0 0-6.2 0zM1.3 4.7a9.5 9.5 0 0 1 13.4 0l-1.4 1.4a7.5 7.5 0 0 0-10.6 0z" fill="currentColor"/></svg>
  <svg width="27" height="13" viewBox="0 0 27 13" aria-hidden="true"><rect x=".5" y=".5" width="23" height="12" rx="3.8" fill="none" stroke="currentColor" opacity=".4"/><rect x="2" y="2" width="17" height="9" rx="2.4" fill="currentColor"/><path d="M25 4.5v4c.8-.3 1.3-1.1 1.3-2s-.5-1.7-1.3-2z" fill="currentColor" opacity=".4"/></svg>`;

// big: der Titel steht gross im Inhalt und erscheint in der Leiste erst, wenn er weggescrollt ist
const navBar = (title, { dark = false, back = 'Home', big = false } = {}) => `
  <header class="ios-nav${dark ? ' dark' : ''}${big ? ' big' : ''}"><button type="button" class="ios-back" data-home>‹ ${esc(back)}</button><span class="ios-nav-t">${esc(title)}</span></header>`;

// ---------- Apps (Inhalt als HTML; mount verdrahtet Interaktion) ----------
const APP_VIEWS = {
  // Nachrichten: Liste der Unterhaltungen, darüber geschoben der Chat mit Nils (Kontakt, src/chat.js)
  // und ab Quest-Stufe 1 die Unterhaltung mit Mira (nur Fotos senden, keine Texteingabe)
  messages: () => `
    <div class="ios-msgs">
      <div class="ios-mpane ios-mlist" data-pane="list">${navBar(tr('phone.messages'), { big: true })}
        <div class="ios-scroll"><h1 class="ios-large">${tr('phone.messages')}</h1><div class="ios-mrows"></div></div></div>
      <div class="ios-chat ios-mpane" data-pane="nils">
        <header class="ios-chat-head"><button type="button" class="ios-back" data-mview="list" aria-label="${tr('phone.allMessages')}">‹<span class="ios-mback-n"></span></button>
          <span class="ios-chat-av">NK</span><b>${tr('phone.bot')}</b><small>${tr('phone.botSub')}</small></header>
        <div class="chat-log" role="log" aria-live="polite" aria-label="${tr('phone.chat')}"></div>
        <form class="chat-input" novalidate>
          <label class="hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>
          <textarea name="text" rows="1" aria-label="${tr('phone.message')}" placeholder="${tr('phone.message')}"></textarea>
          <button type="submit" aria-label="${tr('phone.send')}">↑</button>
        </form>
        <div class="ios-again"><button type="button" class="ios-pill" data-again>${tr('phone.newMessage')}</button></div>
      </div>
      <div class="ios-chat ios-mpane ios-qchat" data-pane="quest">
        <header class="ios-chat-head"><button type="button" class="ios-back" data-mview="list" aria-label="${tr('phone.allMessages')}">‹</button>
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
            <button type="button" class="reel-btn" data-like aria-label="${tr('phone.like')}" aria-pressed="false"><svg viewBox="0 0 24 24"><path d="M12 20.5 4.6 13.3A4.8 4.8 0 0 1 12 6.6a4.8 4.8 0 0 1 7.4 6.7z"/></svg><span data-likes></span></button>
            ${r.src && !r.silent ? `<button type="button" class="reel-btn" data-sound aria-label="${tr('phone.sound')}"><svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path class="wave" d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" fill="none" stroke-width="1.8"/></svg></button>` : ''}
          </div>
          <div class="reel-cap">
            <div class="reel-feed" aria-hidden="true"></div>
            <div class="reel-by"><img src="${BASE}${PROFILE.instagram.avatar}" alt=""><b>${esc(PROFILE.instagram.user)}</b></div>
            <p><b>${esc(r.title)}</b> ${esc(r.text)}</p><small>${esc(r.tag)}</small></div>
          ${i === 0 ? `<div class="reel-tip" hidden>${tr('phone.doubleTap')}</div>` : ''}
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
        <div class="ig-btns"><button type="button" data-open="reels">${tr('phone.watchReels')}</button><button type="button" data-open="messages">${tr('phone.message')}</button></div>
        <div class="ig-grid">${ig.posts.map((src, i) => `<button type="button" class="ig-post" data-post="${i}"><img src="${BASE}${src}" alt="${tr('phone.postN', { n: i + 1 })}" loading="lazy"></button>`).join('')}</div>
      </div>`;
  },
  linkedin: () => {
    const li = PROFILE.linkedin;
    return `${navBar('LinkedIn')}
      <div class="ios-scroll li">
        <div class="li-card"><div class="li-banner" style="background-image:url(${BASE}${li.banner})"></div>
          <img class="li-av" src="${BASE}${li.avatar}" alt="">
          <h2>${esc(li.name)}</h2><p>${esc(li.headline)}</p><small>${esc(li.place)}</small><small>🎓 ${esc(li.school)}</small>
          <span class="li-con">${esc(li.contacts)}</span>
          <div class="ig-btns"><button type="button" class="li-pri" data-open="messages">${tr('phone.message')}</button><button type="button" data-open="contacts">${tr('phone.contactInfo')}</button></div></div>
        <div class="li-card"><h3>${tr('phone.about')}</h3><p>${esc(li.about)}</p></div>
        <div class="li-card"><h3>${tr('phone.experience')}</h3>${CV.work.map((e) => `<div class="li-row"><b>${esc(e.what)}</b><span>${esc(e.where)}${e.when ? ` · ${esc(e.when)}` : ''}</span></div>`).join('')}</div>
        <div class="li-card"><h3>${tr('phone.education')}</h3>${CV.education.map((e) => `<div class="li-row"><b>${esc(e.what)}</b><span>${esc(e.where)}${e.when ? ` · ${esc(e.when)}` : ''}</span></div>`).join('')}</div>
      </div>`;
  },
  github: () => `${navBar('GitHub', { dark: true })}
    <div class="ios-scroll gh">
      <div class="gh-me"><span class="gh-av">NK</span><div><b>NilsKindlimann</b><small>${esc(CV.role)} · ${esc(CV.place)}</small></div></div>
      ${[
        ['nils-kindlimann-portfolio', tr('phone.repoPortfolio'), 'JavaScript', '#f1e05a', 'Public'],
        ['gefunden-game', tr('phone.repoGame'), 'JavaScript', '#f1e05a', 'Private'],
      ].map(([n, d, l, c, vis]) => `<div class="gh-repo"><b>📦 ${n}</b><p>${d}</p><small><i style="background:${c}"></i>${l} · ${vis}</small></div>`).join('')}
    </div>`,
  photos: () => `${navBar(tr('phone.photos'), { big: true })}
    <div class="ios-scroll ph"><h1 class="ios-large">${tr('phone.photos')}</h1>
      ${roll.length ? `<h2 class="ph-h">${tr('phone.camera')}</h2><p class="ios-sub">${tr('phone.photosN', { n: roll.length })}</p>
      <div class="ph-grid">${roll.map((src, i) => `<button type="button" class="ph-cell" data-photo="${i}"><img src="${src}" alt="${tr('phone.photoN', { n: i + 1 })}"></button>`).join('')}</div>` : ''}
      <h2 class="ph-h">${tr('phone.sketches')}</h2><p class="ios-sub">${tr('phone.sketchLine', { pages: SKETCHES.length, books: SKETCH_BOOKS.length })}</p>
      <div class="ph-grid">${SKETCHES.map((src, i) => `<button type="button" class="ph-cell" data-photo="${roll.length + i}"><img src="${BASE}${src}" alt="${tr('phone.sketchN', { n: i + 1 })}" loading="lazy"></button>`).join('')}</div></div>`,
  weather: () => `<div class="wx">${navBar(tr('phone.weather'), { dark: true })}<div class="wx-body"></div></div>`,
  notes: () => `${navBar(tr('phone.notes'), { big: true })}
    <div class="ios-scroll nt"><h1 class="ios-large">To-do</h1>
      ${TODO.map((t, i) => `<label><input type="checkbox" data-todo="${i}"${t.done ? ' checked' : ''}><i></i><span>${t.text}</span></label>`).join('')}
      <p class="nt-p">${tr('phone.todoHint')}</p></div>`,
  contacts: () => `${navBar(tr('phone.contacts'))}
    <div class="ios-scroll ct"><span class="ct-av">NK</span><h2>Nils Kindlimann</h2><p>${esc(CV.role)} · ${esc(CV.place)}</p>
      <div class="ct-acts">
        <button type="button" data-open="messages"><span>${glyph('messages')}</span>${tr('phone.message')}</button>
        <button type="button" data-open="insta"><span>${glyph('insta')}</span>Instagram</button>
        <button type="button" data-open="linkedin"><span>${glyph('linkedin')}</span>LinkedIn</button>
        <button type="button" data-open="github"><span>${glyph('github')}</span>GitHub</button></div>
      <div class="ios-group"><button type="button" class="ios-linkrow" data-open="safari"><small>Website</small><b>nkstudios.ch</b></button><div><small>${tr('phone.place')}</small><b>${esc(CV.place)}</b></div>
        <div><small>Skills</small><b>${esc(SKILLS.flatMap((g) => g.items).slice(0, 6).join(', '))}</b></div></div>
      <div class="ios-group"><div><small>${tr('phone.note')}</small><b>${tr('phone.perMessage')}</b></div></div></div>`,
  cat: () => `${navBar(CAT.name, { big: true })}
    <div class="ios-scroll cat">
      <div class="cat-hero"><span>🐈</span></div>
      <h1 class="ios-large">${esc(CAT.name)}</h1><p class="ios-sub">${esc(CAT.breed)}</p>
      <div class="ios-group"><div><small>${tr('phone.petted')}</small><b class="cat-count">…</b></div>
        <div><small>${tr('phone.fur')}</small><b>${tr('phone.furText')}</b></div>
        <div><small>${tr('phone.spot')}</small><b>${tr('phone.spotText')}</b></div></div>
      <button type="button" class="ios-pill cat-pet">${tr('phone.petHope')}</button><p class="cat-msg" role="status"></p></div>`,
  camera: () => `
    <div class="cam"><div class="cam-view"><img class="cam-shot" alt="" draggable="false"><div class="cam-grid"></div><div class="cam-zoom" role="group" aria-label="Zoom"><button type="button" data-zoom="1" aria-pressed="true">1×</button><button type="button" data-zoom="2" aria-pressed="false">2×</button></div><span class="cam-hint">${tr('phone.pan')}</span></div>
      <div class="cam-modes"><b>${tr('phone.photoMode')}</b></div>
      <button type="button" class="ios-cam-send" hidden>An ${esc(QUEST_TEXT.sender)} senden</button>
      <div class="cam-bar"><button type="button" class="cam-thumb" aria-label="${tr('phone.lastPhoto')}" disabled></button><button type="button" class="cam-shutter" aria-label="${tr('phone.shoot')}"></button><button type="button" class="ios-back light cam-close" data-home aria-label="${tr('phone.back')}">✕</button></div>
      <div class="cam-flash"></div>
      <div class="cam-review" hidden><img alt="${tr('phone.photoAlt')}"><div class="cam-rbar"><button type="button" data-close-view>${tr('phone.done')}</button><button type="button" class="cam-save">${tr('phone.save')}</button></div></div></div>`,
  safari: () => `
    <div class="sf"><div class="sf-page">
      <h1>${tr('phone.sfHead')}</h1><p>${tr('phone.sfText')}</p>
      <div class="sf-fav"><b>${tr('phone.favourites')}</b>${['reels', 'insta', 'linkedin', 'github'].map((id) => `<button type="button" data-open="${id}"><span class="ios-sq" style="background:${APPS[id].bg}">${glyph(id)}</span><small>${APPS[id].name}</small></button>`).join('')}</div></div>
      <div class="sf-bar"><button type="button" class="ios-back" data-home>‹</button><span class="sf-url">${UI.lock}nkstudios.ch</span><button type="button" class="sf-copy" data-copy aria-label="${tr('phone.copyLink')}">${UI.link}</button></div></div>`,
  clock: () => `${navBar(tr('phone.clock'), { dark: true })}<div class="ios-scroll ck"><div class="ck-now"><b class="ck-t"></b><span>${tr('phone.zurich')}</span></div><h2>${tr('phone.stopwatch')}</h2><div class="ck-sw"></div></div>`,
  settings: () => `${navBar(tr('phone.settings'), { big: true })}
    <div class="ios-scroll st"><h1 class="ios-large">${tr('phone.settings')}</h1>
      <div class="ios-group"><div class="st-row"><span id="ios-dk">${tr('phone.darkMode')}</span><label class="ios-switch"><input type="checkbox" role="switch" aria-labelledby="ios-dk" data-dark><i></i></label></div></div>
      <p class="st-h">${tr('phone.language')}</p>
      <div class="ios-group st-langs" role="radiogroup" aria-label="${tr('phone.language')}">${LIVE.map((l) => `<button type="button" class="st-row" role="radio" aria-checked="${l === lang}" data-lang="${l}" lang="${l}"><span>${nameOf(l)}</span><b aria-hidden="true">${l === lang ? '✓' : ''}</b></button>`).join('')}</div>
      <p class="ios-sub st-note">${tr('phone.languageNote')}</p>
      <p class="st-h">${tr('phone.wall')}</p>
      <div class="ios-group st-walls">${WALLS.map((w) => `<button type="button" data-wall="${w.id}" aria-pressed="false"><i style="background:${wallCss(w)}"></i><small>${w.name}</small></button>`).join('')}</div>
      <p class="st-h">${tr('phone.infoHead')}</p>
      <div class="ios-group">${tr('phone.info').map(([k, v]) => `<div class="st-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>
      <p class="ios-sub">${tr('phone.madeIn')}</p></div>`,
};

export function createFakeIos(camera, phone, { onPet, snapshot, onInteract, quest, hopeInShot, onHopePhoto, lamp } = {}) {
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
    <div class="ios-status"><span class="ios-time"></span><span class="ios-sys">${STATUS}</span></div>
    <div class="ios-edge" aria-hidden="true"></div>
    <button type="button" class="ios-island"></button>
    <section class="ios-home" tabindex="-1" aria-label="${tr('phone.home')}">
      <div class="ios-pages">
        <div class="ios-page">
          <button type="button" class="wd wd-clock" data-app="clock" aria-label="${tr('phone.clockZurich')}"><svg viewBox="-50 -50 100 100" class="wd-face">
            ${Array.from({ length: 12 }, (_, i) => `<text transform="rotate(${i * 30}) translate(0 -38) rotate(${-i * 30})" text-anchor="middle" dominant-baseline="central">${i || 12}</text>`).join('')}
            <line class="h" y2="-22"/><line class="m" y2="-33"/><line class="s" y1="8" y2="-36"/><circle r="2.6"/></svg><small>${tr('phone.zurichCaps')}</small></button>
          <button type="button" class="wd wd-reel" data-app="reels" style="background-image:url(${BASE}${widgetReel.poster})"><span class="wd-tag">NK REELS</span><b>${esc(widgetReel.title)}</b><small>${esc(widgetReel.tag)}</small></button>
          <span class="wd-lbl">${tr('phone.clock')}</span><span class="wd-lbl">NK Reels</span>
          <div class="ios-grid">${PAGE1.map((id) => icon(id)).join('')}</div>
        </div>
        <div class="ios-page">
          <button type="button" class="wd wd-wide wd-cat" data-app="cat"><span class="wd-cat-pic">🐈</span><div><span class="wd-tag">HOPE</span><b>${esc(CAT.breed)}</b><small class="wd-cat-n">${tr('phone.petOnDesk')}</small></div></button>
          <span class="wd-lbl wide">Hope</span>
          <button type="button" class="wd wd-wx" data-app="weather"><small>${tr('phone.zurich')}</small><b class="wd-wx-t">–°</b><span class="wd-wx-d"></span></button>
          <button type="button" class="wd wd-now" data-app="github"><span class="wd-tag">${tr('phone.inWork')}</span><b>Desk Portfolio</b><small>${tr('phone.due')}${daysLeft() > 0 ? `<br>${tr('phone.daysLeft', { n: daysLeft() })}` : ''}</small></button>
          <span class="wd-lbl">${tr('phone.weather')}</span><span class="wd-lbl">${tr('phone.project')}</span>
          <div class="ios-grid">${PAGE2.map((id) => icon(id)).join('')}</div>
        </div>
      </div>
      <div class="ios-dots"><i class="on"></i><i></i></div>
      <nav class="ios-dock">${DOCK.map((id) => icon(id, false)).join('')}</nav>
    </section>
    <section class="ios-lock" tabindex="-1" aria-label="${tr('phone.lock')}">
      <div class="ios-lock-top"><svg class="ios-padlock" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="currentColor"/><path class="shackle" d="M8 10.5V8a4 4 0 0 1 8 0v2.5" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>
        <p class="ios-date"></p><p class="ios-clock"></p></div>
      <div class="ios-notifs">
        <button type="button" class="ios-notif ios-qnotif" data-unlock-to="messages" data-thread="quest" hidden><span class="ios-sq" style="background:${APPS.messages.bg}">${glyph('messages')}</span>
          <span><b>${esc(QUEST_TEXT.sender)}</b><small>${tr('phone.now')}</small><em></em></span></button>
        <button type="button" class="ios-notif" data-unlock-to="messages" data-thread="nils"><span class="ios-sq" style="background:${APPS.messages.bg}">${glyph('messages')}</span>
          <span><b>${tr('phone.bot')}</b><small>${tr('phone.now')}</small><em>${tr('phone.hello')}</em></span></button>
      </div>
      <div class="ios-lock-btns"><button type="button" data-lamp aria-label="${tr('phone.lamp')}">${UI.lamp}</button><button type="button" data-unlock-to="camera" aria-label="${tr('phone.camera')}">${UI.camera}</button></div>
      <button type="button" class="ios-unlock-hint" data-unlock><span class="chev">⌃</span>${tr('phone.unlock')}</button>
    </section>
    <button type="button" class="ios-banner" data-thread="quest" aria-label="${tr('phone.openNew')}" hidden><span class="ios-sq" style="background:${APPS.messages.bg}">${glyph('messages')}</span>
      <span><b>${esc(QUEST_TEXT.sender)}</b><small>${tr('phone.now')}</small><em></em></span></button>
    <button type="button" class="ios-homebar" aria-label="${tr('phone.toHome')}"></button>
    <div class="ios-touch" aria-hidden="true"></div>`;
  document.body.append(root);

  const $ = (s) => root.querySelector(s);
  const lock = $('.ios-lock');
  const home = $('.ios-home');
  let appEl = null; // jede App bekommt ihre eigene Fläche, damit eine schliessen kann, während die nächste aufgeht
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
  const fmtTime = new Intl.DateTimeFormat(locale, { ...tz, hour: '2-digit', minute: '2-digit', hour12: false });
  const fmtDate = new Intl.DateTimeFormat(locale, { ...tz, weekday: 'long', day: 'numeric', month: 'long' });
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
    const big = root.querySelector('.ck-t');
    if (big) big.textContent = t;
  }
  tickClock();
  setInterval(tickClock, 1000);

  // ---------- Gesten, Meldungen, Schalter ----------
  const local = (e) => (Hm ? unproject(Hm, e.clientX, e.clientY) : [e.offsetX, e.offsetY]);
  const pan = createPan(root, local);
  root.addEventListener('dragstart', (e) => e.preventDefault()); // sonst zieht der Browser Bilder weg statt zu wischen
  const haptic = () => { if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(8); }; // Android; vor der ersten Eingabe verboten
  const home0 = $('.ios-home');
  let viewer = null; // offener Fotobetrachter der aktuellen App
  const island = createIsland(root, { onTap: (id) => (id === 'quest' ? openApp('messages', 'quest') : openApp('clock')) });
  const watch = createStopwatch(island);
  const toast = (text, icon) => island.say(text, icon);
  let dark = false;
  function setDark(on) {
    dark = on;
    root.classList.toggle('dark', on);
    const box = appEl?.querySelector('[data-dark]');
    if (box) box.checked = on;
  }
  let wall = WALLS[0];
  function setWall(id) {
    wall = WALLS.find((w) => w.id === id) ?? WALLS[0];
    root.style.setProperty('--wall', wallCss(wall));
    phone.userData.setWall?.(wall); // Canvas auf dem Tisch gleich
    root.querySelectorAll('[data-wall]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.wall === wall.id)));
  }
  setWall(wall.id);
  const cc = createControls(root, {
    lamp: { get: () => !!lamp?.get(), toggle: () => lamp?.toggle() },
    dark: { get: () => dark, toggle: () => setDark(!dark) },
    weather: () => weather,
    haptic,
    onCamera: () => openApp('camera'),
    onWeather: () => openApp('weather'),
    onLock: () => lockNow(),
  });
  // Die Lampe hat drei Schalter (Sperrbildschirm, Kontrollzentrum, Tisch): alle zeigen den echten Zustand
  let lampSeen = null;
  function syncLamp() {
    const on = !!lamp?.get();
    if (on === lampSeen) return;
    lampSeen = on;
    $('[data-lamp]').setAttribute('aria-pressed', String(on));
    cc.sync();
  }

  // ---------- Sperrbildschirm und Mitteilungszentrale ----------
  // Dieselbe Fläche: gesperrt = Sperrbildschirm; entsperrt von oben heruntergezogen = Mitteilungen (cover).
  let cover = false;
  let lockY = 0; // 0 = unten (sichtbar), -H = weg
  let appP = 0; // 0 = Symbol, 1 = App füllt den Bildschirm
  function renderHome() {
    const k = locked || lockSpring?.moving ? clamp(-lockY / H) : 1; // beim Entsperren kommt der Home-Bildschirm nach vorn
    const r = cover || covering ? 1 : k;
    home.style.transform = r > 0.999 && appP < 0.001 ? '' : `scale(${(0.86 + 0.14 * r) * (1 - 0.1 * appP)})`;
    home.style.opacity = appP > 0.99 ? 0 : (0.2 + 0.8 * r) * (1 - 0.65 * appP);
  }
  // Was beim Schieben unter Insel und Statusleiste gerät, blendet vorher aus
  const lockBits = [...root.querySelectorAll('.ios-padlock, .ios-date, .ios-clock, .ios-notif, .ios-lock-btns')];
  const topOf = (el) => (el.matches('.ios-notif') ? el.parentElement.offsetTop : 0) + (el.offsetTop ?? el.parentElement.offsetTop);
  function fadeTop(y) {
    const tops = y ? lockBits.map(topOf) : null; // zuerst alles messen, dann schreiben
    lockBits.forEach((el, i) => {
      const o = tops ? clamp((tops[i] + y - Math.min(92, tops[i]) + 40) / 40) : 1;
      el.style.opacity = o < 0.999 ? o : '';
    });
  }
  let covering = false; // wird gerade als Mitteilungszentrale bewegt
  let lockSpring = null;
  lockSpring = createSpring({ y: 0 }, ({ y }) => {
    lockY = y;
    lock.style.transform = y ? `translateY(${y}px)` : '';
    fadeTop(y);
    renderHome();
  }, { response: 0.44, damping: 0.9 });
  function inertness() {
    const over = locked || cover;
    home.inert = over || !!current || cc.open;
    if (appEl) appEl.inert = over || cc.open;
    lock.inert = !over;
    homebar.inert = cc.open || (!over && !current); // Kontrollzentrum offen: Wischen und Tippen am Balken gehen dorthin
    root.classList.toggle('covered', over);
    holdFocus();
  }
  // Tastatur bleibt im Handy: verschwindet das Element mit dem Fokus, übernimmt die sichtbare Fläche
  let handsOff = false; // entsperrt sich von selbst: Pfeile wechseln weiter das Objekt auf dem Tisch
  function holdFocus(el) {
    if (!wasActive || handsOff) return;
    const box = el ?? (cc.open ? cc.el : locked || cover ? lock : appEl ?? home);
    const at = document.activeElement;
    if ((at === document.body || root.contains(at)) && !box.contains(at)) box.focus({ preventScroll: true });
  }
  const homebar = $('.ios-homebar');
  function unlock(to, vy = 0) {
    if (!locked) return;
    locked = false;
    unlockedOnce = true;
    haptic();
    root.classList.remove('locked', 'first');
    if (!questLive()) island.say('', UI.open, { color: '#fff', ms: 900 }); // Schloss springt auf
    lockSpring.to({ y: -H }, { velocity: { y: Math.min(vy, -300) }, damping: 1, done: () => { if (!locked && !cover) lock.hidden = true; } });
    inertness();
    setTimeout(() => {
      if (locked) return;
      if (to) openApp(to, nextView);
      showBanner();
    }, reduced() ? 0 : 260);
  }
  function relock() {
    pan.cancel();
    locked = true;
    cover = covering = false;
    root.classList.add('locked');
    root.classList.remove('cover');
    lock.hidden = false;
    closeApp(true);
    cc.close();
    hideBanner();
    setPage(0, true);
    lockSpring.set({ y: 0 });
    root.classList.toggle('first', !unlockedOnce);
    inertness();
  }
  // Sperren aus dem Kontrollzentrum: der Sperrbildschirm fällt von oben zu
  function lockNow() {
    locked = true;
    cover = false;
    root.classList.add('locked');
    root.classList.remove('cover');
    lock.hidden = false;
    lockSpring.set({ y: -H });
    lockSpring.to({ y: 0 }, { damping: 0.95, done: () => { if (locked) { closeApp(true); setPage(0, true); } } });
    hideBanner();
    inertness();
  }
  function setCover(on, vy = 0) {
    cover = on;
    covering = true;
    if (on) hideBanner();
    lockSpring.to({ y: on ? 0 : -H }, { velocity: { y: vy }, damping: on ? 0.85 : 1, done: () => { covering = false; if (!cover && !locked) { lock.hidden = true; root.classList.remove('cover'); } } });
    inertness();
  }
  root.classList.add('first', 'locked');
  // nach oben ziehen (Maus oder Finger); Klick/Enter auf den Hinweis entsperrt auch
  const lockPull = {
    axis: 'y',
    start: () => ((locked || cover) ? { y: lockSpring.state.y } : false),
    move: (dx, dy, c) => { const y = c.y + dy; lockSpring.set({ y: y > 0 ? rubber(y) * 0.12 : y }); },
    end: ({ dy, vy }) => {
      const go = dy < -H * 0.22 ? vy < 250 : vy < -450;
      if (cover) return setCover(!go, vy);
      if (go) unlock(null, vy);
      else lockSpring.to({ y: 0 }, { velocity: { y: vy }, damping: 0.72 });
    },
  };
  pan(lock, lockPull);
  // Statusleiste herunterziehen: links Mitteilungen, rechts Kontrollzentrum. Tippen links = nach oben scrollen.
  const edge = $('.ios-edge');
  const edgePull = {
    axis: 'y',
    start: (e, p) => (cc.open ? false : { cc: p[0] > W / 2, b: cc.p }),
    can: (dx, dy, c) => dy > 0 && (c.cc || (!locked && !cover)),
    move(dx, dy, c) {
      if (c.cc) return cc.drag(Math.max(0, dy), c.b);
      lock.hidden = false;
      covering = true;
      root.classList.add('cover');
      lockSpring.set({ y: Math.min(0, -H + Math.max(0, dy) + 30) });
    },
    end({ dy, vy }, c) {
      if (c.cc) { cc.to(vy > 300 || (dy > 90 && vy > -200), vy); return inertness(); }
      setCover(vy > 400 || (dy > H * 0.3 && vy > -200), vy);
    },
  };
  pan(edge, edgePull);
  pan($('.ios-island'), edgePull); // die Insel liegt über dem Streifen
  edge.addEventListener('click', (e) => {
    if (cc.open || cover) return;
    if (local(e)[0] > W / 2) { cc.to(true); return inertness(); }
    const box = [...(appEl?.querySelectorAll('.ios-scroll, .chat-log') ?? [])].find((b) => b.scrollTop > 4 && !b.closest('[inert]'));
    if (box) scroller.toTop(box);
    else if (!locked) { lock.hidden = false; lockSpring.set({ y: -H }); root.classList.add('cover'); setCover(true); }
  });
  // Kontrollzentrum hochschieben = schliessen; Helligkeit folgt dem Finger
  pan(cc.slider, { axis: 'y', start: () => ({ b: cc.bright }), move: (dx, dy, c) => cc.setBright(c.b - dy / 156) });
  pan(cc.el, { axis: 'y', start: () => (cc.open ? { b: cc.p } : false), move: (dx, dy, c) => cc.drag(dy, c.b), end: ({ dy, vy }) => { cc.to(!(vy < -300 || dy < -70), vy); inertness(); } });
  cc.el.addEventListener('click', () => setTimeout(inertness, 0));

  // ---------- Home: zwei Seiten, wischen ----------
  const dots = [...root.querySelectorAll('.ios-dots i')];
  const pageSpring = createSpring({ x: 0 }, ({ x }) => {
    pages.style.transform = `translateX(${x}px)`;
    dots.forEach((d, k) => { d.style.opacity = 0.4 + 0.6 * clamp(1 - Math.abs(-x / W - k)); });
  }, { response: 0.42, damping: 0.88 });
  function setPage(i, instant, vx = 0) {
    page = clamp(i, 0, 1);
    if (instant) pageSpring.set({ x: -page * W });
    else pageSpring.to({ x: -page * W }, { velocity: { x: vx } });
    root.querySelectorAll('.ios-page').forEach((p, k) => { p.inert = k !== page; });
  }
  setPage(0, true);
  pan(home, {
    axis: 'x',
    start: () => (current ? false : { x: pageSpring.state.x }),
    move: (dx, dy, c) => {
      const x = c.x + dx;
      pageSpring.set({ x: x > 0 ? rubber(x, W) * 0.7 : x < -W ? -W + rubber(x + W, W) * 0.7 : x });
    },
    end: ({ dx, vx }) => setPage(vx < -350 || (dx < -W * 0.3 && vx < 200) ? page + 1 : vx > 350 || (dx > W * 0.3 && vx > -200) ? page - 1 : page, false, vx),
  });
  root.querySelector('.ios-dots').addEventListener('click', () => setPage(1 - page));

  // ---------- Apps öffnen/schliessen ----------
  // Die App-Fläche ist immer 390 × 844 und wird skaliert und beschnitten, bis sie genau auf dem Symbol
  // (oder Widget) liegt. rect = { x, y, w, h } in Punkten; eine Kopie des Symbols blendet am Anfang darüber.
  const FULL = { x: 0, y: 0, w: W, h: H };
  function rectOf(el) {
    if (!el) return null;
    const r = { x: 0, y: 0, w: el.offsetWidth, h: el.offsetHeight };
    for (let n = el; n && n !== root; n = n.offsetParent) {
      r.x += n.offsetLeft;
      r.y += n.offsetTop;
      if (n === pages) r.x += pageSpring.state.x;
    }
    for (let n = el.parentElement; n && n !== root; n = n.parentElement) r.y -= n.scrollTop;
    return r;
  }
  const iconFor = (id) => home.querySelector(`.ios-dock [data-app=${id}] .ios-sq`) ?? home.querySelector(`.ios-icon[data-app=${id}] .ios-sq`);
  // Symbol, in das die App zurückkehrt; liegt es auf der anderen Seite, blättert Home unbemerkt dorthin
  function landing(app) {
    const pg = app.src?.closest('.ios-page');
    if (pg) setPage([...pages.children].indexOf(pg), true);
    return rectOf(app.src);
  }
  function makeApp(id, src) {
    const el = document.createElement('section');
    el.className = `ios-app app-${id}`;
    el.tabIndex = -1;
    el.setAttribute('aria-label', APPS[id].name);
    const app = { id, el, src, slide: false, r0: 14 };
    app.spring = createSpring({ ...FULL }, (r) => {
      const st = el.style;
      if (r.w === W && !r.x && !r.y && r.h === H) { st.transform = st.clipPath = ''; app.ghost?.remove(); app.ghost = null; if (!app.slide && appEl === el) { appP = 1; renderHome(); } return; }
      const s = Math.max(0.02, r.w / W);
      st.transform = `translate(${r.x}px, ${r.y}px) scale(${s})`;
      if (app.slide) return;
      const w0 = app.from?.w ?? 62;
      const p = clamp((r.w - w0) / (W - w0));
      const vh = clamp(r.h / s, 1, H);
      st.clipPath = `inset(0 0 ${H - vh}px 0 round ${(app.r0 + (54 - app.r0) * p) / s}px)`;
      if (app.ghost) app.ghost.style.opacity = clamp(1 - (p - 0.02) / 0.3);
      if (appEl === el || !appEl) { appP = p; renderHome(); }
    }, { response: 0.46, damping: 0.86 });
    return app;
  }
  function addGhost(app) {
    if (app.ghost || !app.src) return;
    const g = app.src.cloneNode(true);
    g.className += ' ios-ghost';
    g.style.opacity = 0;
    g.style.visibility = '';
    g.setAttribute('aria-hidden', 'true');
    g.inert = true;
    g.removeAttribute('data-app');
    g.style.width = `${app.src.offsetWidth}px`;
    g.style.height = `${app.src.offsetHeight}px`;
    g.style.setProperty('--z', W / app.src.offsetWidth);
    app.el.append(g);
    app.ghost = g;
  }
  let app = null; // { id, el, src, spring } der offenen App
  const leaving = new Set(); // Apps, die gerade noch wegfliegen
  function drop(a) {
    leaving.delete(a);
    a.spring.set({});
    if (a.src) a.src.style.visibility = '';
    a.el.remove();
    if (!appEl && !leaving.size) { appP = 0; renderHome(); }
  }
  function openApp(id, view, { from, slide = 1 } = {}) {
    if (!APP_VIEWS[id]) return;
    if (locked) { nextView = view ?? null; return unlock(id); }
    if (cover) setCover(false);
    if (cc.open) cc.to(false);
    nextView = null;
    if (id !== 'camera') camFor = null;
    if (id === current) { inertness(); return id === 'messages' ? setView(view ?? mview) : undefined; }
    const prev = app;
    if (prev) { leaveApp(); prev.src && (prev.src.style.visibility = ''); }
    const again = [...leaving].find((a) => a.id === id && a !== prev); // schliesst gerade: von dort weiter
    const start = again && { ...again.spring.state };
    for (const a of leaving) if (a !== prev) drop(a);
    current = id;
    app = makeApp(id, prev ? iconFor(id) : from ?? iconFor(id));
    appEl = app.el;
    // Nachrichten bleiben bestehen (halb geschriebene Unterhaltung geht nicht verloren)
    const keep = id === 'messages' && msgsNode;
    if (keep) appEl.replaceChildren(msgsNode);
    else appEl.innerHTML = APP_VIEWS[id]();
    homebar.before(appEl);
    root.classList.add('in-app');
    root.classList.toggle('dark-status', ['reels', 'insta', 'github', 'camera', 'weather', 'clock'].includes(id));
    if (id === 'messages' && !keep) msgsNode = appEl.querySelector('.ios-msgs');
    if (!keep) MOUNT[id]?.(appEl);
    if (id === 'messages') setView(view ?? (qUnread() ? 'list' : mview), true);
    if (prev) { // von App zu App: die neue schiebt sich von der Seite darüber
      app.slide = true;
      const a = app;
      appP = 1;
      renderHome();
      a.spring.set({ x: slide * W });
      a.spring.to({ x: 0 }, { response: 0.4, damping: 0.95, done: () => { a.slide = false; drop(prev); a.spring.set({ ...FULL }); } });
    } else {
      app.from = landing(app);
      app.r0 = app.src?.classList.contains('wd') ? 22 : 14;
      addGhost(app);
      app.spring.set(start ?? app.from ?? { x: W * 0.4, y: H * 0.4, w: 78, h: 78 });
      if (app.src) app.src.style.visibility = 'hidden';
      app.spring.to(FULL);
    }
    if (!appEl.contains(document.activeElement)) appEl.focus({ preventScroll: true });
    inertness();
  }
  // Aufräumen, sobald eine App nicht mehr die aktive ist (die Fläche selbst fliegt noch weg)
  function leaveApp() {
    if (current === 'reels') stopReels();
    viewer = null;
    if (appEl.contains(document.activeElement)) document.activeElement.blur();
    appEl.inert = true;
    leaving.add(app);
  }
  function closeApp(instant, velocity = {}) {
    if (instant) for (const a of leaving) drop(a);
    if (!current) return;
    const a = app;
    leaveApp();
    current = null;
    app = null;
    appEl = null;
    camFor = null;
    root.classList.remove('dark-status', 'in-app');
    inertness();
    if (instant) return drop(a);
    if (a.slide) { a.slide = false; for (const o of leaving) if (o !== a) drop(o); }
    a.src ??= iconFor(a.id);
    a.from = landing(a);
    a.r0 = a.src.classList.contains('wd') ? 22 : 14;
    a.src.style.visibility = 'hidden';
    holdFocus(a.src.closest('button:not(.wd)') ?? home); // Widgets sind beim Zufliegen unsichtbar, dort Home
    addGhost(a);
    a.spring.to(a.from, { velocity, response: 0.42, damping: 0.84, done: () => drop(a) });
  }
  // Mitten im Wechsel von App zu App gepackt: die neue bleibt am Finger, die alte dahinter blendet aus
  function grabSlide(a) {
    const { x } = a.spring.state;
    a.slide = false;
    a.spring.set({});
    for (const o of leaving) {
      o.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' }).onfinish = () => { if (leaving.has(o)) drop(o); };
    }
    return x;
  }
  // Home-Balken: gesperrt = entsperren, sonst folgt die App dem Finger und fliegt ins Symbol (oder zurück)
  pan(homebar, {
    axis: 'xy',
    start: () => (locked || cover ? lockPull.start() : current ? { x: 0 } : false),
    can: (dx, dy) => (locked || cover ? dy < 0 : true),
    move(dx, dy, c) {
      if (locked || cover) return lockPull.move(dx, dy, c);
      if (!app) return;
      if (app.slide) c.x = grabSlide(app);
      if (!app.src) app.src = iconFor(app.id);
      const up = Math.max(0, -dy);
      const s = Math.max(0.3, 1 - up / (H * 0.8));
      const w = W * s;
      const h = H * s;
      app.src.style.visibility = 'hidden';
      app.spring.set({ x: (W - w) / 2 + dx * (up > 4 ? 0.9 : 0.35) + c.x * clamp(1 - up / 160), y: up ? H - up - h : rubber(dy) * 0.3, w, h });
    },
    end({ dx, dy, vx, vy }) {
      if (locked || cover) return lockPull.end({ dy: dy * 1.5, vy });
      if (!app) return;
      if (vy < -350 || (dy < -90 && vy < 150)) closeApp(false, { x: vx, y: vy });
      else app.spring.to(FULL, { velocity: { x: vx, y: vy } });
    },
  });

  // Druckzustand wie auf dem Gerät: sofort beim Aufsetzen, weg sobald gewischt wird (createPan)
  root.addEventListener('pointerdown', (e) => {
    onInteract?.();
    const b = e.target.closest('button, .nt label');
    if (!b || b.disabled) return;
    b.classList.add('press');
    const off = () => { b.classList.remove('press'); removeEventListener('pointerup', off); removeEventListener('pointercancel', off); };
    addEventListener('pointerup', off);
    addEventListener('pointercancel', off);
  });
  root.addEventListener('click', (e) => {
    const t = e.target;
    const u = t.closest('[data-unlock-to]');
    if (u && (locked || cover)) {
      if (cover) { const th = u.dataset.thread; return openApp(u.dataset.unlockTo, th); }
      nextView = u.dataset.thread ?? null;
      return unlock(u.dataset.unlockTo);
    }
    if (t.closest('[data-lamp]')) { haptic(); lamp?.toggle(); return; }
    if (t.closest('[data-unlock]')) return cover ? setCover(false) : unlock();
    if (t.closest('.ios-banner')) { hideBanner(); return openApp('messages', 'quest'); }
    if (t.closest('.ios-homebar')) return locked ? unlock() : cover ? setCover(false) : current ? closeApp() : undefined;
    if (t.closest('[data-home]')) return closeApp();
    if (t.closest('[data-again]')) return chat.open();
    if (t.closest('[data-copy]')) {
      navigator.clipboard?.writeText('https://nkstudios.ch').then(() => toast(tr('phone.copied'), UI.link), () => toast(tr('phone.copyNo'), UI.link));
      return;
    }
    const la = t.closest('[data-lang]');
    if (la) return la.dataset.lang !== lang ? switchLang(la.dataset.lang) : undefined; // lädt die Seite neu
    const mv = t.closest('[data-mview]');
    if (mv) return openApp('messages', mv.dataset.mview, { slide: -1 });
    if (t.closest('[data-qcam]')) { if (qBusy || !photoOpen()) return; camFor = 'quest'; return openApp('camera'); }
    // Symbol im Dock/Home = Liste der Unterhaltungen, «Nachricht»-Knöpfe in Apps = direkt zu Nils
    const a = t.closest('[data-app], [data-open]');
    if (a) { camFor = null; openApp(a.dataset.app ?? a.dataset.open, a.dataset.open === 'messages' ? 'nils' : undefined, { from: a.classList.contains('wd') ? a : a.querySelector('.ios-sq') }); }
  });
  root.addEventListener('keydown', (e) => {
    const eat = () => { e.preventDefault(); e.stopPropagation(); }; // sonst wechselt der Pfeil auch das Objekt auf dem Tisch
    if (locked && e.target.closest('.ios-lock') && !cc.open) {
      if (e.key === 'ArrowUp') { eat(); unlock(); }
      return;
    }
    if (e.key === 'Escape' && (cc.open || cover || viewer?.open)) {
      eat();
      if (cc.open) cc.to(false); else if (cover) setCover(false); else viewer.close();
      return inertness();
    }
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!d || e.target.closest('textarea, input')) return;
    if (viewer?.open) { eat(); if (!cc.open && !cover) viewer.step(d); } else if (!locked && !current && !cc.open && !cover && (e.repeat || page + d === clamp(page + d, 0, 1))) { eat(); setPage(page + d); } // am Rand geht es zum nächsten Objekt
  });

  // ---------- Verdrahtung je App ----------
  let reelObs = null;
  let reelTimers = [];
  const clearReelTimers = () => { reelTimers.forEach(clearTimeout); reelTimers = []; };
  function stopReels() {
    clearReelTimers();
    reelObs?.disconnect();
    reelObs = null;
    appEl.querySelectorAll('video').forEach((vd) => { vd.pause(); vd.removeAttribute('src'); vd.load(); });
  }
  // Kacheln öffnen den Fotobetrachter, der aus der Kachel wächst
  function gallery(el, back, list, key) {
    const cell = (i) => el.querySelector(`[data-${key}="${i}"]`);
    const scroll = el.querySelector('.ios-scroll');
    const v = createViewer(el, {
      pan,
      back,
      rectOf,
      onChange(i) { // Kachel des aktuellen Bildes sichtbar halten, dorthin fliegt es beim Schliessen
        const c = cell(i);
        if (!c || !viewer?.open) return;
        const r = rectOf(c);
        if (r.y < 110) scroll.scrollTop += r.y - 130; else if (r.y + r.h > H - 30) scroll.scrollTop += r.y + r.h - H + 50;
      },
    });
    viewer = v;
    el.addEventListener('ios-view', (e) => { scroll.inert = e.detail; el.querySelector('.ios-nav').inert = e.detail; el.classList.toggle('viewing', e.detail); });
    el.addEventListener('click', (e) => { const b = e.target.closest(`[data-${key}]`); if (b) v.show(list, Number(b.dataset[key]), cell); });
  }
  const MOUNT = {
    messages(el) {
      chat = createChat(el.querySelector('[data-pane=nils]'), { isOpen: () => current === 'messages' && mview === 'nils' && root.classList.contains('on') });
      chat.open();
      // Wischen vom linken Rand schiebt die Unterhaltung zur Liste zurück
      pan(el.querySelector('.ios-msgs'), {
        axis: 'x',
        start: (e, p) => (mview !== 'list' && p[0] < 44 ? {} : false),
        can: (dx) => dx > 0,
        move: (dx) => paneSpring.set({ m: clamp(1 - dx / W) }),
        end: ({ dx, vx }) => setView(vx > 350 || (dx > W * 0.35 && vx > -200) ? 'list' : mview, false, vx),
      });
      for (const k of ['nils', 'quest']) pane(k).style.transform = 'translateX(100%)';
      // wird der Verlauf niedriger (Feld wächst, Knopf erscheint), bleibt die letzte Nachricht sichtbar
      const keep = new ResizeObserver((list) => list.forEach(({ target }) => { target.scrollTop = target.scrollHeight; }));
      el.querySelectorAll('.chat-log').forEach((l) => keep.observe(l));
      renderThread();
    },
    reels(el) {
      const box = el.querySelector('.ios-reels');
      const count = el.querySelector('.reel-count');
      let muted = true;
      const reels = [...box.querySelectorAll('.reel')];
      // Welche Reels dieser Browser geliked hat; die Anzahl kommt aus der Datenbank
      const KEY = 'nk-reel-likes';
      let liked = new Set();
      try { liked = new Set(JSON.parse(localStorage.getItem(KEY)) ?? []); } catch { /* kein Speicher */ }
      const counts = {};
      const paint = (i) => {
        const { id } = REELS[i];
        const b = reels[i].querySelector('[data-like]');
        b.classList.toggle('on', liked.has(id));
        b.setAttribute('aria-pressed', String(liked.has(id)));
        b.querySelector('[data-likes]').textContent = counts[id] ? counts[id].toLocaleString('de-CH') : '';
      };
      const tip = el.querySelector('.reel-tip');
      tip.hidden = liked.size > 0;
      reels.forEach((_, i) => paint(i));
      const busy = new Set();
      getReelLikes().then((all) => {
        if (all) REELS.forEach(({ id }, i) => { if (!busy.has(id) && counts[id] == null) { counts[id] = all[id]; paint(i); } });
      });
      async function setLike(i, on) {
        const { id } = REELS[i];
        if (liked.has(id) === on || busy.has(id)) return;
        busy.add(id);
        const before = counts[id];
        if (on) liked.add(id); else liked.delete(id);
        if (before != null) counts[id] = Math.max(before + (on ? 1 : -1), 0);
        tip.hidden = true;
        haptic();
        paint(i);
        const n = await likeReel(id, on);
        busy.delete(id);
        if (n == null) { // nicht gespeichert: zurück auf den alten Stand, sonst stimmt der Zähler später nicht
          if (on) liked.delete(id); else liked.add(id);
          counts[id] = before;
        } else counts[id] = n;
        try { localStorage.setItem(KEY, JSON.stringify([...liked])); } catch { /* kein Speicher */ }
        paint(i);
      }
      // Kommentare tauchen nacheinander auf, höchstens zwei gleichzeitig
      let active = -1;
      function playComments(i) {
        if (i === active) return;
        active = i;
        clearReelTimers();
        el.querySelectorAll('.reel-feed').forEach((f) => f.replaceChildren());
        const feed = reels[i].querySelector('.reel-feed');
        REELS[i].comments.forEach(([who, text], n) => reelTimers.push(setTimeout(() => {
          const c = document.createElement('p');
          c.innerHTML = `<b>${esc(who)}</b> ${esc(text)}`;
          feed.append(c);
          while (feed.children.length > 2) feed.firstChild.remove();
        }, 1500 + n * 2800)));
      }
      function toggleSound() {
        muted = !muted;
        box.querySelectorAll('video').forEach((vd) => { vd.muted = muted; });
        box.querySelectorAll('[data-sound]').forEach((b) => b.classList.toggle('on', !muted));
      }
      reelObs = new IntersectionObserver((entries) => {
        for (const en of entries) {
          const vd = en.target.querySelector('video');
          if (en.isIntersecting && en.intersectionRatio > 0.6) {
            count.textContent = `${Number(en.target.dataset.i) + 1} / ${REELS.length}`;
            playComments(Number(en.target.dataset.i));
            if (vd) {
              if (!vd.src) vd.src = vd.dataset.src; // erst laden, wenn sichtbar
              vd.muted = muted;
              vd.play().catch(() => {});
            }
          } else if (vd) vd.pause();
        }
      }, { root: box, threshold: [0, 0.6, 1] });
      box.querySelectorAll('.reel').forEach((r) => reelObs.observe(r));
      // Ziehen (Finger und Maus) folgt 1:1, danach federt das nächste Reel ein
      const last = (REELS.length - 1) * H;
      const glide = createSpring({ y: 0 }, ({ y }) => {
        box.scrollTop = clamp(y, 0, last);
        const over = y < 0 ? -y : y > last ? last - y : 0;
        box.style.transform = over ? `translateY(${over}px)` : '';
      }, { response: 0.4, damping: 0.95 });
      const go = (i, vy = 0) => {
        box.style.scrollSnapType = 'none';
        if (!glide.moving) glide.set({ y: box.scrollTop });
        glide.to({ y: clamp(i, 0, REELS.length - 1) * H }, { velocity: { y: -vy }, done: () => { box.style.scrollSnapType = ''; } });
      };
      pan(box, {
        axis: 'y',
        start: () => ({ y: glide.moving ? glide.state.y : box.scrollTop, i: Math.round(box.scrollTop / H) }),
        move: (dx, dy, c) => {
          box.style.scrollSnapType = 'none';
          const y = c.y - dy;
          glide.set({ y: y < 0 ? rubber(y) * 0.6 : y > last ? last + rubber(y - last) * 0.6 : y });
        },
        end: ({ dy, vy }, c) => go(c.i + (vy < -350 || (dy < -H * 0.22 && vy < 200) ? 1 : vy > 350 || (dy > H * 0.22 && vy > -200) ? -1 : 0), vy),
      });
      box.addEventListener('wheel', () => { if (glide.moving) { glide.set({ y: box.scrollTop }); box.style.scrollSnapType = ''; } }, { passive: true });
      box.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); go(Math.round((glide.moving ? glide.state.y : box.scrollTop) / H) + (e.key === 'ArrowDown' ? 1 : -1)); }
      });
      let single = 0;
      box.addEventListener('click', (e) => {
        const reel = e.target.closest('.reel');
        if (!reel) return;
        const i = Number(reel.dataset.i);
        if (e.target.closest('[data-like]')) return void setLike(i, !liked.has(REELS[i].id));
        if (e.target.closest('[data-sound]')) return toggleSound();
        // Doppeltipp = Herz (nimmt nie zurück), einfacher Tipp = Ton an/aus
        const now = performance.now();
        if (now - (reel.lastTap ?? -1e4) < 320) {
          clearTimeout(single);
          setLike(i, true);
          const h = reel.querySelector('.reel-heart');
          h.classList.remove('pop');
          void h.offsetWidth;
          h.classList.add('pop');
        } else if (!REELS[i].silent) {
          single = setTimeout(() => { if (current === 'reels') toggleSound(); }, 330);
        }
        reel.lastTap = now;
      });
      box.focus({ preventScroll: true });
    },
    insta(el) { gallery(el, tr('phone.posts'), PROFILE.instagram.posts.map((src, i) => ({ src: BASE + src, alt: tr('phone.postN', { n: i + 1 }) })), 'post'); },
    photos(el) {
      gallery(el, tr('phone.photos'), [
        ...roll.map((src, i) => ({ src, alt: tr('phone.photoN', { n: i + 1 }) })),
        ...SKETCHES.map((src, i) => ({ src: BASE + src, alt: tr('phone.sketchN', { n: i + 1 }) })),
      ], 'photo');
    },
    notes(el) { el.addEventListener('change', (e) => { const i = e.target.dataset.todo; if (i) { TODO[i].done = e.target.checked; haptic(); } }); },
    clock(el) { el.querySelector('.ck-sw').innerHTML = watch.html; watch.mount(el); tickClock(); },
    weather(el) { renderWeather(el.querySelector('.wx')); },
    cat(el) {
      const n = el.querySelector('.cat-count');
      const msg = el.querySelector('.cat-msg');
      n.textContent = catCount == null ? '–' : num(catCount);
      getCatCount().then((c) => { if (c != null) { catCount = c; n.textContent = num(c); } });
      el.querySelector('.cat-pet').addEventListener('click', async () => {
        const r = await onPet?.();
        if (r === false) { msg.textContent = tr('phone.petBusy'); return; }
        msg.textContent = tr('phone.petDone');
        haptic();
        const hero = el.querySelector('.cat-hero');
        for (let k = 0; k < 5; k++) {
          const h = document.createElement('i');
          h.textContent = '🧡';
          h.style.cssText = `left:${30 + Math.random() * 40}%;animation-delay:${k * 90}ms;--dx:${(Math.random() - 0.5) * 90}px`;
          hero.append(h);
          setTimeout(() => h.remove(), 1700);
        }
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
      let shotHope = false; // true | 'eyes' (nur die Augen im Dunkeln) | false
      let shotYaw = 0;
      let shotLens; // Neigung und Zoom der Aufnahme
      // Quest: das Foto an Mira schicken (einzige Hauptaktion, erscheint erst nach dem Auslösen)
      sendBtn.addEventListener('click', () => {
        if (!url || qBusy || !photoOpen()) return;
        sendBtn.hidden = true;
        sendPhoto(url, shotHope, shotYaw, shotLens);
      });
      // Sucher: Blick auf den Schreibtisch (erst nach dem Öffnen, damit der Klick nicht wartet)
      let yaw = 0; // Schwenk des Suchers: Wischen nach rechts schaut nach links
      let pitch = 0;
      let zoom = 1;
      const lens = () => ({ pitch, zoom });
      const live = () => snapshot?.(yaw, lens()).then((u) => { if (u) shot.src = u; });
      requestAnimationFrame(() => requestAnimationFrame(live));
      let pending = false;
      // höchstens ~10 Bilder pro Sekunde: jedes Bild liest die GPU synchron aus
      const later = () => {
        if (pending || !el.isConnected) return;
        pending = true;
        setTimeout(() => live()?.finally(() => { pending = false; }), 100);
      };
      const aim = (y, p) => { yaw = clamp(y, -0.9, 0.9); pitch = clamp(p, -0.3, 0.3); el.querySelector('.cam-hint')?.remove(); };
      pan(view, {
        axis: 'xy',
        start: () => ({ yaw, pitch }),
        move: (dx, dy, c) => {
          aim(c.yaw + (dx * 0.004) / zoom, c.pitch + (dy * 0.003) / zoom);
          later();
        },
        end: () => setTimeout(live, 120), // am Ende scharf auf die letzte Lage
      });
      el.querySelector('.cam-zoom').addEventListener('click', (e) => {
        const b = e.target.closest('[data-zoom]');
        if (!b) return;
        zoom = Number(b.dataset.zoom);
        el.querySelectorAll('[data-zoom]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        haptic();
        live();
      });
      el.querySelector('.cam-shutter').addEventListener('click', async () => {
        el.querySelector('.cam-hint')?.remove();
        el.querySelector('.cam-flash').classList.remove('go');
        void el.offsetWidth;
        el.querySelector('.cam-flash').classList.add('go');
        shotYaw = yaw;
        shotLens = lens();
        url = await snapshot?.(shotYaw, shotLens);
        shotHope = hopeInShot?.(shotYaw, shotLens) ?? false; // was auf dem Foto ist, zählt im Moment der Aufnahme
        haptic();
        if (url) { roll.unshift(url); roll.length = Math.min(roll.length, 9); thumb.disabled = false; shot.src = url; thumb.style.backgroundImage = `url(${url})`; thumb.classList.add('has'); }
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
        a.download = tr('phone.fileName');
        a.click();
        toast(tr('phone.saved'));
      });
    },
    settings(el) {
      const box = el.querySelector('[data-dark]');
      box.checked = dark;
      box.addEventListener('change', () => { haptic(); setDark(box.checked); });
      el.addEventListener('click', (e) => { const b = e.target.closest('[data-wall]'); if (b) { haptic(); setWall(b.dataset.wall); } });
      setWall(wall.id);
    },
  };

  // ---------- Nachrichten: Liste und Ansichten ----------
  const nilsTime = fmtTime.format(new Date());
  let paneOf = null; // Unterhaltung, die gerade über der Liste liegt
  const pane = (k) => msgsNode?.querySelector(`[data-pane=${k}]`);
  const paneSpring = createSpring({ m: 0 }, ({ m }) => { // 0 = Liste, 1 = Unterhaltung
    const l = pane('list');
    if (!l) return;
    l.style.transform = m ? `translateX(${-30 * m}%)` : '';
    l.style.filter = m > 0.01 && m < 0.99 ? `brightness(${1 - 0.12 * m})` : '';
    if (paneOf) { const p = pane(paneOf); p.style.transform = `translateX(${(1 - m) * 100}%)`; p.classList.toggle('over', m > 0.002); }
  }, { response: 0.4, damping: 0.96 });
  function setView(v, instant, vx = 0) {
    if (v === 'quest' && !qMsgs.length) v = 'list';
    mview = v;
    const box = msgsNode;
    if (!box) return;
    if (v !== 'list' && paneOf !== v) {
      for (const k of ['nils', 'quest']) if (k !== v) pane(k).style.transform = 'translateX(100%)';
      paneOf = v;
      paneSpring.set({ m: 0 });
    }
    box.querySelectorAll('.ios-mpane').forEach((p) => { p.inert = p.dataset.pane !== v; });
    const m = v === 'list' ? 0 : 1;
    if (instant) paneSpring.set({ m });
    else paneSpring.to({ m }, { velocity: { m: -vx / W } });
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
      + row('nils', 'NK', tr('phone.bot'), nb?.textContent ?? tr('phone.hello'), nilsTime, false);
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
    if (!bannerText || locked || cover || !shown || qVisible()) return;
    const b = $('.ios-banner');
    b.querySelector('em').textContent = bannerText;
    bannerText = null;
    b.hidden = false;
    bannerSpring.set({ y: -150 });
    bannerSpring.to({ y: 0 }, { damping: 0.74 });
    clearTimeout(bannerT);
    bannerT = setTimeout(hideBanner, 6000);
  }
  // Banner federt aus der Insel; hochwischen schickt es weg, herunterziehen geht zäh mit
  const bannerSpring = createSpring({ y: -150 }, ({ y }) => { $('.ios-banner').style.transform = `translateY(${y}px) scale(${1 + Math.min(0, y) / 900})`; }, { response: 0.5 });
  function hideBanner(e, vy = 0) {
    clearTimeout(bannerT);
    if ($('.ios-banner').hidden) return;
    bannerSpring.to({ y: -150 }, { velocity: { y: vy }, damping: 1, response: 0.36, done: () => { $('.ios-banner').hidden = true; } });
  }
  pan($('.ios-banner'), {
    axis: 'y',
    start: () => ({ y: bannerSpring.state.y }),
    move: (dx, dy, c) => { clearTimeout(bannerT); const y = c.y + dy; bannerSpring.set({ y: y > 0 ? rubber(y, 200) * 0.5 : y }); },
    end: ({ dy, vy }) => {
      if (dy < -24 || vy < -200) return hideBanner(null, vy);
      if (dy > 60) { hideBanner(); return openApp('messages', 'quest'); }
      bannerSpring.to({ y: 0 });
      bannerT = setTimeout(hideBanner, 4000);
    },
  });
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
    updateLive();
  }
  // Live-Aktivität: solange Hope gesucht wird, zeigt die Insel Pfote und Schritt (tippen = Mira)
  function questLive() { return photoOpen(); }
  function updateLive() {
    const st = quest?.stage ?? 0;
    island.set('quest', questLive() ? { icon: UI.paw, value: `${st}/${DONE_STAGE - 1}`, color: '#ff9f43', label: `Hope wird gesucht, Schritt ${st} von ${DONE_STAGE - 1}. ${QUEST_TEXT.sender} öffnen` } : null);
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
  async function sendPhoto(url, hope, yaw, lens) {
    if (qBusy || !photoOpen()) return;
    qBusy = true;
    const gen = qGen;
    addMsg({ who: 'me', img: url });
    openApp('messages', 'quest');
    setQBar();
    // 'ok': die Stufe springt auf «done», die Antwort kommt über das Stufen-Ereignis (ohne zweites Foto)
    if (hope === true) onHopePhoto?.(url, yaw, lens); // Andenken, bevor Hope zurückspringt
    const r = quest.emit('photo', { hope: hope === true, eyes: hope === 'eyes' });
    if (r === 'nohope') deliver([them(QUEST_TEXT.noHope)]);
    if (r === 'eyes') deliver([them(QUEST_TEXT.onlyEyes)]);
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
      const text = quest.hintText(ev.stage, ev.n);
      if (text && ev.stage === builtStage) deliver([them(text)]);
      return;
    }
    const reply = ev.type === 'lured' ? ev.reason === 'treat' && QUEST_TEXT.react.lured : ev.type === 'find' && QUEST_TEXT.react[ev.id];
    if (reply) deliver([them(reply)]); // Mira reagiert auf Fundstücke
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
    if (!weather?.ok) { body.innerHTML = `<p class="wx-city">${tr('phone.zurich')}</p><p class="wx-text">${tr('phone.noLive')}</p>`; return; }
    body.innerHTML = `
      <p class="wx-city">${tr('phone.zurich')}</p><p class="wx-temp">${weather.temp}°</p><p class="wx-text">${esc(weather.text)}</p>
      <div class="wx-card"><div><small>${tr('phone.feels')}</small><b>${weather.feels}°</b></div><div><small>${tr('phone.wind')}</small><b>${weather.wind} km/h</b></div>
        <div><small>${tr('phone.sunrise')}</small><b>${esc(weather.sunriseText)}</b></div><div><small>${tr('phone.sunset')}</small><b>${esc(weather.sunsetText)}</b></div></div>
      <p class="wx-src">${tr('phone.wxSource')}</p>`;
  }
  function renderWeatherWidget() {
    const [a, b] = wxColors();
    const w = $('.wd-wx');
    w.style.background = `linear-gradient(180deg,${a},${b})`;
    $('.wd-wx-t').textContent = weather?.ok ? `${weather.temp}°` : '–°';
    $('.wd-wx-d').textContent = weather?.ok ? weather.text : tr('phone.noLiveShort');
  }

  // ---------- Touch-Anzeige statt Mauszeiger (nur mit Maus) ----------
  // Ein runder «Finger» wie im iOS-Simulator; beim Drücken kleiner, beim Ziehen zieht er eine Spur.
  // Position über `translate`, nicht `transform`: `scale` (Drücken, Spur) wirkt sonst auch auf die Verschiebung
  // und der Punkt springt beim Halten vom Zeiger weg.
  const touch = $('.ios-touch');
  let down = false;
  let lastTrail = 0;
  let mouseAt = null; // letzte Zeigerposition im Fenster; das Handy bewegt sich auch unter der ruhigen Maus
  function placeTouch() {
    const [x, y] = local(mouseAt);
    touch.style.translate = `${x}px ${y}px`;
    return touch.style.translate;
  }
  if (fine) {
    const aim = (e) => {
      if (e.pointerType === 'touch') return false; // Laptop mit Touchscreen: der Finger braucht keinen Zeiger
      mouseAt = { clientX: e.clientX, clientY: e.clientY, offsetX: e.offsetX, offsetY: e.offsetY };
      touch.classList.add('show');
      return true;
    };
    const lift = () => { down = false; touch.classList.remove('down'); };
    root.addEventListener('pointermove', (e) => {
      if (!aim(e)) return;
      const at = placeTouch();
      if (down && performance.now() - lastTrail > 16) {
        lastTrail = performance.now();
        const t = document.createElement('i');
        t.className = 'ios-trail';
        t.style.translate = at;
        root.append(t);
        setTimeout(() => t.remove(), 380);
      }
    });
    root.addEventListener('pointerdown', (e) => {
      if (!aim(e)) return;
      placeTouch();
      down = true;
      touch.classList.add('down');
    });
    addEventListener('pointerup', lift);
    addEventListener('pointercancel', lift);
    addEventListener('blur', lift);
    root.addEventListener('pointerleave', () => { mouseAt = null; touch.classList.remove('show'); });
  }

  // ---------- Listen: Schwung, Gummiband, Titel in der Leiste ----------
  const scroller = createScroller(root, pan, '.ios-scroll, .ios-chat .chat-log');
  root.addEventListener('scroll', (e) => {
    const nav = e.target.previousElementSibling;
    if (nav?.classList?.contains('big')) nav.classList.toggle('scrolled', e.target.scrollTop > 40);
  }, true);

  // ---------- jedes Bild ----------
  let shownFor = 0;
  let shown = false;
  let wasActive = false;
  function update(dt, active) {
    if (active !== wasActive) {
      wasActive = active;
      if (!active) relock();
      else if (unlockedOnce) setTimeout(() => { if (wasActive && locked) { handsOff = !lock.contains(document.activeElement); unlock(); handsOff = false; } }, 1600); // schon einmal entsperrt: entsperrt sich (wie Face ID)
    }
    shownFor = active ? shownFor + dt : 0;
    const show = active && shownFor > 1.0; // erst nach dem Anheben des Handys
    if (show !== shown) {
      shown = show;
      root.classList.toggle('on', show);
      if (show) showBanner();
      if (!show && root.contains(document.activeElement)) document.activeElement.blur();
    }
    syncLamp();
    if (!show) return;
    camera.updateMatrixWorld();
    Hm = homography(W, H, screenCorners(screen, rect, camera, v));
    root.style.transform = cssMatrix(Hm);
    if (mouseAt) placeTouch();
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
  inertness();

  return {
    update,
    /** Quest-Nachricht noch ungelesen? (Erinnerungs-Summen auf dem Tisch) */
    questUnread: () => qUnread(),
    // Kontakt von aussen (Info-Panel, MacBook): Nachrichten-App öffnen
    openMessages(view = 'nils') { openApp('messages', view === 'nils' ? view : 'list'); }, // Chats von L. und Mira: Paket 2
    /** Wo in der Geschichte ist der Besucher? 'list' | 'home' (auch Sperrbildschirm), null = etwas vom Portfolio (Paket 2: dazu 'l', 'mira') */
    where() { return locked || cover || !current ? 'home' : current === 'messages' && mview === 'list' ? 'list' : null; },
    setWeather(w) {
      weather = w;
      renderWeatherWidget();
      if (current === 'weather') renderWeather(appEl.querySelector('.wx'));
    },
    setCatCount(n) { catCount = n; },
    toast,
  };
}
