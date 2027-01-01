// Ton der ganzen Seite: ein einziger AudioContext, ein Mischpult.
//   sfx('page')            kurzes Geräusch (effects.js)      rub('page', tempo)   Reiben, folgt der Bewegung
//   sound.music            Plattenspieler (player.js)             sound.weather(w, …)  Raumton (ambience.js)
// Ton gibt es erst nach der ersten Eingabe (Regel der Browser). Stumm wird gemerkt, versteckter Tab = Stille.
import { amp, chain, filt } from './dsp.js';
import { EFFECTS, createRub } from './effects.js';
import { createAmbience } from './ambience.js';
import { createMaster } from './master.js';
import { createPlayer } from './player.js';

const KEY = 'nk-sound';
let muted = false;
try { muted = localStorage.getItem(KEY) === 'off'; } catch { /* privater Modus */ }
let A = null;
let master, fxBus, roomBus, musicIn, musicTone, musicPan, musicGain, volumeGain, meter, room;
let wave = null;
let sleepT = 0;
const subs = new Set();
const rubs = new Map();
const last = new Map();
let sky = null;
let spot = { near: 0, pan: 0 };

function build() {
  const C = window.AudioContext || window.webkitAudioContext;
  if (!C) return;
  A = new C({ latencyHint: 'interactive' });
  master = createMaster(A, A.destination);
  master.end.gain.value = 0;
  fxBus = amp(A, 1);
  fxBus.connect(master.input);
  roomBus = amp(A, 1);
  roomBus.connect(master.input);
  // Musik: Messpunkt für die Nadel, dann Lautstärke, Abstand (dumpfer und leiser) und Richtung
  musicIn = amp(A, 1);
  meter = A.createAnalyser();
  meter.fftSize = 1024;
  meter.smoothingTimeConstant = 0;
  wave = new Float32Array(meter.fftSize);
  musicIn.connect(meter);
  volumeGain = amp(A, music.volume ** 1.6);
  musicTone = filt(A, 'lowpass', 5000, 0.4);
  musicGain = amp(A, 0.5);
  musicPan = A.createStereoPanner();
  chain(musicIn, volumeGain, musicTone, musicGain, musicPan, master.input);
  room = createAmbience(A, roomBus);
  if (sky) room.set(...sky);
}
const awake = () => !muted && !document.hidden;
// Darf nur während einer Eingabe gerufen werden
function wake() {
  if (!awake()) return false;
  try {
    if (!A) build();
    if (!A) return false;
    clearTimeout(sleepT);
    if (A.state !== 'running') A.resume().catch(() => {});
    master.end.gain.cancelScheduledValues(A.currentTime);
    master.end.gain.setTargetAtTime(1, A.currentTime, 0.12);
    return true;
  } catch { return false; }
}
function sleep(fast) {
  if (!A) return;
  master.end.gain.cancelScheduledValues(A.currentTime);
  master.end.gain.setTargetAtTime(0, A.currentTime, fast ? 0.02 : 0.06);
  clearTimeout(sleepT);
  sleepT = setTimeout(() => { if (!awake()) A.suspend().catch(() => {}); }, fast ? 90 : 320);
}
// Erste Eingabe weckt den Ton, spätere holen ihn nach einem Anruf o. Ä. zurück (iOS)
for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) {
  addEventListener(type, (e) => {
    if (type === 'pointerdown' && e.pointerType !== 'mouse') return; // zählt bei Touch noch nicht als Eingabe
    if (type === 'keydown' && ['Escape', 'Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return;
    if (e.isTrusted && (!A || A.state !== 'running')) wake();
  }, { capture: true, passive: true });
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { music.hold(true); sleep(true); } else if (A && !muted) { wake(); music.hold(false); }
});

/** Geräusch abspielen. o.pan −1…1, o.vol, o.gap = Mindestabstand in ms, der Rest gehört dem Effekt */
export function sfx(name, o = {}) {
  if (!A || !awake() || !EFFECTS[name]) return;
  if (A.state !== 'running' && A.currentTime > 0.2) return; // sonst stauen sich Geräusche im angehaltenen Kontext
  const now = performance.now();
  if (now - (last.get(name) ?? -1e9) < (o.gap ?? 28)) return;
  last.set(name, now);
  const g = amp(A, o.vol ?? 1);
  let out = g;
  if (o.pan) { out = A.createStereoPanner(); out.pan.value = o.pan; g.connect(out); }
  out.connect(fxBus);
  const len = EFFECTS[name](A, g, A.currentTime + 0.004, o, Math.random);
  setTimeout(() => out.disconnect(), (len + 1.2) * 1000);
}
export function rub(kind, speed) {
  if (!A || !awake() || A.state !== 'running' || !(speed > 0.02)) return;
  let r = rubs.get(kind);
  if (!r) rubs.set(kind, (r = createRub(A, fxBus, kind)));
  r.idle = 0;
  r.move(speed);
}

export const music = createPlayer({
  get ctx() { return A; },
  get bus() { return musicIn; },
  wake() { if (muted) setMuted(false); return wake(); }, // wer Musik startet, will sie hören
  live: () => !!A && A.state === 'running' && awake(),
  fx: (n, o) => sfx(n, o),
  volume(v) { if (A) volumeGain.gain.setTargetAtTime(v ** 1.6, A.currentTime, 0.03); },
}, [], import.meta.env?.BASE_URL ?? '/');

function setMuted(v) {
  if (muted === v) return;
  muted = v;
  try { localStorage.setItem(KEY, v ? 'off' : 'on'); } catch { /* egal */ }
  if (v) { sleep(); music.hold(true); } else { wake(); music.hold(false); }
  subs.forEach((f) => f());
}

let duck = -1;
let hush = false; // ein Reel läuft mit Ton: Musik und Zimmer treten zurück
export const sound = {
  /** Ausgang für die Geräusche der Geschichte (story-sound.js): an der Endstufe vorbei, stumm wie alles andere */
  get end() { return master?.end ?? null; },
  quiet(on) { hush = !!on; },
  music,
  get muted() { return muted; },
  get running() { return !!A && A.state === 'running' && awake(); },
  /** für Tests */
  get state() { return A?.state ?? 'none'; },
  get ctx() { return A; },
  toggle() { setMuted(!muted); },
  on(f) { subs.add(f); return () => subs.delete(f); },
  /** Wetter und Vorhang für den Raumton */
  weather(w, o) { sky = [w, o]; if (room) room.set(w, o); },
  /** Wo die Jukebox steht: near 0…1 (1 = direkt davor), pan −1…1 */
  place(near, pan) {
    if (Math.abs(near - spot.near) < 0.01 && Math.abs(pan - spot.pan) < 0.02) return;
    spot = { near, pan };
  },
  /** Pegel der Musik 0…1 (Effektivwert), treibt die Nadel und die Röhren */
  level() {
    if (!music.sounding) return 0;
    meter.getFloatTimeDomainData(wave);
    let s = 0;
    for (const v of wave) s += v * v;
    return Math.sqrt(s / wave.length);
  },
  update(dt) {
    music.update(dt);
    if (!A || A.state !== 'running') return;
    const t = A.currentTime;
    const { near, pan } = spot;
    const key = Math.round(near * 60) * 100 + Math.round(pan * 25) + (music.sounding ? 1e5 : 0) + (hush ? 2e5 : 0);
    if (key !== duck) {
      duck = key;
      musicTone.frequency.setTargetAtTime(2600 * 6.5 ** near, t, 0.18); // aus der Nähe offen, von weitem dumpf
      musicGain.gain.setTargetAtTime((1.15 + 0.35 * near) * (hush ? 0.12 : 1), t, 0.2);
      musicPan.pan.setTargetAtTime(pan * (1 - 0.8 * near), t, 0.15);
      fxBus.gain.setTargetAtTime(music.sounding ? 0.6 : 1, t, 0.4);
      roomBus.gain.setTargetAtTime(hush ? 0.1 : music.sounding ? 0.25 : 1, t, hush ? 0.2 : 0.9);
    }
    for (const [k, r] of rubs) if ((r.idle += dt) > 4) { r.stop(); rubs.delete(k); }
  },
};
