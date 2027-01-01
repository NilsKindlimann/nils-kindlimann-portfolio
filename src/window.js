// Fenster mit Blick auf Zürich. Der Ausblick ist eine animierte Canvas-Textur (Himmel, Wolken, Dächer,
// Grossmünster-Türme, Regen/Schnee/Nebel) und wird vom Live-Wetter gesteuert.
// Konvention wie die anderen Objekte: Ursprung = Mitte der Unterkante, Vorderseite +Z.
import * as THREE from 'three';
import { daylight, nowMinutes } from './weather.js';
import { windowUniforms, lightMask } from './models/window-life.js';
import { DETAIL } from './models/surfaces.js';
import { tr } from './i18n.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const W = 768;
const H = 512;

// fester Zufall, damit die Skyline bei jedem Laden gleich aussieht
function rng(seed) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}

const lerp = (a, b, k) => a + (b - a) * k;
const mix = (c1, c2, k) => {
  const a = new THREE.Color(c1);
  const b = new THREE.Color(c2);
  return `#${a.lerp(b, k).getHexString()}`;
};

// Fotos vom Ausblick über die Zürcher Altstadt (generiert, alle aus derselben Perspektive):
// public/window/<jahreszeit>-<wetter>-<day|night>.jpg. Geladen wird nur das aktuelle Paar.
const base = import.meta.env.BASE_URL;
const SEASONS = ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'];
const HAVE = { winter: ['clear', 'cloudy', 'rain', 'snow'], spring: ['clear', 'cloudy', 'rain'], summer: ['clear', 'cloudy', 'rain'], autumn: ['clear', 'cloudy', 'rain'] };
function photoKey(state, month = new Date().getMonth()) {
  const season = SEASONS[month];
  let kind = state === 'clear' ? 'clear' : ['rain', 'storm', 'fog'].includes(state) ? 'rain' : state === 'snow' ? 'snow' : 'cloudy';
  if (!HAVE[season].includes(kind)) kind = kind === 'snow' ? 'cloudy' : 'cloudy';
  return `${season}-${kind}`;
}
const photoCache = new Map();
function loadPhoto(name) {
  if (!photoCache.has(name)) {
    photoCache.set(name, new Promise((res) => {
      const img = new Image();
      img.onload = () => res(img);
      img.onerror = () => res(null);
      img.src = `${base}window/${name}.jpg`;
    }));
  }
  return photoCache.get(name);
}

export function createWindow() {
  const g = new THREE.Group();
  const width = 0.9;
  const height = 0.62;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  // Ausblick (unbeleuchtet, leuchtet selbst)
  const view = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  view.position.set(0, height / 2, 0.005);
  view.name = 'screen';

  // Rahmen, Sprossen, Fensterbank
  const frameMat = new THREE.MeshStandardMaterial({ color: '#a4643a', roughness: 0.6 }); // Holzrahmen wie im Concept
  const bar = (w, h, x, y, d = 0.04) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), frameMat);
    m.position.set(x, y, 0.02);
    return m;
  };
  const t = 0.045;
  g.add(
    view,
    bar(width + t * 2, t, 0, height + t / 2),
    bar(width + t * 2, t, 0, -t / 2),
    bar(t, height, -width / 2 - t / 2, height / 2),
    bar(t, height, width / 2 + t / 2, height / 2),
    bar(0.025, height, 0, height / 2, 0.03),
    bar(width, 0.025, 0, height * 0.62, 0.03),
  );
  const sill = new THREE.Mesh(new THREE.BoxGeometry(width + 0.2, 0.03, 0.12), frameMat);
  sill.position.set(0, -t - 0.015, 0.06);
  sill.receiveShadow = true;
  g.add(sill);

  // ---------- Vorhang: zwei Stoffbahnen, per Ziehen zu öffnen ----------
  // Jede Bahn hat ihren Ursprung an der Aussenkante; Öffnen = in x stauchen, Falten werden tiefer.
  const rodY = height + t + 0.07;
  // Vorhang vor Fensterbank (bis z 0.12) und Wetter-Display (bis ~0.095) hängen: die Falten schwingen
  // beim Öffnen bis ±3.6 cm in der Tiefe und gingen vorher durch beide hindurch.
  const curtainZ = 0.165;
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, width + 0.34, 8), new THREE.MeshStandardMaterial({ color: '#8a5531', roughness: 0.5 }));
  rod.rotation.z = Math.PI / 2;
  rod.position.set(0, rodY, curtainZ);
  g.add(rod);
  for (const sx of [-1, 1]) { // Wandhalter für die Stange
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, curtainZ), rod.material);
    bracket.position.set(sx * (width / 2 + 0.14), rodY, curtainZ / 2);
    g.add(bracket);
  }

  const clothMat = new THREE.MeshStandardMaterial({ color: '#dccab0', roughness: 0.95, side: THREE.DoubleSide }); // Leinen
  const panelW = width / 2 + t + 0.06;
  const panelH = rodY + t + 0.02;
  const curtains = [];
  for (const side of [-1, 1]) {
    const geo = new THREE.PlaneGeometry(panelW, panelH, 28, 1);
    geo.translate(-side * panelW / 2, -panelH / 2, 0); // Ursprung an der Aussenkante oben
    const base = Float32Array.from(geo.attributes.position.array);
    const m = new THREE.Mesh(geo, clothMat);
    m.position.set(side * (width / 2 + t + 0.1), rodY, curtainZ);
    m.castShadow = true;
    m.name = side < 0 ? 'curtain-L' : 'curtain-R';
    m.userData.curtain = side;
    curtains.push({ m, base, side });
    g.add(m);
  }
  let curtainOpen = 0;
  function setCurtain(a) {
    curtainOpen = Math.min(1, Math.max(0, a));
    const sx = 1 - curtainOpen * 0.8;
    const depth = 0.008 + curtainOpen * 0.028;
    for (const c of curtains) {
      const pos = c.m.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x0 = c.base[i * 3];
        const u = Math.abs(x0) / panelW; // 0 = Aussenkante, 1 = Mitte
        pos.setX(i, x0 * sx);
        pos.setZ(i, Math.sin(u * Math.PI * 9) * depth);
      }
      pos.needsUpdate = true;
      c.m.geometry.computeVertexNormals();
      c.m.geometry.computeBoundingSphere();
    }
  }

  // ---------- Wetter-Display auf der Fensterbank (Ort, Temperatur, Zeit) ----------
  const dCanvas = document.createElement('canvas');
  dCanvas.width = 512; // doppelte Auflösung, damit Schrift aus der Distanz nicht flimmert
  dCanvas.height = 256;
  const dctx = dCanvas.getContext('2d');
  const dTex = new THREE.CanvasTexture(dCanvas);
  dTex.colorSpace = THREE.SRGBColorSpace;
  dTex.anisotropy = 8;
  const display = new THREE.Group();
  display.name = 'display';
  const dBody = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.09, 0.025), new THREE.MeshStandardMaterial({ color: '#2a2a2d', roughness: 0.4 }));
  dBody.castShadow = true;
  const dScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.155, 0.0775), new THREE.MeshBasicMaterial({ map: dTex, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  // Abstand zur Gehäusefront: bei 0.1 mm kämpfen beide Flächen um die Tiefe (Z-Fighting) und flackern
  dScreen.position.z = 0.0125 + 0.0015;
  display.add(dBody, dScreen);
  display.position.set(width / 2 - 0.05, -t + 0.045, 0.08);
  display.rotation.x = -0.12;
  g.add(display);

  // Wettersymbole selbst gezeichnet statt Emoji: sehen auf jedem System gleich aus, nachts mit Mond
  function sun(x, y, r) {
    dctx.fillStyle = '#ffc94a';
    dctx.beginPath(); dctx.arc(x, y, r, 0, Math.PI * 2); dctx.fill();
    dctx.strokeStyle = '#ffc94a'; dctx.lineWidth = r * 0.22; dctx.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      dctx.beginPath();
      dctx.moveTo(x + Math.cos(a) * r * 1.35, y + Math.sin(a) * r * 1.35);
      dctx.lineTo(x + Math.cos(a) * r * 1.75, y + Math.sin(a) * r * 1.75);
      dctx.stroke();
    }
  }
  function moon(x, y, r) {
    dctx.save();
    dctx.fillStyle = '#e8ecf5';
    dctx.beginPath(); dctx.arc(x, y, r, 0, Math.PI * 2); dctx.fill();
    dctx.globalCompositeOperation = 'destination-out';
    dctx.beginPath(); dctx.arc(x + r * 0.55, y - r * 0.35, r * 0.85, 0, Math.PI * 2); dctx.fill();
    dctx.restore();
  }
  function cloud(x, y, s, color) {
    dctx.fillStyle = color;
    dctx.beginPath();
    dctx.arc(x - s * 0.55, y + s * 0.1, s * 0.42, 0, Math.PI * 2);
    dctx.arc(x, y - s * 0.15, s * 0.58, 0, Math.PI * 2);
    dctx.arc(x + s * 0.6, y + s * 0.12, s * 0.4, 0, Math.PI * 2);
    dctx.rect(x - s * 0.55, y + s * 0.1, s * 1.15, s * 0.42);
    dctx.fill();
  }
  function drops(x, y, s, color, snow) {
    dctx.fillStyle = color; dctx.strokeStyle = color; dctx.lineWidth = s * 0.09; dctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      const dx = x + i * s * 0.42, dy = y + (i === 0 ? s * 0.18 : 0);
      if (snow) { dctx.beginPath(); dctx.arc(dx, dy, s * 0.09, 0, Math.PI * 2); dctx.fill(); }
      else { dctx.beginPath(); dctx.moveTo(dx, dy); dctx.lineTo(dx - s * 0.1, dy + s * 0.28); dctx.stroke(); }
    }
  }
  function drawIcon(state, night, x, y) {
    const s = 64;
    const sky = (dx, dy, r) => (night ? moon(x + dx, y + dy, r) : sun(x + dx, y + dy, r));
    if (state === 'clear') return sky(0, 0, night ? 30 : 24);
    if (state === 'cloudy') { sky(-16, -16, night ? 22 : 17); return cloud(x + 8, y + 10, s * 0.62, '#d9dee6'); }
    if (state === 'fog') {
      dctx.strokeStyle = '#aab3bf'; dctx.lineWidth = 7; dctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) { dctx.beginPath(); dctx.moveTo(x - 34 + i * 6, y - 18 + i * 18); dctx.lineTo(x + 34 - i * 4, y - 18 + i * 18); dctx.stroke(); }
      return;
    }
    const dark = state === 'storm' ? '#7f8894' : '#c3cad4';
    cloud(x, y - 8, s * 0.68, dark);
    if (state === 'rain') drops(x, y + 30, s * 0.6, '#5fb4ff');
    if (state === 'snow') drops(x, y + 32, s * 0.6, '#ffffff', true);
    if (state === 'storm') {
      dctx.fillStyle = '#ffd34a';
      dctx.beginPath(); dctx.moveTo(x + 4, y + 18); dctx.lineTo(x - 12, y + 44); dctx.lineTo(x, y + 44); dctx.lineTo(x - 8, y + 64); dctx.lineTo(x + 14, y + 36); dctx.lineTo(x + 2, y + 36); dctx.closePath(); dctx.fill();
    }
  }
  function drawDisplay() {
    if (!weather) return;
    const night = daylight(weather) < 0.3;
    dctx.setTransform(2, 0, 0, 2, 0, 0); // gezeichnet in 256×128, Canvas ist 512×256
    dctx.fillStyle = '#10141a';
    dctx.fillRect(0, 0, 256, 128);
    dctx.fillStyle = '#7fd1ff';
    dctx.font = '600 20px system-ui, sans-serif';
    dctx.textBaseline = 'top';
    dctx.fillText(tr('weather.caps'), 14, 12);
    const m = Math.floor(nowMinutes(weather));
    const hhmm = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    dctx.textAlign = 'right';
    dctx.fillStyle = '#9aa7b4';
    dctx.fillText(hhmm, 242, 12);
    dctx.textAlign = 'left';
    dctx.fillStyle = '#ffffff';
    dctx.font = '700 64px system-ui, sans-serif';
    dctx.fillText(weather.temp == null ? '--°' : `${weather.temp}°`, 12, 44);
    drawIcon(weather.state ?? 'overcast', night, 206, 78);
    dctx.setTransform(1, 0, 0, 1, 0, 0);
    dTex.needsUpdate = true;
  }

  // Skyline einmal berechnen
  const r = rng(42);
  const roofs = [];
  let x = -10;
  while (x < W + 10) {
    const w = 18 + r() * 34;
    roofs.push({ x, w, h: 22 + r() * 38, peak: r() > 0.45, lights: Array.from({ length: 3 }, () => ({ dx: r(), dy: r(), on: r() > 0.5 })) });
    x += w - 2;
  }
  const flakes = Array.from({ length: 260 }, () => ({ x: r() * W, y: r() * H, s: 0.5 + r() }));

  let weather = null;
  let time = 0;
  let flash = 0;
  let acc = 0;
  // aktuelles Fotopaar (Tag/Nacht); null = gezeichneter Ausblick als Rückfall
  let photo = null;
  let photoFor = '';
  const life = DETAIL ? windowUniforms() : null; // Stadtlichter, Tropfen, Schnee am Rand (models/window-life.js)
  function pickPhoto() {
    const key = photoKey(weather?.state);
    if (key === photoFor) return;
    photoFor = key;
    const pair = (k) => Promise.all([loadPhoto(`${k}-day`), loadPhoto(`${k}-night`)]);
    pair(key)
      // fehlt ein Paar (z. B. Frühling noch nicht generiert), nimm dasselbe Wetter im Sommer
      .then(([day, night]) => (day && night ? [day, night] : pair(key.replace(/^\w+-/, 'summer-'))))
      .then(([day, night]) => {
        if (photoFor !== key) return;
        photo = day && night ? { day, night } : null;
        if (life && photo) { life.uLights.value.dispose(); life.uLights.value = lightMask(night, cover); }
        draw();
      });
  }
  // Bild füllt die Fläche (wie CSS object-fit: cover), Ausschnitt etwas oberhalb der Mitte (Türme)
  function cover(c, img, cw = W, ch = H) {
    const k = Math.max(cw / img.width, ch / img.height);
    const w = img.width * k;
    const h = img.height * k;
    c.drawImage(img, (cw - w) / 2, (ch - h) * 0.4, w, h);
  }
  function drawPhoto(d, dusk) {
    ctx.globalAlpha = 1;
    cover(ctx, photo.day);
    // Nacht über den Tag blenden; in der Dämmerung zusätzlich warmes Licht am Horizont
    ctx.globalAlpha = Math.min(1, Math.max(0, 1 - d));
    cover(ctx, photo.night);
    ctx.globalAlpha = 1;
    if (dusk > 0.02) {
      const g = ctx.createLinearGradient(0, 0, 0, H * 0.7);
      g.addColorStop(0, `rgba(70,50,110,${0.25 * dusk})`);
      g.addColorStop(1, `rgba(255,140,70,${0.35 * dusk})`);
      ctx.globalCompositeOperation = 'soft-light';
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  function drawWeatherFx(d, state) {
    // Niederschlag
    if (state === 'rain' || state === 'storm') {
      ctx.strokeStyle = d > 0.3 ? 'rgba(220,230,240,0.55)' : 'rgba(160,180,210,0.45)';
      // zwei Schichten: fern dünn und blass, nah etwas kräftiger. Die Striche neigen sich in Fallrichtung
      for (const near of [false, true]) {
        ctx.globalAlpha = near ? 0.6 : 0.4;
        ctx.lineWidth = near ? 0.9 : 0.55;
        ctx.beginPath();
        for (const f of flakes.slice(0, 200)) {
          if (f.s > 1 !== near) continue;
          const fy = (f.y * 2 + time * 520 * f.s) % H;
          const fx = (f.x * 2 + time * 60) % W;
          const len = (near ? 20 : 12) * f.s;
          ctx.moveTo(fx, fy);
          ctx.lineTo(fx + len * 0.115, fy + len);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    if (state === 'snow') {
      // ferne Flocken klein und blass, nahe grösser; nachts nehmen sie das Dunkel der Stadt an
      ctx.fillStyle = d > 0.3 ? '#ffffff' : '#c3cbdc';
      for (const f of flakes) {
        ctx.globalAlpha = 0.25 + 0.4 * (f.s - 0.5);
        const fy = (f.y * 2 + time * 44 * f.s) % H;
        const fx = (f.x * 2 + Math.sin(time + f.y) * 16) % W;
        ctx.beginPath();
        ctx.arc(fx, fy, 0.5 + 1.25 * (f.s - 0.5) ** 2 + 0.35 * f.s, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    if (state === 'fog') {
      ctx.fillStyle = `rgba(200,205,210,${(photo ? 0.18 : 0.45) + d * 0.2})`;
      ctx.fillRect(0, 0, W, H);
    }
    if (state === 'storm') {
      if (flash <= 0 && Math.random() < 0.004) flash = 0.25;
      if (flash > 0) {
        ctx.fillStyle = `rgba(255,255,255,${flash * 2})`;
        ctx.fillRect(0, 0, W, H);
      }
    }
  }

  function draw() {
    if (!weather) return;
    const d = daylight(weather);
    const cloud = weather.cloud ?? 0.5;
    const state = weather.state;
    const tMin = nowMinutes(weather);
    const dusk = Math.max(0, 1 - Math.min(Math.abs(tMin - weather.sunrise), Math.abs(tMin - weather.sunset)) / 70) * (1 - cloud * 0.6);
    const grey = Math.min(1, cloud * 0.8 + (['rain', 'snow', 'storm', 'fog'].includes(state) ? 0.35 : 0));

    if (photo) {
      drawPhoto(d, dusk);
      drawWeatherFx(d, state);
      tex.needsUpdate = true;
      return;
    }

    // Himmel
    const topDay = mix('#4a90c2', '#8d96a0', grey);
    const horDay = mix('#a9d6ef', '#c3c8cd', grey);
    const top = mix(mix('#0b1026', '#3d405b', dusk), topDay, d);
    const hor = mix(mix('#1c2541', '#f4a261', dusk), horDay, d);
    const sky = ctx.createLinearGradient(0, 0, 0, H * 0.75);
    sky.addColorStop(0, top);
    sky.addColorStop(1, hor);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Sonne / Mond (Position grob über den Tag)
    const dayPos = (tMin - weather.sunrise) / Math.max(1, weather.sunset - weather.sunrise);
    if (cloud < 0.85) {
      ctx.globalAlpha = 1 - cloud;
      if (d > 0.05) {
        ctx.fillStyle = mix('#ffd27a', '#fff6d5', d);
        ctx.beginPath();
        ctx.arc(lerp(W * 0.1, W * 0.9, Math.min(1, Math.max(0, dayPos))), H * (0.55 - Math.sin(Math.PI * Math.min(1, Math.max(0, dayPos))) * 0.4), 14, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#e8e6dc';
        ctx.beginPath();
        ctx.arc(W * 0.78, H * 0.22, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = top;
        ctx.beginPath();
        ctx.arc(W * 0.78 + 5, H * 0.22 - 3, 9, 0, Math.PI * 2);
        ctx.fill();
        // Sterne
        ctx.fillStyle = '#ffffff';
        for (let i = 0; i < 30; i++) ctx.fillRect((i * 97) % W, (i * 53) % (H * 0.5), 1.2, 1.2);
      }
      ctx.globalAlpha = 1;
    }

    // Wolken (Anzahl/Deckkraft nach cloud_cover), ziehen langsam
    const cloudCol = d > 0.3 ? mix('#ffffff', '#9aa1a8', grey) : mix('#2a3150', '#5a5f6a', dusk);
    const n = Math.round(cloud * 9);
    for (let i = 0; i < n; i++) {
      const cx = ((i * 71 + time * (6 + i)) % (W + 160)) - 80;
      const cy = 20 + ((i * 37) % 70);
      ctx.fillStyle = cloudCol;
      ctx.globalAlpha = 0.55 + cloud * 0.4;
      for (const [ox, oy, rr] of [[0, 0, 22], [20, -8, 18], [40, 0, 20], [22, 6, 20]]) {
        ctx.beginPath();
        ctx.ellipse(cx + ox, cy + oy, rr * 1.2, rr * 0.7, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // Hügel (Uetliberg) und Dächer
    ctx.fillStyle = mix(mix('#141a2e', '#3b4252', dusk), mix('#5b7a6a', '#7d8a86', grey), d);
    ctx.beginPath();
    ctx.moveTo(0, H * 0.7);
    for (let i = 0; i <= W; i += 16) ctx.lineTo(i, H * 0.62 - Math.sin(i / 70) * 14 - (i / W) * 18);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.fill();

    const house = mix('#0c0f1c', mix('#8b6f5c', '#7a746f', grey), d);
    const base = H;
    for (const h of roofs) {
      ctx.fillStyle = house;
      ctx.fillRect(h.x, base - h.h, h.w, h.h);
      if (h.peak) {
        ctx.beginPath();
        ctx.moveTo(h.x - 2, base - h.h);
        ctx.lineTo(h.x + h.w / 2, base - h.h - 12);
        ctx.lineTo(h.x + h.w + 2, base - h.h);
        ctx.fill();
      }
      if (d < 0.5) {
        ctx.fillStyle = '#ffc96b';
        for (const l of h.lights) if (l.on) ctx.fillRect(h.x + 4 + l.dx * (h.w - 10), base - h.h + 6 + l.dy * (h.h - 14), 4, 5);
      }
    }
    // Grossmünster: zwei Türme mit Kuppelhauben
    const gx = W * 0.62;
    ctx.fillStyle = mix('#0a0d18', mix('#cbbfa8', '#9d978d', grey), d);
    for (const ox of [0, 26]) {
      ctx.fillRect(gx + ox, base - 120, 18, 120);
      ctx.beginPath();
      ctx.moveTo(gx + ox - 2, base - 120);
      ctx.quadraticCurveTo(gx + ox + 9, base - 150, gx + ox + 20, base - 120);
      ctx.fill();
    }

    drawWeatherFx(d, state);
    tex.needsUpdate = true;
  }

  let dAcc = 0;
  function update(dt) {
    time += dt;
    if (life && weather && !calm.matches) {
      life.uLifeT.value = time;
      const wet = { rain: 1, storm: 1 }[weather.state] ?? 0;
      life.uRain.value += (wet - life.uRain.value) * Math.min(1, dt * 0.8); // Scheibe wird langsam nass und trocknet wieder
    }
    dAcc += dt;
    if (dAcc > 20) { dAcc = 0; drawDisplay(); }
    flash = Math.max(0, flash - dt);
    acc += dt;
    // ~24 fps reichen für den Ausblick
    // Fotos ohne Niederschlag ändern sich kaum: dann nur alle paar Sekunden neu zeichnen
    const animated = !photo || ['rain', 'storm', 'snow'].includes(weather?.state);
    if (acc >= (animated ? 1 / 24 : 4)) {
      acc = 0;
      draw();
    }
  }

  function setWeather(w) {
    weather = w;
    if (life) {
      life.uNight.value = 1 - daylight(w);
      life.uSnow.value = w.state === 'snow' ? 1 : 0;
      if (calm.matches) life.uRain.value = w.state === 'rain' || w.state === 'storm' ? 1 : 0;
    }
    pickPhoto();
    draw();
    drawDisplay();
  }

  setCurtain(0.5); // halb offen: Ausblick und Lichtstrahlen sind gleich sichtbar
  g.userData.life = life;
  g.userData.update = update;
  g.userData.setWeather = setWeather;
  g.userData.setCurtain = setCurtain;
  g.userData.getCurtain = () => curtainOpen;
  g.userData.curtains = curtains.map((c) => c.m);
  return g;
}
