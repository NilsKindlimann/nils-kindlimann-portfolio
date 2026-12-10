// Handy mit bedienbarem Bildschirm. Der Screen ist eine Canvas-Textur; Klicks werden per Raycast (UV) auf die
// App-Icons umgerechnet. Beim Fokus hebt sich das Handy vom Tisch und dreht sich zur Kamera.
import * as THREE from 'three';
import { std, slab, canvasTex, screenMat, damp, zurichTime, rr, wrapText } from './util.js';
import { LINKS, PROFILE } from '../content.js';

const W = 360;
const H = 780;

const APPS = [
  { id: 'mail', name: 'Mail', emoji: '✉️', bg: ['#4aa8ff', '#1667e0'] },
  { id: 'insta', name: 'Instagram', emoji: '📸', bg: ['#f9ce34', '#ee2a7b', '#6228d7'] },
  { id: 'github', name: 'GitHub', emoji: '🐙', bg: ['#3a3a40', '#111114'] },
  { id: 'linkedin', name: 'LinkedIn', emoji: '💼', bg: ['#2f8de4', '#0a56a8'] },
  { id: 'weather', name: 'Wetter', emoji: '⛅', bg: ['#6cc3ff', '#2a6fd6'] },
  { id: 'photos', name: 'Skizzen', emoji: '🖼️', bg: ['#ffffff', '#e9e4da'] },
  { id: 'notes', name: 'Notizen', emoji: '📝', bg: ['#ffe27a', '#ffc93c'] },
  { id: 'cat', name: 'Katze', emoji: '🐱', bg: ['#ffb37a', '#f07f3c'] },
];
const DOCK = [
  { id: 'safari', name: 'Web', emoji: '🧭', bg: ['#ffffff', '#dfe7f2'] },
  { id: 'messages', name: 'Nachrichten', emoji: '💬', bg: ['#6fe27a', '#22b83a'] },
  { id: 'camera', name: 'Kamera', emoji: '📷', bg: ['#d7d7dc', '#9d9da6'] },
];
const TITLES = { mail: 'Mail', insta: 'Instagram', github: 'GitHub', linkedin: 'LinkedIn', weather: 'Wetter', notes: 'Notizen', safari: 'Web', messages: 'Nachrichten', cat: 'Katze', camera: 'Kamera' };

export function createPhone() {
  const g = new THREE.Group();
  const yaw = new THREE.Group();
  const tilt = new THREE.Group();
  g.add(yaw);
  yaw.add(tilt);
  const body = slab(0.075, 0.155, 0.008, 0.012, std('#1b1b1f', { roughness: 0.35, metalness: 0.6 }));
  const { ctx, tex } = canvasTex(W, H);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.0695, 0.1506), screenMat(tex));
  screen.rotation.x = -Math.PI / 2;
  screen.position.y = 0.0083;
  screen.name = 'screen';
  tilt.add(body, screen);

  let view = 'lock';
  let hits = [];
  let weather = null;
  let toast = '';

  // Profilbilder; nach dem Laden neu zeichnen
  const pics = {};
  const pic = (src) => {
    if (!pics[src]) {
      const img = (pics[src] = new Image());
      img.onload = () => draw();
      img.src = import.meta.env.BASE_URL + src;
    }
    const img = pics[src];
    return img.complete && img.naturalWidth ? img : null;
  };
  const coverPic = (src, x, y, w, h) => {
    const img = pic(src);
    if (!img) return;
    const k = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    ctx.drawImage(img, (img.naturalWidth - w / k) / 2, (img.naturalHeight - h / k) / 2, w / k, h / k, x, y, w, h);
  };
  const roundPic = (src, cx, cy, r) => {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#8a8f98';
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    coverPic(src, cx - r, cy - r, r * 2, r * 2);
    ctx.restore();
  };
  const pill = (label, y, color, textColor, act) => {
    ctx.fillStyle = color;
    rr(ctx, 20, y, W - 40, 46, 23);
    ctx.fill();
    ctx.fillStyle = textColor;
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, W / 2, y + 29);
    ctx.textAlign = 'left';
    hits.push({ x: 20, y: y - 4, w: W - 40, h: 54, act });
  };

  const icon = (a, x, y, s) => {
    const gr = ctx.createLinearGradient(x, y, x + s, y + s);
    a.bg.forEach((c, i) => gr.addColorStop(i / (a.bg.length - 1), c));
    ctx.fillStyle = gr;
    rr(ctx, x, y, s, s, s * 0.24);
    ctx.fill();
    ctx.font = `${s * 0.56}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(a.emoji, x + s / 2, y + s / 2 + 2);
    ctx.textBaseline = 'alphabetic';
    hits.push({ x: x - 6, y: y - 6, w: s + 12, h: s + 30, act: () => open(a.id) });
  };
  const status = (color) => {
    ctx.fillStyle = color;
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(zurichTime(), 28, 34);
    ctx.textAlign = 'right';
    ctx.fillText('5G  ▮▮▮', W - 26, 34);
    ctx.textAlign = 'left';
  };
  const wallpaper = () => {
    const gr = ctx.createLinearGradient(0, 0, W, H);
    gr.addColorStop(0, '#f0a45c');
    gr.addColorStop(0.55, '#d4556a');
    gr.addColorStop(1, '#4a2f7a');
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, W, H);
  };
  const button = (label, y, act, enabled = true) => {
    ctx.fillStyle = enabled ? '#1d1a17' : '#c9c3b8';
    rr(ctx, 28, y, W - 56, 54, 27);
    ctx.fill();
    ctx.fillStyle = '#f4efe6';
    ctx.font = '600 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, W / 2, y + 33);
    ctx.textAlign = 'left';
    if (enabled) hits.push({ x: 28, y, w: W - 56, h: 54, act });
  };
  // Callbacks setzt main.js an der äusseren Group (createObject)
  const hooks = () => g.parent?.userData ?? g.userData;
  const link = (url) => () => hooks().onAction?.('link', url);

  function drawApp() {
    ctx.fillStyle = '#f6f4ef';
    ctx.fillRect(0, 0, W, H);
    status('#1d1a17');
    ctx.fillStyle = '#2a6fd6';
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText('‹ Home', 20, 78);
    hits.push({ x: 0, y: 48, w: 130, h: 50, act: () => open('home') });
    ctx.fillStyle = '#1d1a17';
    ctx.font = '700 19px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(TITLES[view] ?? '', W / 2, 78);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ddd6c9';
    ctx.fillRect(0, 96, W, 1);
    const P = (txt, y, font = '17px system-ui, sans-serif', color = '#1d1a17') => {
      ctx.font = font;
      ctx.fillStyle = color;
      return wrapText(ctx, txt, 28, y, W - 56, 25);
    };
    const big = '700 26px system-ui, sans-serif';
    const muted = '#6b635a';
    if (view === 'mail') {
      let y = P('Neue Nachricht', 140, big);
      y = P(`An: ${LINKS.mail || 'Adresse folgt'}`, y + 8, undefined, muted);
      P('Schreib mir für Projekte, Fragen oder einfach einen Kaffee in Zürich.', y + 14);
      button(LINKS.mail ? 'E-Mail schreiben' : 'Kontaktformular folgt', 420, link(`mailto:${LINKS.mail}`), !!LINKS.mail);
    } else if (view === 'insta') {
      // Nachbau meines Instagram-Profils (dunkel). Antippen öffnet das echte Profil.
      const ig = PROFILE.instagram;
      const go = link(LINKS.instagram);
      ctx.fillStyle = '#0c1014';
      ctx.fillRect(0, 0, W, H);
      status('#f5f5f5');
      ctx.fillStyle = '#f5f5f5';
      ctx.font = '17px system-ui, sans-serif';
      ctx.fillText('‹ Home', 20, 78);
      ctx.font = '700 19px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(ig.user, W / 2, 78);
      ctx.textAlign = 'left';
      const ring = ctx.createLinearGradient(20, 110, 110, 200);
      ring.addColorStop(0, '#f9ce34');
      ring.addColorStop(0.5, '#ee2a7b');
      ring.addColorStop(1, '#6228d7');
      ctx.fillStyle = ring;
      ctx.beginPath();
      ctx.arc(66, 156, 45, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0c1014';
      ctx.beginPath();
      ctx.arc(66, 156, 41, 0, Math.PI * 2);
      ctx.fill();
      roundPic(ig.avatar, 66, 156, 37);
      ctx.textAlign = 'center';
      ig.stats.forEach(([n, l], i) => {
        const x = 162 + i * 78;
        ctx.fillStyle = '#f5f5f5';
        ctx.font = '700 19px system-ui, sans-serif';
        ctx.fillText(n, x, 150);
        ctx.fillStyle = '#c7c7c7';
        ctx.font = '13px system-ui, sans-serif';
        ctx.fillText(l, x, 172);
      });
      ctx.textAlign = 'left';
      ctx.fillStyle = '#f5f5f5';
      ctx.font = '700 15px system-ui, sans-serif';
      ctx.fillText(ig.name, 22, 232);
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillText(ig.bio, 22, 254);
      ig.highlights.forEach((h, i) => {
        const x = 52 + i * 84;
        ctx.strokeStyle = '#3a3f47';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, 304, 27, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#1f242b';
        ctx.beginPath();
        ctx.arc(x, 304, 23, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f5f5f5';
        ctx.font = '600 11px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(h, x, 350);
      });
      ctx.textAlign = 'left';
      ctx.fillStyle = '#262b33';
      ctx.fillRect(0, 366, W, 1);
      ctx.fillStyle = '#f5f5f5';
      ctx.fillRect(0, 366, W / 3, 2);
      const tw = (W - 4) / 3;
      ig.posts.forEach((src, i) => {
        const x = (i % 3) * (tw + 2);
        const y = 372 + Math.floor(i / 3) * 146;
        ctx.fillStyle = '#1f242b';
        ctx.fillRect(x, y, tw, 144);
        coverPic(src, x, y, tw, 144);
      });
      hits.push({ x: 0, y: 110, w: W, h: 552, act: go });
      pill('Auf Instagram öffnen', 678, '#3b82f6', '#ffffff', go);
    } else if (view === 'github') {
      let y = P('NilsKindlimann', 140, big);
      y = P('Code zu diesem Portfolio und anderen Projekten.', y + 6, undefined, muted);
      ['nils-kindlimann-portfolio', 'gefunden-game'].forEach((r, i) => {
        ctx.fillStyle = '#ffffff';
        rr(ctx, 28, y + 14 + i * 70, W - 56, 58, 12);
        ctx.fill();
        P(`📦 ${r}`, y + 50 + i * 70, '600 16px system-ui, sans-serif');
      });
      button('GitHub öffnen', 520, link(LINKS.github));
    } else if (view === 'linkedin') {
      // Nachbau meines LinkedIn-Profils. Antippen öffnet das echte Profil.
      const li = PROFILE.linkedin;
      const go = link(LINKS.linkedin);
      ctx.fillStyle = '#f4f2ee';
      ctx.fillRect(0, 97, W, H - 97);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 97, W, 370);
      ctx.fillStyle = '#e9eaf0';
      ctx.fillRect(0, 97, W, 96);
      coverPic(li.banner, 110, 97, 250, 96);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(70, 192, 50, 0, Math.PI * 2);
      ctx.fill();
      roundPic(li.avatar, 70, 192, 46);
      ctx.fillStyle = '#1d1a17';
      ctx.font = '700 24px system-ui, sans-serif';
      ctx.fillText(li.name, 22, 280);
      ctx.font = '16px system-ui, sans-serif';
      ctx.fillText(li.headline, 22, 306);
      ctx.fillStyle = '#6b635a';
      ctx.font = '14px system-ui, sans-serif';
      ctx.fillText(li.place, 22, 332);
      ctx.fillText(`🎓 ${li.school}`, 22, 356);
      ctx.fillStyle = '#0a66c2';
      ctx.font = '600 14px system-ui, sans-serif';
      ctx.fillText(li.contacts, 22, 382);
      pill('Auf LinkedIn öffnen', 402, '#0a66c2', '#ffffff', go);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 477, W, 230);
      ctx.fillStyle = '#1d1a17';
      ctx.font = '700 18px system-ui, sans-serif';
      ctx.fillText('Info', 22, 512);
      ctx.fillStyle = '#3d3832';
      ctx.font = '15px system-ui, sans-serif';
      wrapText(ctx, li.about, 22, 542, W - 44, 23);
      hits.push({ x: 0, y: 100, w: W, h: 290, act: go });
    } else if (view === 'weather') {
      P('📍 Zürich', 140, undefined, muted);
      if (weather?.ok) {
        P(`${weather.temp}°`, 230, '700 84px system-ui, sans-serif');
        const y = P(weather.text, 272, '600 20px system-ui, sans-serif');
        P(`Gefühlt ${weather.feels}° · Wind ${weather.wind} km/h\nSonne ${weather.sunriseText} – ${weather.sunsetText}`, y + 8, undefined, muted);
      } else P('Gerade keine Live-Daten.', 200);
      P('Daten: Open-Meteo.com (CC BY 4.0)', 720, '13px system-ui, sans-serif', muted);
    } else if (view === 'notes') {
      const y = P('To-do', 140, big);
      P('☑ Portfolio bauen\n☐ Katze füttern\n☐ Vorhang aufziehen\n☐ ↑ ↑ ↓ ↓ ← → ← → B A\n\nPsst: Das Letzte funktioniert wirklich. Auf der Tastatur ausprobieren.', y + 10);
    } else if (view === 'safari') {
      const y = P('nkstudios.ch', 140, big);
      P('Du bist schon da. Dieses Portfolio läuft auf meinem eigenen Server.', y + 6, undefined, muted);
      button('Seite neu öffnen', 420, link(LINKS.website), !!LINKS.website);
    } else if (view === 'messages') {
      const bubble = (txt, y, me) => {
        ctx.font = '16px system-ui, sans-serif';
        const w = Math.min(230, ctx.measureText(txt).width + 30);
        ctx.fillStyle = me ? '#2a8cff' : '#e3ded4';
        rr(ctx, me ? W - 28 - w : 28, y, w, 42, 20);
        ctx.fill();
        ctx.fillStyle = me ? '#fff' : '#1d1a17';
        ctx.fillText(txt, (me ? W - 28 - w : 28) + 15, y + 27);
      };
      bubble('Hey Nils, cooles Portfolio!', 130, false);
      bubble('Danke! 😊', 186, true);
      bubble('Hast du Zeit für ein Projekt?', 242, false);
      bubble('Schreib mir einfach.', 298, true);
      button('Kontakt öffnen', 420, () => hooks().onAction?.('contact'));
    } else if (view === 'cat' || view === 'camera') {
      ctx.font = '110px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(view === 'cat' ? '😺' : '📸', W / 2, 330);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#1d1a17';
      ctx.font = '600 20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(toast, W / 2, 400);
      ctx.textAlign = 'left';
      button(view === 'cat' ? 'Nochmal streicheln' : 'Noch ein Foto', 470, () => open(view));
    }
    // Home-Balken
    ctx.fillStyle = '#1d1a17';
    rr(ctx, W / 2 - 60, H - 18, 120, 5, 3);
    ctx.fill();
    hits.push({ x: 60, y: H - 44, w: W - 120, h: 44, act: () => open('home') });
  }

  function draw() {
    hits = [];
    ctx.save();
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    rr(ctx, 0, 0, W, H, 46);
    ctx.clip();
    if (view === 'lock') {
      wallpaper();
      status('#fff');
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.font = '300 104px system-ui, sans-serif';
      ctx.fillText(zurichTime(), W / 2, 230);
      ctx.font = '20px system-ui, sans-serif';
      ctx.fillText(new Intl.DateTimeFormat('de-CH', { timeZone: 'Europe/Zurich', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date()), W / 2, 120);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      rr(ctx, 24, 520, W - 48, 86, 22);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'left';
      ctx.font = '600 16px system-ui, sans-serif';
      ctx.fillText('💬 Nachrichten', 44, 552);
      ctx.font = '16px system-ui, sans-serif';
      ctx.fillText('Hey Nils, cooles Portfolio!', 44, 580);
    } else if (view === 'home') {
      wallpaper();
      status('#fff');
      APPS.forEach((a, i) => {
        const x = 27 + (i % 4) * 80;
        const y = 90 + Math.floor(i / 4) * 108;
        icon(a, x, y, 66);
        ctx.fillStyle = '#fff';
        ctx.font = '13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(a.name, x + 33, y + 86);
        ctx.textAlign = 'left';
      });
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      rr(ctx, 18, 656, W - 36, 100, 34);
      ctx.fill();
      DOCK.forEach((a, i) => icon(a, 53 + i * 94, 673, 66));
    } else drawApp();
    ctx.restore();
    tex.needsUpdate = true;
  }

  function open(id) {
    if (id === 'photos') return hooks().onAction?.('section', 'sketchbook');
    if (id === 'cat') {
      toast = 'Purrr …';
      hooks().onAction?.('cat');
    }
    if (id === 'camera') {
      toast = 'Foto gespeichert!';
      hooks().onAction?.('photo');
    }
    view = id;
    draw();
  }

  // Tap vom Raycast: u, v = UV-Koordinaten des Bildschirms
  g.userData.tap = (u, v) => {
    if (view === 'lock') return open('home');
    const x = u * W;
    const y = (1 - v) * H;
    for (let i = hits.length - 1; i >= 0; i--) {
      const h = hits[i];
      if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return h.act();
    }
  };
  g.userData.setWeather = (w) => {
    weather = w;
    if (view === 'weather') draw();
  };

  let k = 0;
  let wasFocused = false;
  let lastTime = '';
  g.userData.tick = (dt, t, s) => {
    if (s.focused !== wasFocused) {
      wasFocused = s.focused;
      view = s.focused ? 'home' : 'lock';
      draw();
    }
    const now = zurichTime();
    if (now !== lastTime) {
      lastTime = now;
      draw();
    }
    k = damp(k, s.focused ? 1 : 0, 5, dt);
    const r = g.parent?.rotation.y ?? 0;
    yaw.position.y = k * 0.2 + (s.hovered && !s.focused ? 0.012 : 0);
    yaw.rotation.y = -r * k;
    tilt.rotation.x = k * (Math.PI / 2 - 0.2);
  };
  // Nahansicht: auf das angehobene Handy zielen
  g.userData.focusBox = () => {
    const p = g.parent;
    const s = p.scale.x;
    return { center: new THREE.Vector3(p.position.x, p.position.y + 0.2 * s, p.position.z), size: new THREE.Vector3(0.075 * s, 0.155 * s, 0.01), fill: 0.8 };
  };
  draw();
  return g;
}
