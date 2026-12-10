// Handy mit bedienbarem Bildschirm. Der Screen ist eine Canvas-Textur; Klicks werden per Raycast (UV) auf die
// App-Icons umgerechnet. Beim Fokus hebt sich das Handy vom Tisch und dreht sich zur Kamera.
import * as THREE from 'three';
import { std, slab, canvasTex, screenMat, damp, zurichTime, rr, wrapText } from './util.js';
import { LINKS } from '../content.js';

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
      ctx.fillStyle = '#ee2a7b';
      ctx.beginPath();
      ctx.arc(70, 160, 38, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = '34px system-ui';
      ctx.fillText('🧑‍💻', 52, 172);
      ctx.fillStyle = '#1d1a17';
      ctx.font = '700 20px system-ui, sans-serif';
      ctx.fillText(LINKS.instagramHandle || '@nils', 126, 156);
      ctx.fillStyle = muted;
      ctx.font = '16px system-ui, sans-serif';
      ctx.fillText('Skizzen, Fotos, 3D', 126, 182);
      const cols = ['#e05a47', '#3d7bd9', '#e0a23e', '#4f7a4a', '#8a6a4f', '#6228d7', '#2f4858', '#f0c080', '#a23b2a'];
      cols.forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.fillRect(28 + (i % 3) * 103, 230 + Math.floor(i / 3) * 103, 98, 98);
      });
      button(LINKS.instagram ? 'Profil öffnen' : 'Profil folgt', 570, link(LINKS.instagram), !!LINKS.instagram);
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
      const y = P('Nils Kindlimann', 140, big);
      P('Media Engineer · Zürich\nBachelor Multimedia Production, FHGR', y + 6, undefined, muted);
      button(LINKS.linkedin ? 'Profil öffnen' : 'Profil folgt', 420, link(LINKS.linkedin), !!LINKS.linkedin);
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
