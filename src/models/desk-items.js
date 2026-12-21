// Modelle der Tisch-Gegenstände (prozedural). Konvention siehe objects.js.
// Jedes Modell kann userData.tick(dt, t, { focused, hovered }) für Animationen anbieten.
import * as THREE from 'three';
import { std, rbox, slab, lathe, canvasTex, screenMat, damp, rr, wrapText } from './util.js';
import { SITES, VIDEOS, SKILLS, CV } from '../content.js';

const alu = () => std('#b9bcc2', { metalness: 0.55, roughness: 0.35 });

// Tastatur-Textur (MacBook und externe Tastatur)
let keyTex = null;
function keysTexture() {
  if (keyTex) return keyTex;
  const { ctx, tex } = canvasTex(560, 220);
  ctx.fillStyle = '#b9bcc2';
  ctx.fillRect(0, 0, 560, 220);
  const rows = [14, 14, 13, 12, 9];
  rows.forEach((n, r) => {
    const w = (560 - 16) / n;
    for (let i = 0; i < n; i++) {
      const wide = r === 4 && i === 4 ? w * 1 : w;
      ctx.fillStyle = '#1f1f23';
      rr(ctx, 8 + i * w + 3, 8 + r * 41 + 3, wide - 6, 35, 5);
      ctx.fill();
    }
  });
  keyTex = tex;
  return tex;
}

// Tastenbeleuchtung: leuchtende Ränder um die Tasten (emissiveMap), Stärke setzt main.js je nach Dunkelheit
let glowTex = null;
function keysGlowTexture() {
  if (glowTex) return glowTex;
  const { ctx, tex } = canvasTex(560, 220);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, 560, 220);
  const rows = [14, 14, 13, 12, 9];
  rows.forEach((n, r) => {
    const w = (560 - 16) / n;
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = '#ffffff';
      rr(ctx, 8 + i * w + 1, 8 + r * 41 + 1, w - 2, 39, 6);
      ctx.fill();
      ctx.fillStyle = '#000';
      rr(ctx, 8 + i * w + 4, 8 + r * 41 + 4, w - 8, 33, 4);
      ctx.fill();
      ctx.fillStyle = '#9a9a9a';
      ctx.fillRect(8 + i * w + w / 2 - 3, 8 + r * 41 + 17, 6, 5);
    }
  });
  glowTex = tex;
  return tex;
}
const keysMat = () => std('#ffffff', { map: keysTexture(), roughness: 0.6, emissive: '#cfe0ff', emissiveMap: keysGlowTexture(), emissiveIntensity: 0 });

export function monitor() {
  const g = new THREE.Group();
  const body = rbox(1.0, 0.58, 0.035, 0.012, std('#18181a', { roughness: 0.45, metalness: 0.3 }));
  body.position.y = 0.52;
  // Bildschirm: Browser mit zwei Tabs (Screenshots meiner Agentur-Websites)
  const W = 1536;
  const H = 848;
  const TAB_H = 44; // Tab-Leiste
  const BAR_H = 48; // Adressleiste
  const TAB_X = 120;
  const TAB_W = 330;
  const { ctx, tex } = canvasTex(W, H);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.965, 0.545), screenMat(tex));
  screen.position.set(0, 0.52, 0.0181);
  screen.name = 'screen';
  screen.material.roughness = 0.7; // weniger Lampenspiegelung, damit die Seite lesbar bleibt
  const neck = rbox(0.09, 0.32, 0.018, 0.006, alu());
  neck.position.set(0, 0.17, -0.035);
  neck.rotation.x = -0.1;
  const foot = slab(0.3, 0.2, 0.012, 0.03, alu());
  g.add(body, screen, neck, foot);

  // Offene Tabs: Index in SITES oder null (= neuer Tab mit Lesezeichen). active = Index in tabs.
  let tabs = SITES.map((_, i) => i);
  let active = 0;
  const siteOf = () => (tabs[active] == null ? null : SITES[tabs[active]]);
  const load = (src) => {
    const img = new Image();
    if (src) {
      img.onload = () => draw();
      img.src = import.meta.env.BASE_URL + src;
    }
    return img;
  };
  const shots = SITES.map((site) => load(site.img));
  let posters = VIDEOS.map((v) => load(v.img));
  const ready = (img) => img.complete && img.naturalWidth > 0;
  // Bild füllt das Rechteck (cover)
  const cover = (img, x, y, w, h, top = false) => {
    const k = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const sw = w / k;
    const sh = h / k;
    ctx.drawImage(img, (img.naturalWidth - sw) / 2, top ? 0 : (img.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
  };

  // Dritter Tab: Video-Projekte als Streaming-Ansicht. featured = grosses Projekt oben.
  let featured = 0;
  let playing = -1; // Index des Videos, das gerade auf dem Monitor läuft
  let hits = [];
  // Video starten: mit YouTube-ID direkt auf dem Monitor, sonst Link öffnen
  const play = (i) => {
    const v = VIDEOS[i];
    if (!v.yt) return hooks().onAction?.('link', v.url);
    playing = i;
    draw();
    hooks().onChange?.();
  };
  const stop = () => {
    if (playing < 0) return;
    playing = -1;
    draw();
    hooks().onChange?.();
  };
  // Videos aus der Datenbank übernehmen (main.js lädt sie über die API)
  g.userData.setVideos = (list) => {
    VIDEOS.splice(0, VIDEOS.length, ...list);
    posters = VIDEOS.map((v) => load(v.img));
    featured = 0;
    playing = -1;
    draw();
  };
  function drawWatch(y0, ph) {
    // Karten teilen sich die Breite, damit auch mehr Projekte in eine Reihe passen
    const CARD_W = Math.min(270, Math.floor((W - 96 - 20 * (VIDEOS.length - 1)) / VIDEOS.length));
    const CARD_H = Math.round(CARD_W * 0.5625);
    const font = (px, w = 400) => `${w} ${px}px system-ui, sans-serif`;
    const v = VIDEOS[featured];
    hits = [];
    ctx.fillStyle = '#0b0b0d';
    ctx.fillRect(0, y0, W, ph);
    if (playing >= 0) {
      // Platzhalter unter dem Video-iframe
      ctx.fillStyle = '#8f8f97';
      ctx.font = font(26);
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(`▶  ${VIDEOS[playing].title} lädt …`, 48, y0 + ph / 2);
      return;
    }
    // Hero: Poster rechts, nach links und unten ausgeblendet
    const hx = 420;
    const hh = 470;
    if (ready(posters[featured])) cover(posters[featured], hx, y0, W - hx, hh);
    let gr = ctx.createLinearGradient(hx, 0, hx + 620, 0);
    gr.addColorStop(0, '#0b0b0d');
    gr.addColorStop(1, 'rgba(11,11,13,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(hx, y0, 620, hh);
    gr = ctx.createLinearGradient(0, y0 + hh - 200, 0, y0 + hh);
    gr.addColorStop(0, 'rgba(11,11,13,0)');
    gr.addColorStop(1, '#0b0b0d');
    ctx.fillStyle = gr;
    ctx.fillRect(hx, y0 + hh - 200, W - hx, 201);
    // Kopfzeile
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#ff5a3c';
    ctx.font = font(34, 800);
    ctx.fillText('NK STUDIOS', 48, y0 + 58);
    ctx.fillStyle = '#d7d7dc';
    ctx.font = font(19);
    ctx.fillText('Start      Motion      3D      Kampagnen', 300, y0 + 55);
    // Text zum Projekt
    ctx.fillStyle = '#ff8a70';
    ctx.font = font(18, 700);
    ctx.fillText(v.tag.toUpperCase(), 48, y0 + 170);
    ctx.fillStyle = '#ffffff';
    ctx.font = font(72, 800);
    ctx.fillText(v.title, 46, y0 + 246);
    ctx.fillStyle = '#c9c9cf';
    ctx.font = font(22);
    const ty = wrapText(ctx, v.text, 48, y0 + 290, 560, 31);
    const by = Math.min(ty + 4, y0 + 388);
    ctx.fillStyle = '#ffffff';
    rr(ctx, 48, by, 210, 54, 8);
    ctx.fill();
    ctx.fillStyle = '#0b0b0d';
    ctx.font = font(22, 700);
    ctx.fillText('▶  Ansehen', 80, by + 35);
    ctx.fillStyle = '#8f8f97';
    ctx.font = font(18);
    ctx.fillText(`${featured + 1} / ${VIDEOS.length}`, 284, by + 34);
    hits.push({ x: hx, y: y0 + 70, w: W - hx, h: hh - 90, act: () => play(featured) });
    hits.push({ x: 40, y: by - 8, w: 230, h: 70, act: () => play(featured) });
    // Reihe mit allen Projekten
    const ry = y0 + 520;
    ctx.fillStyle = '#ffffff';
    ctx.font = font(22, 700);
    ctx.fillText('Alle Projekte', 48, ry - 18);
    VIDEOS.forEach((c, i) => {
      const x = 48 + i * (CARD_W + 20);
      const on = i === featured;
      ctx.save();
      rr(ctx, x, ry, CARD_W, CARD_H, 10);
      ctx.clip();
      ctx.fillStyle = '#1c1c21';
      ctx.fillRect(x, ry, CARD_W, CARD_H);
      if (ready(posters[i])) cover(posters[i], x, ry, CARD_W, CARD_H);
      if (!on) {
        ctx.fillStyle = 'rgba(11,11,13,0.45)';
        ctx.fillRect(x, ry, CARD_W, CARD_H);
      }
      ctx.restore();
      if (on) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        rr(ctx, x, ry, CARD_W, CARD_H, 10);
        ctx.stroke();
      }
      ctx.fillStyle = on ? '#ffffff' : '#a9a9b0';
      ctx.font = font(19, on ? 700 : 500);
      ctx.fillText(c.title, x + 4, ry + CARD_H + 30);
      hits.push({ x: x - 10, y: ry - 6, w: CARD_W + 20, h: CARD_H + 50, card: i, act: () => (on ? play(i) : setFeatured(i)) });
    });
  }
  const setFeatured = (i) => {
    if (i === featured) return;
    featured = i;
    draw();
    hooks().onChange?.();
  };
  const hitAt = (u, v) => {
    const x = u * W;
    const y = (1 - v) * H;
    for (let i = hits.length - 1; i >= 0; i--) {
      const h = hits[i];
      if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return h;
    }
    return null;
  };

  const tabW = () => Math.min(TAB_W, Math.floor((W - TAB_X - 90) / Math.max(1, tabs.length)));
  const NEW_TAB = { title: 'Neuer Tab', sub: 'Lesezeichen', host: 'Suchen oder Adresse eingeben', dot: '#9aa0a6', kind: 'newtab' };

  // Neuer Tab: Lesezeichen für alle Seiten (auch geschlossene)
  function drawNewTab(y0, ph) {
    const font = (px, w = 400) => `${w} ${px}px system-ui, sans-serif`;
    hits = [];
    ctx.fillStyle = '#202124';
    ctx.fillRect(0, y0, W, ph);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#e8eaed';
    ctx.font = font(64, 700);
    ctx.fillText('NK', W / 2, y0 + 170);
    ctx.fillStyle = '#9aa0a6';
    ctx.font = font(22);
    ctx.fillText('Lesezeichen', W / 2, y0 + 220);
    const n = SITES.length;
    const tw = 230;
    const gap = 40;
    const x0 = (W - (n * tw + (n - 1) * gap)) / 2;
    const ty = y0 + 270;
    SITES.forEach((site, i) => {
      const x = x0 + i * (tw + gap);
      ctx.fillStyle = '#303134';
      rr(ctx, x, ty, tw, 190, 18);
      ctx.fill();
      ctx.fillStyle = site.dot;
      ctx.beginPath();
      ctx.arc(x + tw / 2, ty + 70, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = site.dot === '#f4f4f4' ? '#1d1a17' : '#ffffff';
      ctx.font = font(30, 800);
      ctx.textBaseline = 'middle';
      ctx.fillText(site.title.slice(0, 1), x + tw / 2, ty + 72);
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#e8eaed';
      ctx.font = font(21, 600);
      ctx.fillText(site.title, x + tw / 2, ty + 140);
      ctx.fillStyle = '#9aa0a6';
      ctx.font = font(16);
      ctx.fillText(site.host, x + tw / 2, ty + 168);
      const open = tabs.includes(i);
      if (open) {
        ctx.fillStyle = '#8ab4f8';
        ctx.font = font(14, 600);
        ctx.fillText('offen', x + tw / 2, ty + 214);
      }
      hits.push({ x, y: ty, w: tw, h: 190, act: () => openSite(i) });
    });
    ctx.textAlign = 'left';
  }

  function draw() {
    const site = siteOf() ?? NEW_TAB;
    const font = (px, w = 400) => `${w} ${px}px system-ui, sans-serif`;
    const tw = tabW();
    // Tab-Leiste
    ctx.fillStyle = '#1f2023';
    ctx.fillRect(0, 0, W, TAB_H);
    ['#e0685a', '#e5b84a', '#6cba6a'].forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(30 + i * 26, TAB_H / 2 + 2, 8, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.textBaseline = 'middle';
    tabs.forEach((t, i) => {
      const s = t == null ? NEW_TAB : SITES[t];
      const x = TAB_X + i * tw;
      if (i === active) {
        ctx.fillStyle = '#35363a';
        rr(ctx, x, 6, tw - 6, TAB_H + 10, 12);
        ctx.fill();
      }
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, 0, tw - 46, TAB_H);
      ctx.clip();
      ctx.fillStyle = s.dot;
      ctx.beginPath();
      ctx.arc(x + 26, 27, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = i === active ? '#f1f3f4' : '#9aa0a6';
      ctx.font = font(20, i === active ? 600 : 400);
      ctx.fillText(s.title, x + 46, 28);
      ctx.restore();
      ctx.fillStyle = closeHover === i ? '#f1f3f4' : '#9aa0a6';
      ctx.font = font(22);
      ctx.fillText('×', x + tw - 36, 27);
    });
    ctx.fillStyle = plusHover ? '#f1f3f4' : '#9aa0a6';
    ctx.font = font(28);
    ctx.fillText('+', TAB_X + tabs.length * tw + 14, 26);
    // Adressleiste
    ctx.fillStyle = '#35363a';
    ctx.fillRect(0, TAB_H, W, BAR_H);
    ctx.fillStyle = '#9aa0a6';
    ctx.font = font(26);
    const back = site.kind === 'watch' && playing >= 0;
    if (back) ctx.fillStyle = '#ffffff';
    ctx.fillText(back ? '←  Übersicht' : '←   →   ↻', 26, TAB_H + BAR_H / 2);
    ctx.fillStyle = '#202124';
    rr(ctx, 190, TAB_H + 7, W - 290, BAR_H - 14, 17);
    ctx.fill();
    ctx.fillStyle = site.kind === 'newtab' ? '#9aa0a6' : '#e8eaed';
    ctx.font = font(19);
    ctx.fillText(site.kind === 'newtab' ? `🔍  ${site.host}` : `🔒  ${back ? 'youtube.com' : site.host}`, 210, TAB_H + BAR_H / 2 + 1);
    ctx.fillStyle = '#9aa0a6';
    ctx.fillText(site.url ? '↗' : '⋮', W - 46, TAB_H + BAR_H / 2);
    // Seite
    const y0 = TAB_H + BAR_H;
    const ph = H - y0;
    const img = tabs[active] == null ? null : shots[tabs[active]];
    ctx.fillStyle = '#0b0b0c';
    ctx.fillRect(0, y0, W, ph);
    if (site.kind === 'newtab') drawNewTab(y0, ph);
    else if (site.kind === 'watch') drawWatch(y0, ph);
    else if (ready(img)) cover(img, 0, y0, W, ph, true);
    else {
      ctx.fillStyle = '#f1f3f4';
      ctx.font = font(64, 700);
      ctx.fillText(site.title, 80, y0 + ph / 2 - 20);
      ctx.fillStyle = '#9aa0a6';
      ctx.font = font(28);
      ctx.fillText(site.sub, 80, y0 + ph / 2 + 40);
    }
    ctx.textBaseline = 'alphabetic';
    tex.needsUpdate = true;
  }
  // Callbacks setzt main.js an der äusseren Group (createObject)
  const hooks = () => g.parent?.userData ?? g.userData;
  let closeHover = -1;
  let plusHover = false;
  const changed = () => {
    draw();
    hooks().onChange?.();
  };
  const setTab = (i) => {
    if (i === active) return;
    playing = -1;
    active = i;
    changed();
  };
  const newTab = () => {
    if (tabs.length >= 6) return; // mehr passen nicht lesbar in die Leiste
    playing = -1;
    tabs.push(null);
    active = tabs.length - 1;
    changed();
  };
  const closeTab = (i) => {
    playing = -1;
    tabs.splice(i, 1);
    if (!tabs.length) tabs = [null]; // letzter Tab zu: neuer Tab bleibt offen
    if (i < active || active >= tabs.length) active = Math.max(0, active - 1);
    changed();
  };
  // Lesezeichen: ist die Seite schon offen, dorthin wechseln; sonst im aktuellen (neuen) Tab öffnen
  const openSite = (si) => {
    const open = tabs.indexOf(si);
    if (open >= 0) {
      if (tabs[active] == null) tabs.splice(active, 1), (active = tabs.indexOf(si));
      else active = open;
    } else tabs[active] = si;
    playing = -1;
    changed();
  };
  // Wo in der Tab-Leiste? { tab, close } oder { plus }
  const tabAt = (x) => {
    const tw = tabW();
    const i = Math.floor((x - TAB_X) / tw);
    if (i >= 0 && i < tabs.length) return { tab: i, close: x > TAB_X + i * tw + tw - 52 };
    const px = TAB_X + tabs.length * tw;
    if (x >= px && x <= px + 56) return { plus: true };
    return null;
  };
  // Klick auf den Bildschirm (u, v = 0..1): Tab wechseln/schliessen/öffnen, Website öffnen
  g.userData.tap = (u, v) => {
    const x = u * W;
    const y = (1 - v) * H;
    const site = siteOf();
    if (y < TAB_H + 8) {
      const t = tabAt(x);
      if (t?.plus) newTab();
      else if (t?.close) closeTab(t.tab);
      else if (t) setTab(t.tab);
    } else if (y <= TAB_H + BAR_H) {
      // Adressleiste: laufendes Video schliessen, sonst Seite in neuem Browser-Tab öffnen
      if (playing >= 0) stop();
      else if (site?.url) hooks().onAction?.('link', site.url);
    } else if (!site || site.kind === 'watch') {
      idle = 0;
      hitAt(u, v)?.act();
    } else if (site.url) hooks().onAction?.('link', site.url);
  };
  // Maus über einer Karte: Projekt oben zeigen (durchstöbern). Gibt true zurück, wenn etwas klickbar ist.
  g.userData.hover = (u, v) => {
    const y = (1 - v) * H;
    const t = y < TAB_H + 8 ? tabAt(u * W) : null;
    const ch = t?.close ? t.tab : -1;
    if (ch !== closeHover || !!t?.plus !== plusHover) {
      closeHover = ch;
      plusHover = !!t?.plus;
      draw();
    }
    if (y < TAB_H + 8) return !!t;
    const site = siteOf();
    if (site && site.kind !== 'watch') return y > TAB_H + BAR_H;
    const h = hitAt(u, v);
    if (h?.card !== undefined) {
      idle = 0;
      setFeatured(h.card);
    }
    return !!h;
  };
  // Fläche der Seite (unter Tab- und Adressleiste) in Koordinaten der Bildschirm-Plane, für das Live-iframe
  g.userData.pageRect = { half: 0.965 / 2, top: 0.545 / 2 - (0.545 * (TAB_H + BAR_H)) / H, bottom: -0.545 / 2 };
  g.userData.nextTab = () => setTab((active + 1) % tabs.length);
  g.userData.tabInfo = () => {
    const site = siteOf();
    if (!site) return { ...NEW_TAB, hint: 'Neuer Tab · Lesezeichen' };
    if (site.kind === 'watch' && playing >= 0) {
      const v = VIDEOS[playing];
      return { ...site, hint: `▶ ${v.title}`, url: `https://www.youtube-nocookie.com/embed/${v.yt}?autoplay=1&rel=0&playsinline=1` };
    }
    return site.kind === 'watch' ? { ...site, hint: `▶ ${VIDEOS[featured].title}` } : { ...site, hint: site.title };
  };
  // Nahansicht: der Bildschirm füllt das Bild
  g.userData.focusBox = () => {
    const p = g.parent;
    const k = p.scale.x;
    return { center: new THREE.Vector3(p.position.x, p.position.y + 0.52 * k, p.position.z), size: new THREE.Vector3(1.0 * k, 0.6 * k, 0.05), fill: 0.74 };
  };
  // Ohne Fokus wechseln die Tabs von selbst
  let timer = 0;
  let idle = 0; // Sekunden seit der letzten Eingabe in der Video-Ansicht
  let step = 0;
  g.userData.tick = (dt, t, s) => {
    // Video-Ansicht blättert von selbst durch die Projekte, solange niemand etwas wählt
    if (!s.focused) stop();
    if (siteOf()?.kind === 'watch' && playing < 0) {
      idle += dt;
      step += dt;
      if (step > 3.5 && idle > 8) { step = 0; setFeatured((featured + 1) % VIDEOS.length); }
    }
    if (s.focused) { timer = 0; return; }
    // Ohne Fokus: waren alle Seiten zu, kommen die Start-Tabs zurück (die Übersicht zeigt nicht nur «Neuer Tab»)
    if (!tabs.some((t) => t != null)) { tabs = SITES.map((_, i) => i); active = 0; changed(); }
    timer += dt;
    if (tabs.length > 1 && timer > (siteOf()?.kind === 'watch' ? 11 : 6)) { timer = 0; setTab((active + 1) % tabs.length); }
  };
  draw();
  return g;
}

export function macbook() {
  const g = new THREE.Group();
  const base = slab(0.34, 0.24, 0.013, 0.014, alu());
  const keys = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.115), keysMat());
  keys.name = 'keys';
  keys.rotation.x = -Math.PI / 2;
  keys.position.set(0, 0.0134, -0.04);
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.07), std('#a9acb2', { roughness: 0.25, metalness: 0.4 }));
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(0, 0.0134, 0.07);

  const lid = new THREE.Group();
  const lidBox = slab(0.34, 0.24, 0.007, 0.014, alu());
  lidBox.position.z = -0.12;
  const W = 1024;
  const H = 670; // gleiches Seitenverhältnis wie das HTML-macOS (1280 × 838)
  const { ctx, tex } = canvasTex(W, H);
  const bezel = new THREE.Mesh(new THREE.PlaneGeometry(0.33, 0.228), std('#0c0c0e', { roughness: 0.3 }));
  bezel.rotation.x = -Math.PI / 2;
  bezel.position.set(0, 0.0072, -0.12);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.316, 0.207), screenMat(tex));
  screen.rotation.x = -Math.PI / 2;
  screen.position.set(0, 0.0075, -0.122);
  screen.name = 'screen';
  lid.add(lidBox, bezel, screen);
  // Fläche für das HTML-macOS in der Nahansicht (lokale Koordinaten von «screen»)
  g.userData.pageRect = { half: 0.316 / 2, top: 0.207 / 2, bottom: -0.207 / 2 };
  // Nahansicht: der aufgeklappte Bildschirm füllt das Bild, damit das macOS lesbar ist
  g.userData.focusBox = (mobile) => {
    const k = g.parent.scale.x;
    const center = screen.getWorldPosition(new THREE.Vector3());
    if (mobile) {
      // Handy: ganz nah und gerade vor den Bildschirm (nicht schräg wie das MacBook auf dem Tisch steht)
      screen.updateWorldMatrix(true, false);
      const normal = new THREE.Vector3(0, 0, 1).transformDirection(screen.matrixWorld);
      return { center, size: new THREE.Vector3(0.318 * k, 0.21 * k, 0.05), wFill: 1, normal };
    }
    return { center, size: new THREE.Vector3(0.36 * k, 0.24 * k, 0.05), fill: 0.82 };
  };
  lid.position.set(0, 0.013, -0.12);
  g.add(base, keys, pad, lid);

  // Übersicht: verkleinerte Kopie des macOS aus src/fake-os.js (gleiche Fenster an gleicher
  // Stelle), damit beim Einblenden des HTML in der Nahansicht nichts springt.
  const CODE = [
    ['// skills.js – womit ich arbeite', '#6b7280'],
    ['const nils = {', '#e5e7eb'],
    [`  role: '${CV.role}',`, '#7dd3fc'],
    [`  based: '${CV.place}',`, '#7dd3fc'],
    ["  study: 'BSc Multimedia Production, FHGR',", '#7dd3fc'],
    ['  skills: {', '#e5e7eb'],
    ...SKILLS.map((g) => [`    ${/^\w+$/.test(g.group) ? g.group : `'${g.group}'`}: [${g.items.map((i) => `'${i}'`).join(', ')}],`, '#fca5a5']),
    ['  },', '#e5e7eb'],
    ["  now: 'Dieses Portfolio in three.js bauen',", '#7dd3fc'],
    ['};', '#e5e7eb'],
    ['', '#e5e7eb'],
    ['export default nils;', '#c4b5fd'],
  ];
  const total = CODE.reduce((n, l) => n + l[0].length, 0);
  const k = W / 1280; // Massstab gegenüber der HTML-Version
  const pct = (r) => [(r[0] / 100) * 1280 * k, (r[1] / 100) * 838 * k, (r[2] / 100) * 1280 * k, (r[3] / 100) * 838 * k];
  const ui = (px, weight = 400) => `${weight} ${px * k}px -apple-system, system-ui, sans-serif`;

  function windowFrame(x, y, w, h, dark, title) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.35)';
    ctx.shadowBlur = 30 * k;
    ctx.shadowOffsetY = 14 * k;
    rr(ctx, x, y, w, h, 11 * k);
    ctx.fillStyle = dark ? '#1e1f24' : '#f6f7f8';
    ctx.fill();
    ctx.restore();
    ctx.save();
    rr(ctx, x, y, w, h, 11 * k);
    ctx.clip();
    ctx.fillStyle = dark ? '#2a2c33' : '#e9ebed';
    ctx.fillRect(x, y, w, 38 * k);
    ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(x + (19 + i * 20) * k, y + 19 * k, 6 * k, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = dark ? '#d1d5db' : '#16181a';
    ctx.font = ui(13, 600);
    ctx.textAlign = 'center';
    ctx.fillText(title, x + w / 2, y + 24 * k);
    ctx.textAlign = 'left';
    ctx.restore();
  }

  // statischer Teil (Hintergrund, Menüleiste, Lebenslauf, Dock) einmal vorzeichnen
  const still = document.createElement('canvas');
  still.width = W;
  still.height = H;
  {
    const c = ctx;
    const g0 = c.createLinearGradient(0, 0, W * 0.6, H);
    g0.addColorStop(0, '#e9a46c');
    g0.addColorStop(0.55, '#c25a34');
    g0.addColorStop(1, '#5a2c1c');
    c.fillStyle = g0;
    c.fillRect(0, 0, W, H);
    const g1 = c.createRadialGradient(W * 0.78, H * 0.08, 0, W * 0.78, H * 0.08, W * 0.6);
    g1.addColorStop(0, 'rgba(255,217,168,.9)');
    g1.addColorStop(1, 'rgba(255,217,168,0)');
    c.fillStyle = g1;
    c.fillRect(0, 0, W, H);
    // Menüleiste
    c.fillStyle = 'rgba(252,246,240,.7)';
    c.fillRect(0, 0, W, 26 * k);
    c.fillStyle = '#16181a';
    c.font = ui(13, 600);
    c.fillText('NK   Vorschau', 14 * k, 18 * k);
    c.font = ui(13);
    c.fillText('Ablage    Bearbeiten    Darstellung    Fenster    Hilfe', 128 * k, 18 * k);
    // Schreibtisch-Icons rechts
    ['Lebenslauf.pdf', 'skills.js', 'Projekte'].forEach((n, i) => {
      const ix = W - 61 * k;
      const iy = (44 + i * 90) * k;
      c.fillStyle = i === 2 ? '#6cb8f5' : '#fff';
      rr(c, ix - 20 * k, iy, 40 * k, 50 * k, 4 * k);
      c.fill();
      c.fillStyle = '#fff';
      c.font = ui(11.5);
      c.textAlign = 'center';
      c.fillText(n, ix, iy + 68 * k);
      c.textAlign = 'left';
    });
    // Lebenslauf-Fenster (Vorschau)
    const [x, y, w, h] = pct([3, 6, 47, 85]);
    windowFrame(x, y, w, h, false, 'Lebenslauf.pdf');
    c.fillStyle = '#8e9399';
    c.fillRect(x, y + 62 * k, w, h - 62 * k);
    const px = x + 26 * k;
    const pw = w - 52 * k;
    let py = y + 84 * k;
    c.fillStyle = '#fffdf9';
    c.fillRect(px, py, pw, h - 84 * k);
    c.fillStyle = '#c25a34';
    c.beginPath();
    c.arc(px + 64 * k, py + 66 * k, 27 * k, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#fffdf9';
    c.font = ui(19, 800);
    c.textAlign = 'center';
    c.fillText('NK', px + 64 * k, py + 73 * k);
    c.textAlign = 'left';
    c.fillStyle = '#1d1a17';
    c.font = ui(25, 700);
    c.fillText(CV.name, px + 108 * k, py + 64 * k);
    c.fillStyle = '#6b635a';
    c.font = ui(13);
    c.fillText(`${CV.role} · ${CV.place}`, px + 108 * k, py + 86 * k);
    c.fillStyle = '#c25a34';
    c.fillRect(px + 38 * k, py + 108 * k, pw - 76 * k, 2 * k);
    py += 136 * k;
    c.fillStyle = '#3b352f';
    c.font = ui(13);
    wrapText(c, CV.about, px + 38 * k, py, pw - 76 * k, 18 * k);
    py += 82 * k;
    const section = (t, rows) => {
      c.fillStyle = '#c25a34';
      c.font = ui(11, 700);
      c.fillText(t.toUpperCase(), px + 38 * k, py);
      py += 22 * k;
      rows.forEach((r) => {
        c.fillStyle = '#8a8178';
        c.font = ui(12);
        c.fillText(r.when || '', px + 38 * k, py);
        c.fillStyle = '#1d1a17';
        c.font = ui(13, 600);
        c.fillText(r.what, px + 132 * k, py);
        c.fillStyle = '#6b635a';
        c.font = ui(13);
        c.fillText(r.where, px + 132 * k, py + 17 * k);
        py += 42 * k;
      });
      py += 8 * k;
    };
    section('Ausbildung', CV.education);
    section('Arbeit', CV.work);
    // Dock
    const n = 6;
    const dw = (n * 56 + (n - 1) * 7 + 18 + 7) * k;
    const dx = (W - dw) / 2;
    const dy = H - (8 + 70) * k;
    c.fillStyle = 'rgba(250,244,238,.55)';
    rr(c, dx, dy, dw, 70 * k, 18 * k);
    c.fill();
    ['#2b73c8', '#16181e', '#eceef0', '#1a1d22', '#1569d6', '#dde1e5'].forEach((col, i) => {
      c.fillStyle = col;
      rr(c, dx + (9 + i * 63 + (i === 5 ? 7 : 0)) * k, dy + 7 * k, 56 * k, 56 * k, 13 * k);
      c.fill();
    });
    still.getContext('2d').drawImage(c.canvas, 0, 0);
  }

  function draw(chars) {
    ctx.drawImage(still, 0, 0);
    const [x, y, w, h] = pct([41, 10, 50, 60]);
    windowFrame(x, y, w, h, true, 'skills.js — portfolio');
    ctx.fillStyle = '#191a1f';
    ctx.fillRect(x, y + 38 * k, 168 * k, h - 38 * k);
    ctx.font = `${14 * k}px ui-monospace, Menlo, monospace`;
    let left = chars;
    const cx = x + 168 * k;
    CODE.forEach(([line, color], i) => {
      const ly = y + (38 + 34 + 12 + 16 + i * 23) * k;
      ctx.fillStyle = '#4b5563';
      ctx.textAlign = 'right';
      ctx.fillText(String(i + 1), cx + 30 * k, ly);
      ctx.textAlign = 'left';
      if (left <= 0) return;
      const part = line.slice(0, left);
      ctx.fillStyle = color;
      ctx.fillText(part, cx + 46 * k, ly);
      if (left < line.length) {
        ctx.fillStyle = '#e5e7eb';
        ctx.fillRect(cx + 46 * k + ctx.measureText(part).width + 2 * k, ly - 14 * k, 8 * k, 17 * k);
      }
      left -= line.length;
    });
    tex.needsUpdate = true;
  }
  let lastChars = -1;
  let angle = 1.75;
  g.userData.tick = (dt, t, s) => {
    // Deckel klappt beim Hover/Fokus weiter auf
    angle = damp(angle, s.focused || s.hovered ? 1.3 : 1.68, 6, dt);
    lid.rotation.x = angle;
    const chars = Math.min(total, Math.floor((t * 16) % (total + 80)));
    if (chars !== lastChars) draw((lastChars = chars));
  };
  lid.rotation.x = angle;
  draw(0);
  return g;
}

// Visitenkarte (85 × 55 mm). Eigenes Design: public/card/front.png und public/card/back.png
// (Seitenverhältnis 85:55, z. B. 1700 × 1100 px). Fehlen die Dateien, zeichnet der Code unten eine einfache Karte.
const CARD_ART = { front: 'card/front.png', back: 'card/back.png' };
const CARD_PX = [1020, 660];

function cardArt(src, ctx, tex) {
  const img = new Image();
  img.onload = () => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(img, 0, 0, CARD_PX[0], CARD_PX[1]);
    tex.needsUpdate = true;
  };
  img.src = import.meta.env.BASE_URL + src; // fehlt die Datei, bleibt die gezeichnete Karte
}

export function card() {
  const g = new THREE.Group();
  const c = new THREE.Group();
  c.name = 'card';
  const paper = slab(0.085, 0.055, 0.0014, 0.004, std('#f4efe6', { roughness: 0.9 }));
  const { ctx, tex } = canvasTex(...CARD_PX);
  ctx.scale(3, 3); // gezeichnet wird in 340 × 220
  ctx.fillStyle = '#f4efe6';
  ctx.fillRect(0, 0, 340, 220);
  ctx.fillStyle = '#e0a23e';
  ctx.fillRect(24, 28, 46, 8);
  ctx.fillStyle = '#1d1a17';
  ctx.font = '700 30px system-ui, sans-serif';
  ctx.fillText('Nils Kindlimann', 24, 84);
  ctx.fillStyle = '#6b635a';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Media Engineer', 24, 114);
  ctx.fillText('nkstudios.ch', 24, 190);
  cardArt(CARD_ART.front, ctx, tex);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.083, 0.0537), std('#ffffff', { map: tex, roughness: 0.9 }));
  face.rotation.x = -Math.PI / 2;
  face.position.y = 0.0016;
  // Rückseite (sieht man beim Drehen). Wird bei jeder Änderung ganz neu gezeichnet:
  // gezeichnete Karte → eigenes back.png (sobald geladen) → Quest-Code obendrauf
  const { ctx: bctx, tex: btex } = canvasTex(...CARD_PX);
  let backImg = null;
  let questCode = null;
  function drawBack() {
    bctx.save();
    bctx.setTransform(3, 0, 0, 3, 0, 0); // gezeichnet wird in 340 × 220
    bctx.fillStyle = '#1d1a17';
    bctx.fillRect(0, 0, 340, 220);
    bctx.fillStyle = '#e0a23e';
    bctx.font = '800 64px system-ui, sans-serif';
    bctx.textAlign = 'center';
    bctx.fillText('NK', 170, 118);
    bctx.fillStyle = '#c9bfb2';
    bctx.font = '18px system-ui, sans-serif';
    bctx.fillText('nkstudios.ch · Zürich', 170, 168);
    if (backImg) bctx.drawImage(backImg, 0, 0, 340, 220);
    if (questCode) {
      // Quest «Wo ist Hope?»: aufgeklebter Zettel unten rechts, leicht schräg, mit Hand geschrieben.
      // Eigenes helles Papier, damit er auf jedem back.png lesbar bleibt.
      bctx.translate(268, 194);
      bctx.rotate(-0.07);
      bctx.shadowColor = 'rgba(0,0,0,0.35)';
      bctx.shadowBlur = 4;
      bctx.shadowOffsetY = 1.5;
      bctx.fillStyle = '#fff3b0';
      bctx.fillRect(-62, -18, 124, 36);
      bctx.shadowColor = 'transparent';
      bctx.textAlign = 'center';
      bctx.fillStyle = '#6b5a3a';
      bctx.font = 'italic 9.5px "Bradley Hand", "Segoe Print", "Comic Sans MS", cursive';
      bctx.fillText('Geheimprojekt:', 0, -5);
      bctx.fillStyle = '#c0392b';
      bctx.font = '700 17px "Bradley Hand", "Segoe Print", "Comic Sans MS", cursive';
      bctx.fillText(questCode, 0, 11);
    }
    bctx.restore();
    btex.needsUpdate = true;
  }
  drawBack();
  const img = new Image();
  img.onload = () => { backImg = img; drawBack(); };
  img.src = import.meta.env.BASE_URL + CARD_ART.back; // fehlt die Datei, bleibt die gezeichnete Karte
  /** Quest-Code hinten auf die Karte schreiben (null = wieder entfernen) */
  const setQuestCode = (code) => {
    if ((code || null) === questCode) return;
    questCode = code || null;
    drawBack();
  };
  g.userData.setQuestCode = setQuestCode;
  c.userData.setQuestCode = setQuestCode;
  const back = new THREE.Mesh(new THREE.PlaneGeometry(0.083, 0.0537), std('#ffffff', { map: btex, roughness: 0.9 }));
  back.rotation.set(Math.PI / 2, 0, Math.PI); // nach dem Drehen um die Längsachse richtig herum lesbar
  back.position.y = -0.0002;
  c.add(paper, face, back);
  g.add(c);
  return g;
}

export function lamp() {
  const g = new THREE.Group();
  const stem = lathe([[0, 0], [0.055, 0], [0.055, 0.008], [0.026, 0.022], [0.019, 0.1], [0.026, 0.135], [0, 0.135]], std('#efe6d8', { roughness: 0.5 }));
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    std('#f0c080', { emissive: '#ffb866', emissiveIntensity: 0.8, roughness: 0.4, side: THREE.DoubleSide }),
  );
  cap.scale.y = 0.82;
  cap.position.y = 0.125;
  cap.name = 'cap';
  cap.userData.noShadow = true;
  const light = new THREE.PointLight('#ffb866', 1.2, 3, 1.6);
  light.position.set(0, 0.17, 0);
  light.castShadow = true;
  light.shadow.mapSize.set(512, 512);
  light.name = 'light';
  g.add(stem, cap, light);
  return g;
}

export function plant() {
  const g = new THREE.Group();
  const pot = lathe([[0, 0], [0.045, 0], [0.062, 0.1], [0.066, 0.1], [0.066, 0.112], [0.056, 0.112], [0.054, 0.1], [0, 0.1]], std('#c8744f', { roughness: 0.9, side: THREE.DoubleSide }));
  const soil = new THREE.Mesh(new THREE.CircleGeometry(0.055, 20), std('#3a2a20'));
  soil.rotation.x = -Math.PI / 2;
  soil.position.y = 0.101;
  g.add(pot, soil);
  const leafGeo = new THREE.SphereGeometry(1, 12, 8);
  const greens = ['#4f7a4a', '#5d8c55', '#426b40'];
  const leaves = [];
  for (let i = 0; i < 9; i++) {
    const p = new THREE.Group();
    p.position.y = 0.1;
    p.rotation.y = (i / 9) * Math.PI * 2 + (i % 2) * 0.3;
    const lean = 0.35 + (i % 3) * 0.28;
    const len = 0.13 + (i % 4) * 0.025;
    const arm = new THREE.Group();
    arm.rotation.x = lean;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.004, len, 5), std('#3f6a3c'));
    stem.position.y = len / 2;
    const leaf = new THREE.Mesh(leafGeo, std(greens[i % 3], { roughness: 0.7 }));
    leaf.scale.set(0.038, 0.004, 0.06);
    leaf.position.set(0, len + 0.03, 0.02);
    leaf.rotation.x = 0.9;
    arm.add(stem, leaf);
    p.add(arm);
    g.add(p);
    leaves.push({ arm, lean, ph: i * 1.7 });
  }
  g.userData.tick = (dt, t) => {
    for (const l of leaves) l.arm.rotation.x = l.lean + Math.sin(t * 0.9 + l.ph) * 0.025;
  };
  return g;
}

export function mug() {
  const g = new THREE.Group();
  const body = lathe([[0, 0], [0.036, 0], [0.04, 0.008], [0.04, 0.086], [0.036, 0.086], [0.035, 0.012], [0, 0.012]], std('#e9e2d4', { roughness: 0.35, side: THREE.DoubleSide }));
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.0352, 20), std('#3b2416', { roughness: 0.2 }));
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.y = 0.074;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0055, 8, 16, Math.PI), std('#e9e2d4', { roughness: 0.35 }));
  handle.rotation.z = -Math.PI / 2;
  handle.position.set(0.04, 0.046, 0);
  g.add(body, coffee, handle);
  // Dampf
  const { ctx, tex } = canvasTex(64, 64);
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,0.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const puffs = [0, 1, 2].map((i) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    g.add(s);
    return { s, ph: i / 3 };
  });
  g.userData.tick = (dt, t) => {
    for (const p of puffs) {
      const k = (t * 0.22 + p.ph) % 1;
      p.s.position.set(Math.sin(k * 6 + p.ph * 9) * 0.012, 0.09 + k * 0.12, 0);
      p.s.scale.setScalar(0.03 + k * 0.05);
      p.s.material.opacity = Math.sin(k * Math.PI) * 0.5;
    }
  };
  return g;
}

export function mouse() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), std('#e8e6e1', { roughness: 0.3 }));
  body.scale.set(0.03, 0.017, 0.052);
  body.position.y = 0.012;
  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.005, 10), std('#2b2b2e'));
  wheel.rotation.z = Math.PI / 2;
  wheel.position.set(0, 0.027, -0.018);
  g.add(body, wheel);
  return g;
}

export function keyboard() {
  const g = new THREE.Group();
  const base = slab(0.3, 0.115, 0.008, 0.01, alu());
  const keys = new THREE.Mesh(new THREE.PlaneGeometry(0.29, 0.105), keysMat());
  keys.name = 'keys';
  keys.rotation.x = -Math.PI / 2;
  keys.position.y = 0.0084;
  g.add(base, keys);
  g.rotation.x = 0.03;
  const wrap = new THREE.Group();
  wrap.add(g);
  return wrap;
}
