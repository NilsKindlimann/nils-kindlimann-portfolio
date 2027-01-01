// Geräusche von «Nach neun», alle im Moment berechnet (keine Audiodateien) und leise. Nichts hängt am Ton allein:
// zu jedem steht hier, woran man es auch ohne Ton merkt (test/story-sound.test.js hält beides zusammen).
// Browser lassen Ton erst nach einem Klick oder Tastendruck zu: vorher bleibt alles still und wird nicht nachgeholt.

// ---------- Bausteine: k = { ctx, out, rausch, t }, Zeiten in Sekunden ab jetzt ----------
/** Rauschen durch ein Filter: at Beginn, a Anstieg, d Ausklang, f Frequenz (to = gleitet dorthin) */
function hiss(k, { at = 0, a = 0.002, hold = 0, d = 0.05, f = 800, to, q = 0.8, type = 'bandpass', g = 0.1 }) {
  const t = k.t + at;
  const src = k.ctx.createBufferSource();
  src.buffer = k.noise;
  src.loop = true;
  const fil = k.ctx.createBiquadFilter();
  fil.type = type;
  fil.Q.value = q;
  fil.frequency.setValueAtTime(f, t);
  if (to) fil.frequency.linearRampToValueAtTime(to, t + a + hold + d);
  const amp = k.ctx.createGain();
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(g, t + a);
  amp.gain.setValueAtTime(g, t + a + hold);
  amp.gain.setTargetAtTime(0, t + a + hold, d / 4);
  src.connect(fil).connect(amp).connect(k.out);
  src.start(t, (at * 7.3 + k.t * 1.7) % 1.5);
  src.stop(t + a + hold + d * 1.6);
}
/** Ein klingender Körper: Holz, Metall, Porzellan. fs = Teiltöne [Frequenz, Stärke, Ausklang] */
function ring(k, fs, { at = 0, g = 0.1, type = 'sine', a = 0.001 } = {}) {
  const t = k.t + at;
  for (const [f, s = 1, d = 0.08] of fs) {
    const osc = k.ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = f;
    const amp = k.ctx.createGain();
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(g * s, t + a);
    amp.gain.setTargetAtTime(0, t + a, d / 4);
    osc.connect(amp).connect(k.out);
    osc.start(t);
    osc.stop(t + a + d * 1.8);
  }
}
/** Dasselbe noch einmal, leiser und später: Treppenhaus, Hof */
const echo = (fn, taps) => taps.forEach(([at, g]) => fn(at, g));
const tock = (k, at, g, f = 420) => { ring(k, [[f, 1, 0.05], [f * 1.62, 0.5, 0.035], [f * 0.5, 0.7, 0.07]], { at, g }); hiss(k, { at, d: 0.012, f: 2400, g: g * 0.35 }); };

/** Name → [woran man es sieht, Klang(k, { on, up })]. Lautstärken aufeinander abgestimmt, 0.1 ist schon deutlich */
export const SOUNDS = {
  paw: ['Hope geht durchs Bild, sonst ist sie nicht mehr auf der Matte', (k, { on }) => {
    hiss(k, { d: 0.05, f: on === 'stone' ? 900 : 420, type: 'lowpass', g: 0.16 });
    ring(k, [[on === 'stone' ? 150 : 105, 1, 0.05]], { g: 0.045 });
  }],
  land: ['Hope springt vom Tisch oder darauf', (k) => {
    for (const [at, g] of [[0, 1], [0.075, 0.7]]) { hiss(k, { at, d: 0.09, f: 360, type: 'lowpass', g: 0.26 * g }); ring(k, [[82, 1, 0.1]], { at, g: 0.12 * g }); }
  }],
  claw: ['der leere Spalt und gleich darauf Hope darin, oder Hope, die eben hinausging', (k) => {
    for (const at of [0, 0.011, 0.026]) hiss(k, { at, d: 0.007, f: 3100, q: 2, g: 0.07 });
    ring(k, [[390, 1, 0.04], [610, 0.4, 0.03]], { g: 0.03 });
  }],
  rattle: ['der Türflügel zittert auf dem Keil', (k) => { for (const [at, g] of [[0, 1], [0.07, 0.6], [0.125, 0.75], [0.21, 0.35], [0.31, 0.2]]) tock(k, at, 0.06 * g, 265); }],
  creak: ['der Keil gibt einen Millimeter nach, der Flügel kaum', (k) => {
    for (let i = 0; i < 13; i++) { const at = i * 0.024 + (i % 3) * 0.004; ring(k, [[330 + i * 9, 1, 0.02], [715 + i * 14, 0.6, 0.016]], { at, g: 0.05 * Math.sin(((i + 1) / 14) * Math.PI), type: 'triangle' }); }
  }],
  wedge: ['der Keil liegt anders da', (k) => { tock(k, 0, 0.09, 640); tock(k, 0.09, 0.035, 700); }],
  handle: ['die Klinke senkt sich', (k) => { hiss(k, { d: 0.02, f: 1700, g: 0.09 }); ring(k, [[1180, 1, 0.05], [2350, 0.4, 0.03]], { at: 0.01, g: 0.018 }); hiss(k, { at: 0.17, d: 0.02, f: 1300, g: 0.05 }); }],
  latch: ['die Tür ist zu, der Spalt weg', (k) => { ring(k, [[96, 1, 0.12], [205, 0.6, 0.08]], { g: 0.16 }); hiss(k, { d: 0.03, f: 1500, g: 0.12 }); hiss(k, { at: 0.055, d: 0.015, f: 2600, g: 0.09 }); }],
  stop: ['der Flügel steht am Anschlag, der Vorhang weht', (k) => { ring(k, [[88, 1, 0.14], [160, 0.5, 0.1]], { g: 0.14 }); hiss(k, { d: 0.05, f: 500, type: 'lowpass', g: 0.1 }); }],
  stair: ['Untertitel «Schritte im Treppenhaus.», danach zwei Schatten im Spalt', (k) => echo((at, g) => {
    ring(k, [[118, 1, 0.07], [190, 0.4, 0.05]], { at, g: 0.13 * g });
    hiss(k, { at, d: 0.05, f: 620, q: 0.6, g: 0.16 * g });
    hiss(k, { at: at + 0.06, d: 0.04, f: 900, q: 0.6, g: 0.05 * g });
  }, [[0, 1], [0.11, 0.3], [0.23, 0.15], [0.37, 0.07]])],
  stairswitch: ['der Spalt unter der Wohnungstür wird hell oder dunkel', (k) => { hiss(k, { d: 0.008, f: 2100, q: 1.5, g: 0.16 }); ring(k, [[1450, 1, 0.02], [310, 0.8, 0.04]], { at: 0.012, g: 0.03 }); hiss(k, { at: 0.14, d: 0.012, f: 1300, g: 0.03 }); }],
  knock: ['Untertitel «Es klopft.»', (k) => { ring(k, [[132, 1, 0.11], [246, 0.7, 0.08], [415, 0.35, 0.05]], { g: 0.24 }); hiss(k, { d: 0.018, f: 950, g: 0.16 }); }],
  cloth: ['ein Schatten im Spalt wird breiter', (k) => { hiss(k, { a: 0.14, hold: 0.06, d: 0.28, f: 780, to: 1300, q: 0.5, g: 0.035 }); hiss(k, { at: 0.24, d: 0.006, f: 1900, q: 3, g: 0.09 }); }],
  paper: ['der Umschlag kommt unter der Tür herein', (k) => { hiss(k, { a: 0.06, hold: 0.28, d: 0.16, f: 2600, to: 3600, q: 0.5, g: 0.045 }); for (const at of [0.05, 0.16, 0.31]) hiss(k, { at, d: 0.02, f: 4200, g: 0.04 }); }],
  spoon: ['Untertitel «Drüben klopft jemand an einen Teller.»', (k) => echo((at, g) => ring(k, [[2140, 1, 0.42], [3410, 0.5, 0.26], [5180, 0.22, 0.14]], { at, g: 0.05 * g }), [[0, 1], [0.085, 0.28], [0.19, 0.12]])],
  fardoor: ['Untertitel «Drüben fällt eine Tür zu.»', (k) => echo((at, g) => { ring(k, [[74, 1, 0.2], [121, 0.5, 0.14]], { at, g: 0.17 * g }); hiss(k, { at, d: 0.09, f: 420, type: 'lowpass', g: 0.16 * g }); }, [[0, 1], [0.13, 0.35], [0.29, 0.18]])],
  clockwork: ['nichts: wer die Plattenkamera antippt, hört, dass sie noch belichtet', (k) => { for (let i = 0; i < 11; i++) { hiss(k, { at: i * 0.2, d: 0.007, f: i % 2 ? 2700 : 3300, q: 3, g: 0.075 }); ring(k, [[880, 1, 0.012]], { at: i * 0.2, g: 0.012 }); } }],
  shutter: ['der Titel «Nach neun»', (k) => { hiss(k, { d: 0.012, f: 1500, g: 0.2 }); ring(k, [[290, 1, 0.05], [640, 0.6, 0.035]], { g: 0.09 }); hiss(k, { at: 0.05, d: 0.018, f: 2300, g: 0.14 }); ring(k, [[205, 1, 0.06]], { at: 0.05, g: 0.07 }); }],
  tag: ['die Marke an Hopes Halsband schwingt', (k) => { ring(k, [[3120, 1, 0.3], [4730, 0.5, 0.2], [6880, 0.2, 0.1]], { g: 0.028 }); ring(k, [[3120, 1, 0.2]], { at: 0.13, g: 0.01 }); }],
  breath: ['Hope liegt da', (k) => { for (const [at, f] of [[0, 520], [1.15, 420]]) hiss(k, { at, a: 0.42, hold: 0.05, d: 0.5, f, q: 0.7, g: 0.07 }); }],
  drawer: ['die Schublade fährt heraus', (k) => { hiss(k, { d: 0.012, f: 1500, g: 0.09 }); hiss(k, { at: 0.02, a: 0.12, hold: 0.3, d: 0.2, f: 520, to: 900, q: 0.7, g: 0.075 }); for (let i = 0; i < 9; i++) ring(k, [[240 + i * 5, 1, 0.014]], { at: 0.05 + i * 0.055, g: 0.012, type: 'triangle' }); tock(k, 0.6, 0.06, 300); for (const at of [0.62, 0.68, 0.71]) ring(k, [[2600 + at * 900, 1, 0.05]], { at, g: 0.01 }); }],
  drawershut: ['die Schublade ist zu', (k) => { hiss(k, { a: 0.08, hold: 0.25, d: 0.12, f: 900, to: 520, q: 0.7, g: 0.07 }); ring(k, [[142, 1, 0.09], [330, 0.4, 0.05]], { at: 0.52, g: 0.13 }); hiss(k, { at: 0.52, d: 0.02, f: 1700, g: 0.1 }); }],
  cupboard: ['eine Tür am Sideboard geht auf', (k) => { hiss(k, { d: 0.01, f: 2200, q: 1.4, g: 0.11 }); ring(k, [[620, 1, 0.03], [270, 0.7, 0.06]], { g: 0.05 }); for (let i = 0; i < 9; i++) ring(k, [[410 + i * 13 + (i % 2) * 20, 1, 0.022]], { at: 0.12 + i * 0.05, g: 0.016 * Math.sin(((i + 1) / 10) * Math.PI), type: 'triangle' }); }],
  cupboardshut: ['eine Tür am Sideboard ist zu', (k) => { hiss(k, { a: 0.2, hold: 0.2, d: 0.1, f: 380, q: 0.5, g: 0.025 }); tock(k, 0.56, 0.12, 230); hiss(k, { at: 0.6, d: 0.01, f: 2300, q: 1.4, g: 0.07 }); }],
  pillow: ['das Kissen rutscht zur Seite', (k) => { hiss(k, { a: 0.05, hold: 0.05, d: 0.2, f: 700, to: 420, q: 0.4, g: 0.07 }); hiss(k, { at: 0.36, d: 0.14, f: 240, type: 'lowpass', g: 0.26 }); }],
  squeak: ['die Karte mit der Filzmaus', (k) => { ring(k, [[1720, 1, 0.09], [2580, 0.35, 0.06]], { g: 0.035, type: 'triangle', a: 0.012 }); ring(k, [[2060, 1, 0.07]], { at: 0.1, g: 0.022, type: 'triangle', a: 0.012 }); }],
  globe: ['der Globus dreht sich', (k) => { for (let i = 0; i < 16; i++) { const at = 0.045 * i * (1 + i * 0.055); hiss(k, { at, d: 0.008, f: 2700 - i * 60, q: 2.4, g: 0.06 * (1 - i / 18) }); ring(k, [[980, 1, 0.012]], { at, g: 0.008 * (1 - i / 18) }); } }],
  beep: ['«Wo ist?»: das Halsband spielt den Ton, L. schreibt davon', (k) => { for (const at of [0, 0.17, 0.34, 1.1, 1.27, 1.44]) ring(k, [[2880, 1, 0.13], [5760, 0.15, 0.05]], { at, g: 0.02, a: 0.006 }); }],
  ladder: ['Mira schreibt, dass Hope auf der Leiter war', (k) => { for (let i = 0; i < 9; i++) { const at = i * 0.135 + (i % 2) * 0.025; tock(k, at, 0.05 * (1 - i * 0.08), 340 - i * 14); hiss(k, { at: at + 0.012, d: 0.006, f: 3200, q: 2, g: 0.022 * (1 - i * 0.08) }); } }],
  tape: ['L. schreibt von den Kisten', (k) => echo((at, g) => { hiss(k, { at, a: 0.03, hold: 0.62, d: 0.05, f: 1500, to: 2500, q: 0.9, g: 0.05 * g }); for (let i = 0; i < 12; i++) hiss(k, { at: at + i * 0.055, d: 0.014, f: 1900 + (i % 3) * 300, q: 1.5, g: 0.035 * g }); hiss(k, { at: at + 0.74, d: 0.02, f: 900, g: 0.09 * g }); ring(k, [[118, 1, 0.1]], { at: at + 1.15, g: 0.09 * g }); }, [[0, 1], [0.12, 0.22]])],
  post: ['Mitteilung «hof.hinten hat ein Video gepostet.»', (k) => ring(k, [[1318, 1, 0.22], [1976, 0.4, 0.14]], { g: 0.022, a: 0.004 })],
  buzz: ['der Bildschirm des iPhones leuchtet, die Mitteilung erscheint', (k) => { for (const at of [0, 0.27]) for (let i = 0; i < 3; i++) ring(k, [[158, 1, 0.12], [316, 0.35, 0.1]], { at: at + i * 0.055, g: 0.05, type: 'triangle', a: 0.02 }); }],
};
const FAR = new Set(['spoon', 'fardoor', 'beep', 'ladder', 'tape']); // liegen weit weg und sind schon so gemacht

/** Rauschen, zwei Sekunden, immer gleich */
export function noiseOf(ctx) {
  const n = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let s = 7919;
  for (let i = 0; i < n; i++) { s = (s * 48271) % 2147483647; d[i] = (s / 2147483647) * 2 - 1; }
  return buf;
}
/** So laut ist die Stadt an der Tür: zu = still, eine Handbreit = kaum, offen = deutlich */
export const cityAt = (angle, dist) => {
  const open = angle < 1.5 ? 0 : angle <= 10 ? 0.35 : 0.35 + 0.65 * Math.min(1, (angle - 10) / 70);
  const k = open / (1 + (dist / (1.6 + open * 2)) ** 2);
  return k < 0.08 ? 0 : k; // vom Tisch aus hört man den Spalt nicht
};

const DOOR = [-4.8, 0.2, 1.4];
/**
 * camera: woher man hört (Seite und Entfernung)
 * desk: Ton der ganzen Seite (audio/sound.js). Damit gibt es nur einen AudioContext und einen Schalter; ohne ihn (Tests) einen eigenen
 */
export function createSound({ camera = null, desk = null } = {}) {
  let ctx = null;
  let main = null;
  let bus = null; // Geräusche; beim Überspringen verstummt er
  let noise = null;
  let city = null;
  let film = 0; // so laut will ein Film die Stadt mindestens
  let heard = -1;
  const log = []; // zuletzt gespielt, zum Prüfen in der Konsole
  const fresh = () => { bus = ctx.createGain(); bus.connect(main); };
  function wake() {
    if (!ctx && desk) {
      if (!desk.end) return; // stumm oder noch keine Eingabe
      ctx = desk.ctx;
      main = ctx.createGain();
      main.gain.value = 0.55;
      main.connect(desk.end);
      noise = noiseOf(ctx);
      fresh();
    }
    if (desk) return; // wecken und schlafen legt ihn die Seite
    if (!ctx) {
      const A = window.AudioContext ?? window.webkitAudioContext;
      if (!A) return;
      try { ctx = new A(); } catch { return; }
      main = ctx.createGain();
      main.gain.value = 0.55;
      main.connect(ctx.destination);
      noise = noiseOf(ctx);
      fresh();
    }
    if (ctx.state === 'suspended' && !document.hidden) ctx.resume().catch(() => {});
  }
  if (typeof window !== 'undefined') {
    for (const e of ['pointerup', 'keydown', 'touchend']) addEventListener(e, wake, { capture: true, passive: true });
    if (desk) desk.on(wake); // Ton eingeschaltet
    else document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend().catch(() => {}); else wake(); });
  }
  /** Seite (−1…1) und Entfernung eines Orts von der Kamera aus */
  function place(at) {
    if (!at || !camera) return { pan: 0, dist: 1 };
    const [x, y, z] = at.x !== undefined ? [at.x, at.y, at.z] : at;
    const e = camera.matrixWorld.elements;
    const d = [x - e[12], y - e[13], z - e[14]];
    const dist = Math.hypot(...d);
    return { dist, pan: dist < 0.05 ? 0 : (d[0] * e[0] + d[1] * e[1] + d[2] * e[2]) / dist };
  }
  /** Strassenlärm weit unten: tiefes Rauschen, das langsam an- und abschwillt */
  function startCity() {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const low = Object.assign(ctx.createBiquadFilter(), { type: 'lowpass' });
    low.frequency.value = 420;
    const deep = Object.assign(ctx.createBiquadFilter(), { type: 'highpass' });
    deep.frequency.value = 90;
    const sway = ctx.createGain();
    sway.gain.value = 0.8;
    const wave = ctx.createOscillator();
    wave.frequency.value = 0.11;
    const depth = ctx.createGain();
    depth.gain.value = 0.2;
    wave.connect(depth).connect(sway.gain);
    const amp = ctx.createGain();
    amp.gain.value = 0;
    src.connect(low).connect(deep).connect(sway).connect(amp).connect(main);
    src.start();
    wave.start();
    return { amp, low };
  }
  return {
    log,
    get ready() { return ctx?.state === 'running'; },
    play(name, { at = null, level = 1, ...how } = {}) {
      const s = SOUNDS[name];
      if (!s) { console.warn(`[ton] «${name}» gibt es nicht`); return; }
      log.push(name);
      if (log.length > 80) log.shift();
      if (ctx?.state !== 'running') return;
      const { pan, dist } = place(at);
      const amp = ctx.createGain();
      amp.gain.value = level * (FAR.has(name) ? 1 : 1 / (1 + (dist / 3.2) ** 1.5));
      let out = amp;
      if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan * 0.65; amp.connect(p); out = p; }
      out.connect(bus);
      s[1]({ ctx, out: amp, noise, t: ctx.currentTime + 0.005 }, how);
    },
    /** Ein Film will die Stadt mindestens so laut (0…1). 0 = nur so laut, wie die Tür offen steht */
    city(level = 0) { film = level; },
    /** Jedes Bild: die Tür bestimmt, wie viel von der Stadt hereinkommt */
    tick(angle) {
      if (ctx?.state !== 'running') return;
      const k = angle < 1.5 ? 0 : Math.max(film, cityAt(angle, place(DOOR).dist));
      if (Math.abs(k - heard) < 0.004) return;
      if (k > 0) city ??= startCity();
      if (!city) { heard = k; return; }
      // fällt die Tür ins Schloss, bricht die Stadt mitten im Geräusch ab
      const soft = k === 0 && angle < 1.5 ? 0.02 : 0.35;
      city.amp.gain.setTargetAtTime(k * 0.085, ctx.currentTime, soft);
      city.low.frequency.setTargetAtTime(380 + 900 * Math.max(0, (angle - 10) / 70), ctx.currentTime, 0.3);
      heard = k;
    },
    /** Ende eines Films; fast: übersprungen, was noch klingt, verstummt */
    stop(fast = false) {
      film = 0;
      if (!fast || !ctx) return;
      const old = bus;
      old.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
      setTimeout(() => old.disconnect(), 400);
      fresh();
    },
  };
}
