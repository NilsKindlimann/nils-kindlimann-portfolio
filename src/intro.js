// Einstieg: Das Ladebild (index.html) ist der Bildschirmschoner des MacBooks. Steht die Szene, sitzt die Kamera so
// nah vor dem MacBook, dass dessen Bildschirm die Ansicht genau füllt. Dann fliegt sie in einem Zug hinaus in die
// Übersicht; unterwegs verschwindet der Bildschirmschoner und der Schreibtisch des MacBooks baut sich auf.
//
// Damit man den Wechsel von HTML zu 3D nicht sieht, liegt .loader-stage beim Abflug noch deckungsgleich auf dem
// 3D-Bildschirm (Homographie) und blendet dort aus. Darunter ist auf der Bildtextur dasselbe gezeichnet.
//
// Klick, Antippen oder Taste springt ans Ende. «Bewegung reduzieren»: nur Überblenden. Geht etwas schief, geht das
// Ladebild einfach auf. ?intro=0 startet ohne Flug, ?intro=hold bleibt vor dem Bildschirm stehen (zum Vergleichen).
import * as THREE from 'three';
import { homography, cssMatrix, screenCorners } from './homography.js';
import { picturesReady } from './mac-paint.js';
import { isMobileLayout } from './camera.js';
import { loaderFull, loaderDone } from './loader.js';

const FLIGHT = 3.3; // Sekunden
const FADE = [0.6, 1]; // so lange liegt das HTML darüber: sein Logo ist gestochen scharf, das auf der Textur nicht
const BUILD = 0.65; // ab hier baut sich der Schreibtisch auf
const BUILD_LEN = 2.1;
const GIVE_UP = 12; // so viele Sekunden darf der Einstieg höchstens dauern, dann geht die Seite trotzdem auf
const SAVER = { mid: '#2e231b', edge: '#1b1714', edgeAt: 0.72, mark: '#dfd6c9', word: '#dfd6c9' }; // wie in index.html

const ARC = new THREE.Vector3(0.16, 0.16, 0);

const clamp = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };
const easeOut = (x) => 1 - (1 - clamp(x)) ** 3;
const spring = (x) => { const t = clamp(x) - 1; return 1 + 2.2 * t ** 3 + 1.2 * t ** 2; }; // schwingt leicht über
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
const frame = () => new Promise((r) => { requestAnimationFrame(r); });

// Die Szene läuft durch das ACES-Tonemapping, das HTML nicht. unTone rechnet zurück: diese Farbe auf dem
// 3D-Bildschirm sieht danach aus wie `css` im HTML. (Umkehrung von ACESFilmicToneMapping in three.js)
const ACES_IN = new THREE.Matrix3().fromArray([0.59719, 0.076, 0.0284, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777]).invert();
const ACES_OUT = new THREE.Matrix3().fromArray([1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602]).invert();
function unTone(css) {
  const c = new THREE.Color(css);
  const v = new THREE.Vector3(c.r, c.g, c.b).applyMatrix3(ACES_OUT);
  const back = (y) => {
    const a = 1 - 0.983729 * y;
    const b = 0.0245786 - 0.432951 * y;
    return (-b + Math.sqrt(b * b + 4 * a * (0.000090537 + 0.238081 * y))) / (2 * a);
  };
  v.set(back(v.x), back(v.y), back(v.z)).applyMatrix3(ACES_IN).multiplyScalar(0.6);
  return `#${c.setRGB(clamp(v.x), clamp(v.y), clamp(v.z)).getHexString()}`;
}

// Farbverlauf wie im CSS: Hex-Farben kanalweise mischen
const mix = (a, b, k) => `#${[1, 3, 5].map((i) => {
  const [x, y] = [a, b].map((c) => parseInt(c.slice(i, i + 2), 16));
  return Math.round(x + (y - x) * k).toString(16).padStart(2, '0');
}).join('')}`;

/**
 * rig, camera: Kamera · macbook: Objekt auf dem Tisch · os: Zugriff auf den MacBook-Schreibtisch (fake-os.js, forIntro)
 * run() startet, update(dt) läuft jedes Bild nach rig.update, done ist erfüllt, sobald die Übersicht steht.
 */
export function createIntro({ camera, rig, macbook, os, overview }) {
  const loader = document.querySelector('#loader');
  const stage = loader?.querySelector('.loader-stage');
  const test = new URLSearchParams(location.search).get('intro');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const v = new THREE.Vector3();
  let state = 'load'; // load → hold (Kamera klebt am Bildschirm) → fly → done
  let pose = null; // Ansicht, auf der die Kamera beim Vorbereiten steht
  let t = 0;
  let saver = null; // Bildschirmschoner: { back, logo }, zwei Canvas
  let desk = null; // Schreibtisch in Schichten
  let box = null; // Grösse von .loader-stage in Pixeln
  let settle;
  const done = new Promise((r) => { settle = r; });
  document.body.classList.add('intro');

  // Alles, was am Ende gilt, egal auf welchem Weg man dort ankommt
  function finish() {
    if (state === 'done') return;
    const flown = state === 'fly';
    state = 'done';
    removeEventListener('keydown', onKey, true);
    if (saver) { os.paint(); matt(0); }
    saver = null;
    desk = null;
    if (flown && stage) stage.style.visibility = 'hidden';
    loaderDone();
    document.body.classList.remove('intro');
    document.body.classList.add('intro-end');
    setTimeout(() => document.body.classList.remove('intro-end'), 900);
    settle();
  }
  function skip() {
    if (state === 'done') return;
    rig.set(overview());
    finish();
  }
  function fail(err) {
    console.warn('[intro] übersprungen', err);
    skip();
  }
  function onKey(e) {
    if (state !== 'fly' || e.metaKey || e.ctrlKey || e.altKey || ['Shift', 'Meta', 'Control', 'Alt'].includes(e.key)) return;
    e.stopPropagation(); // die Taste überspringt nur, sie blättert nicht schon zum nächsten Objekt
    if (e.key !== 'Tab') e.preventDefault();
    skip();
  }
  addEventListener('keydown', onKey, true);
  loader?.addEventListener('click', () => { if (state === 'fly') skip(); }); // liegt bis zum Schluss über der Szene
  addEventListener('resize', () => { if (state === 'hold') measure(); });

  // ---------- Kamera ----------
  // Gerade vor dem Bildschirm, so weit weg, dass er genauso gross erscheint wie .loader-stage
  function measure() {
    camera.aspect = innerWidth / innerHeight;
    os.screen.updateWorldMatrix(true, false);
    const at = (x, y) => os.screen.localToWorld(new THREE.Vector3(x, y, 0));
    const mid = (os.rect.top + os.rect.bottom) / 2;
    const center = at(0, mid);
    const width = at(os.rect.half, mid).distanceTo(at(-os.rect.half, mid));
    const height = at(0, os.rect.top).distanceTo(at(0, os.rect.bottom));
    const w = stage.getBoundingClientRect().width;
    box = { w, h: (w * height) / width }; // genaues Seitenverhältnis des Modells, das Logo bleibt in der Mitte
    stage.style.height = `${box.h}px`;
    const { fov } = overview();
    const dist = (width * innerWidth) / (box.w * 2 * Math.tan(THREE.MathUtils.degToRad(fov / 2)) * camera.aspect);
    const normal = new THREE.Vector3(0, 0, 1).transformDirection(os.screen.matrixWorld);
    pose = { pos: center.clone().addScaledVector(normal, dist), target: center, fov };
  }
  // Der Bildschirm soll gleichmässig kleiner werden: Abstand wächst exponentiell statt linear
  function pullBack() {
    const o = overview();
    const ratio = o.pos.distanceTo(pose.target) / pose.pos.distanceTo(pose.target);
    return (x) => (ratio ** smooth(x) - 1) / (ratio - 1);
  }

  // ---------- Bildschirm ----------
  // 1 = Glas ohne Spiegelung (schwarzes «Metall» spiegelt nichts), sonst wäre das Schwarz heller als im HTML
  const matt = (k) => { os.screen.material.metalness = k; };
  const canvas = () => os.screen.material.emissiveMap.image;
  const area = (c) => { // Arbeitsfläche in der Textur, rundum liegt schwarzes Glas
    const x = (c.width * os.pad.x) / 2;
    const y = (c.height * os.pad.y) / 2;
    return { x, y, w: c.width - 2 * x, h: c.height - 2 * y };
  };
  const like = (c) => Object.assign(document.createElement('canvas'), { width: c.width, height: c.height });
  function clipTo(ctx, r, rad) { ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, rad); ctx.clip(); }

  async function paintSaver() {
    const back = like(canvas());
    const ctx = back.getContext('2d');
    const a = area(back);
    clipTo(ctx, a, os.radius * a.w);
    ctx.translate(a.x, a.y);
    ctx.scale(a.w / box.w, a.h / box.h); // ab hier in Pixeln des Ladebilds
    const g = ctx.createRadialGradient(box.w / 2, box.h / 2, 0, box.w / 2, box.h / 2, box.w / 2);
    for (let i = 0; i <= 8; i++) g.addColorStop((i / 8) * SAVER.edgeAt, unTone(mix(SAVER.mid, SAVER.edge, i / 8)));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, box.w, box.h);
    // Logo aus dem Ladebild: gleiche Pfade, gleicher Platz
    const svg = stage.querySelector('.nk-line').cloneNode(true);
    const [s, l] = [stage.getBoundingClientRect(), stage.querySelector('.nk-line').getBoundingClientRect()];
    svg.removeAttribute('class');
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    svg.setAttribute('width', Math.ceil(l.width * 2));
    svg.setAttribute('height', Math.ceil(l.height * 2));
    svg.querySelector('.nk-mark').setAttribute('fill', unTone(SAVER.mark));
    svg.querySelector('.nk-word').setAttribute('fill', unTone(SAVER.word));
    const im = new Image();
    const loaded = new Promise((ok, no) => { im.onload = ok; im.onerror = () => no(new Error('Logo')); });
    im.src = `data:image/svg+xml,${encodeURIComponent(svg.outerHTML)}`;
    await loaded;
    const logo = like(back);
    const lc = logo.getContext('2d');
    lc.setTransform(ctx.getTransform());
    lc.drawImage(im, l.left - s.left, l.top - s.top, l.width, l.height);
    return { back, logo };
  }

  // Schreibtisch dreimal zeichnen: nur Hintergrund, ohne Fenster und Dock-Symbole, fertig. Im Flug werden daraus nur
  // noch Ausschnitte kopiert, das kostet fast nichts.
  async function paintDesk() {
    const layer = async (without) => { const c = like(canvas()); os.draw(c, without); await frame(); return c; };
    // Zeichnen stösst das Laden der Bilder an (Hintergrund, Symbole). Zweimal, weil die Dock-Symbole am Anfang noch
    // ihre Grösse wechseln (Übergang von 0.16 s) und danach andere Bilder brauchen.
    for (let i = 0; i < 2; i++) {
      os.draw(like(canvas()));
      await Promise.race([picturesReady(), wait(2000)]);
      if (i === 0) await wait(220);
    }
    const a = area(canvas());
    const at = (sel) => os.places(sel).map((r) => ({ x: a.x + r.x * a.w, y: a.y + r.y * a.h, w: r.w * a.w, h: r.h * a.h, r: r.r * a.w }));
    return {
      wall: await layer('.fos-menu, .fos-dock, .fos-icons, .fos-widget, .fos-win'),
      bare: await layer('.fos-dock > *, .fos-win'),
      full: await layer(''),
      menu: at('.fos-menu'), dock: at('.fos-dock'), icons: at('.fos-dock > *'), things: at('.fos-icons, .fos-widget'), wins: at('.fos-win'),
    };
  }

  // Ausschnitt r der Schicht `from` zeichnen, verschoben um dy, vergrössert um k (Mitte bleibt), mit Deckkraft
  function piece(ctx, from, r, { dy = 0, k = 1, alpha = 1 } = {}) {
    if (alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = clamp(alpha);
    ctx.translate(r.x + r.w / 2, r.y + r.h / 2 + dy);
    ctx.scale(k, k);
    ctx.translate(-r.x - r.w / 2, -r.y - r.h / 2);
    clipTo(ctx, r, r.r);
    ctx.drawImage(from, r.x, r.y, r.w, r.h, r.x, r.y, r.w, r.h);
    ctx.restore();
  }

  // b = Sekunden seit Beginn des Aufbaus (negativ: nur Bildschirmschoner)
  function paint(b) {
    const c = canvas();
    const ctx = c.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    if (b > 0) {
      const a = area(c);
      ctx.drawImage(desk.wall, 0, 0);
      ctx.save();
      clipTo(ctx, a, os.radius * a.w);
      const from = (start, len) => clamp((b - start) / len);
      for (const r of desk.menu) piece(ctx, desk.bare, r, { dy: -r.h * (1 - easeOut(from(0.2, 0.4))) });
      for (const r of desk.things) piece(ctx, desk.bare, r, { alpha: from(0.65, 0.45), k: 0.94 + 0.06 * easeOut(from(0.65, 0.45)) });
      for (const r of desk.dock) piece(ctx, desk.bare, r, { dy: (a.y + a.h - r.y) * (1 - easeOut(from(0.3, 0.45))) });
      desk.icons.forEach((r, i) => {
        const p = from(0.5 + i * 0.07, 0.42);
        piece(ctx, desk.full, r, { dy: r.h * 1.1 * (1 - spring(p)), alpha: p * 3 });
      });
      for (const r of desk.wins) piece(ctx, desk.full, r, { alpha: from(1.15, 0.3), k: 0.82 + 0.18 * spring(from(1.15, 0.5)) });
      ctx.globalAlpha = from(BUILD_LEN - 0.35, 0.35); // Schatten und Kleinigkeiten
      ctx.drawImage(desk.full, 0, 0);
      ctx.restore();
    }
    // Bildschirmschoner darüber: zuerst geht das Logo, dann der dunkle Grund
    for (const [layer, alpha] of [[saver.back, 1 - smooth((b - 0.12) / 0.5)], [saver.logo, 1 - smooth(b / 0.3)]]) {
      ctx.globalAlpha = alpha;
      if (alpha > 0) ctx.drawImage(layer, 0, 0);
    }
    ctx.globalAlpha = 1;
    os.screen.material.emissiveMap.needsUpdate = true;
  }

  // ---------- Ablauf ----------
  async function run() {
    if (!loader || !stage) return finish();
    if (calm || test === '0') { await frame(); await frame(); await loaderFull(); return finish(); }
    // Notbremse. Zählt nur, solange die Seite sichtbar ist: im Hintergrund stehen die Bilder still.
    let secs = 0;
    const guard = setInterval(() => { if (!document.hidden && test !== 'hold' && ++secs > GIVE_UP) skip(); }, 1000);
    done.then(() => clearInterval(guard));
    try {
      macbook.userData.tick?.(10, 0, {}); // Deckel in Ruhelage, sonst wandert der Bildschirm noch
      await frame();
      await frame(); // Übersicht ist einmal ganz gezeichnet: Shader und Texturen sind bereit
      measure();
      const [shot] = await Promise.all([paintSaver(), paintDesk().then((d) => { desk = d; }), loaderFull()]);
      if (state === 'done') return;
      saver = shot;
      paint(-1);
      matt(1);
      state = 'hold';
      // Alle Blicke des Flugs hinter dem Ladebild schon einmal zeichnen, danach warten, bis die Bilder flüssig kommen
      const near = pose;
      const o = overview();
      for (const k of [0.6, 0.25, 0.08]) {
        pose = { pos: near.pos.clone().lerp(o.pos, k), target: near.target.clone().lerp(o.target, k), fov: o.fov };
        await frame();
        await frame();
      }
      measure();
      for (let calmFrames = 0, last = performance.now(), n = 0; calmFrames < 6 && n < 60; n++) {
        await frame();
        const now = performance.now();
        calmFrames = now - last < 24 ? calmFrames + 1 : 0;
        last = now;
      }
      if (state === 'done' || test === 'hold') return;
      takeOff();
    } catch (err) { fail(err); }
  }

  function takeOff() {
    // .loader-stage von «mittig» auf eine freie Fläche umstellen, die update() jedes Bild auf den Bildschirm legt
    Object.assign(stage.style, { left: 0, top: 0, translate: 'none', width: `${box.w}px`, height: `${box.h}px`, transformOrigin: '0 0', borderRadius: `${os.radius * box.w}px`, willChange: 'transform, opacity' });
    stick();
    loader.style.background = 'none'; // bleibt durchsichtig liegen und fängt Klicks ab
    t = 0;
    rig.set(pose);
    state = 'fly';
    // Hochformat: im Bogen über Hope hinweg, sie sitzt dort genau zwischen MacBook und Kamera
    rig.fly({ ...overview(), arc: isMobileLayout() ? ARC : null }, FLIGHT, 0, pullBack()).then(finish);
  }
  function stick() {
    camera.updateMatrixWorld();
    stage.style.transform = cssMatrix(homography(box.w, box.h, screenCorners(os.screen, os.rect, camera, v)));
  }

  let painted = false;
  function update(dt) {
    if (state !== 'hold' && state !== 'fly') return;
    try {
      if (state === 'hold') {
        rig.set(pose); // sonst zieht es die Kamera schon zur Übersicht
        paint(-1); // jedes Bild: fake-os.js zeichnet zwischendurch von sich aus den Schreibtisch auf dieselbe Textur
        return;
      }
      t += dt;
      const html = 1 - smooth((t - FADE[0]) / (FADE[1] - FADE[0]));
      if (html > 0) stick();
      stage.style.opacity = html;
      matt(1 - smooth((t - BUILD) / 1));
      if (!painted) {
        paint(t - BUILD);
        painted = t - BUILD > BUILD_LEN;
      }
    } catch (err) { fail(err); }
  }

  return {
    run, update, skip, done,
    get active() { return state !== 'done'; },
    /** Bildschirm füllt die Ansicht (Farbstimmung aus, wie in der Nahansicht) */
    get close() { return state === 'hold' || (state === 'fly' && t < 0.9); },
  };
}
