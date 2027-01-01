// Plattenspieler der Jukebox: hält fest, welche Platte läuft und in welcher Phase das Laufwerk steckt.
// phase: 'idle' (Arm liegt auf) · 'swap' (Platte wird gewechselt) · 'cue' (Arm fährt ein) · 'play'
// Töne werden bei jedem Bild ein Stück voraus angelegt (update), darum übersteht die Musik auch kurze Hänger.
import { createRecord } from './master.js';
import { compile } from './score.js';
import { TRACKS } from './tracks.js';

const AHEAD = 1.3; // Sekunden Vorrat
export const SWAP = 1.35;
export const CUE = 0.75;
const STUCK = 7; // so lange darf eine eigene Datei laden
const KEY = 'nk-music';

/** own = eigene Dateien aus content.js. engine: { ctx, bus, wake, live, fx } */
export function createPlayer(engine, own = [], base = '/') {
  const tracks = [
    ...TRACKS,
    ...own.filter((o) => o?.src && o.title).map((o, i) => ({ id: `eigen-${i}`, title: o.title, mood: o.by ?? '', label: o.color ?? '#6a7f9a', trim: o.gain ?? 1, src: /^(https?:|blob:|data:|\/)/.test(o.src) ? o.src : base + o.src })),
  ];
  const subs = new Set();
  let volume = 0.8;
  let index = 0;
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (s?.vol >= 0 && s.vol <= 1) volume = s.vol;
    index = Math.max(0, tracks.findIndex((t) => t.id === s?.id));
  } catch { /* privater Modus */ }
  let wanted = false; // soll Musik laufen
  let phase = 'idle';
  let t = 0; // Zeit in der Phase
  let onDeck = index; // Platte, die gerade im Laufwerk liegt
  let rec = null;
  let resume = 0; // Stelle für «Weiter»
  let audio = null;

  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ vol: volume, id: tracks[index].id })); } catch { /* egal */ } };
  const tell = () => subs.forEach((f) => f());
  const enter = (p) => { phase = p; t = 0; tell(); };

  function hush(keep) {
    if (rec) {
      const A = engine.ctx;
      const at = rec.pos(A.currentTime);
      resume = keep ? Math.max(0, at) : 0;
      rec.stop(A.currentTime, keep ? 0.25 : 0.12);
      rec = null;
    }
    if (audio) { audio.el.pause(); if (!keep) { audio.off(); audio = null; } }
  }
  // Ein einziges Audio-Element für alle eigenen Dateien. load() direkt in der Eingabe schaltet es frei, sonst dürften
  // strenge Browser (Safari) es beim automatischen Weiterspielen ablehnen.
  let own1 = null;
  function deck() {
    if (own1) return own1;
    const el = new Audio();
    const out = engine.ctx.createGain();
    engine.ctx.createMediaElementSource(el).connect(out).connect(engine.bus);
    el.load();
    return (own1 = { el, out });
  }
  function begin() {
    const A = engine.ctx;
    const tr = tracks[index];
    if (tr.src) {
      if (!audio) {
        const { el, out } = deck();
        out.gain.value = tr.trim;
        el.src = tr.src;
        el.onended = () => { if (wanted) step(1); };
        el.onerror = () => skip(tr); // Datei fehlt: Platte überspringen
        audio = { el, at: -1, still: 0, off() { el.onended = el.onerror = null; el.removeAttribute('src'); } };
      }
      const mine = audio;
      mine.still = 0;
      // Browser lehnt ab (z. B. lange keine Eingabe): weiter zur nächsten Platte statt stumm drehen
      mine.el.play().catch((e) => { if (e.name !== 'AbortError' && audio === mine) skip(tr, e.name !== 'NotAllowedError'); });
    } else {
      const { spb, length } = compile(tr);
      const bar = spb * 4;
      const from = resume > length - 2 ? 0 : Math.floor(resume / bar) * bar; // weiter ab Taktanfang
      rec = createRecord(A, engine.bus, tr, A.currentTime + 0.12, from);
      rec.schedule(A.currentTime + AHEAD);
    }
    enter('play');
  }
  function start() {
    if (!engine.wake()) return false;
    if (tracks.some((o) => o.src)) deck();
    wanted = true;
    if (onDeck !== index) { engine.fx('changer', { d: SWAP - 0.15 }); enter('swap'); } else enter('cue');
    save();
    return true;
  }
  function choose(i, play = true) {
    if (!tracks[i]) return;
    if (i === index && phase !== 'idle') return;
    hush(false);
    resume = 0;
    index = i;
    if (play) start(); else { save(); tell(); }
  }
  function step(d) {
    const n = tracks.length;
    for (let k = 1; k <= n; k++) { const i = (((index + d * k) % n) + n) % n; if (!tracks[i].broken) return i === index ? pause() : choose(i, true); }
    pause();
  }
  function skip(tr, broken = true) {
    if (broken) tr.broken = true;
    if (wanted && tracks[index] === tr) step(1);
  }
  function pause() {
    wanted = false;
    if (phase === 'play') engine.fx('needleUp');
    hush(true);
    enter('idle');
  }

  return {
    tracks,
    get index() { return index; },
    get track() { return tracks[index]; },
    get onDeck() { return onDeck; },
    get phase() { return phase; },
    get t() { return t; },
    get wanted() { return wanted; },
    /** Musik ist gerade zu hören (Platte dreht sich) */
    get sounding() { return phase === 'play' && engine.live(); },
    /** Anteil des Stücks, für den Weg des Tonarms */
    get progress() {
      if (rec) return Math.min(1, Math.max(0, rec.pos(engine.ctx.currentTime) / rec.length));
      if (audio?.el.duration > 0) return Math.min(1, audio.el.currentTime / audio.el.duration);
      return tracks[index].compiled ? resume / tracks[index].compiled.length : 0;
    },
    get volume() { return volume; },
    set volume(v) { volume = Math.min(1, Math.max(0, v)); engine.volume(volume); save(); tell(); },
    choose,
    toggle() { if (wanted) pause(); else start(); },
    pause: () => { if (wanted) pause(); },
    next: () => { engine.wake(); engine.fx('select'); step(1); },
    prev() {
      engine.wake();
      engine.fx('select');
      const far = rec ? rec.pos(engine.ctx.currentTime) > 6 : audio ? audio.el.currentTime > 6 : false;
      if (!far) return step(-1);
      hush(false); // schon länger dabei: von vorn
      enter('cue');
    },
    on(f) { subs.add(f); return () => subs.delete(f); },
    update(dt) {
      if (!wanted || !engine.live()) return;
      t += dt;
      if (phase === 'swap') {
        if (t > SWAP * 0.5) onDeck = index; // auf halbem Weg liegt die neue Platte im Arm
        if (t >= SWAP) enter('cue');
      } else if (phase === 'cue') {
        if (t >= CUE) { engine.fx('needle'); begin(); }
      } else if (phase === 'play' && audio) {
        // Datei lädt nicht oder bleibt hängen: nach einigen Sekunden weiter
        audio.still = audio.el.currentTime === audio.at ? audio.still + dt : 0;
        audio.at = audio.el.currentTime;
        if (audio.still > STUCK) skip(tracks[index], false);
      } else if (phase === 'play' && rec) {
        rec.schedule(engine.ctx.currentTime + AHEAD);
        if (rec.pos(engine.ctx.currentTime) > rec.length + 0.6) step(1);
      }
    },
    /** Tab weg: eigene Dateien laufen nicht über die Uhr des AudioContext und müssen einzeln anhalten */
    hold(off) { if (!audio) return; if (off) audio.el.pause(); else if (wanted && phase === 'play') audio.el.play().catch(() => {}); },
  };
}
