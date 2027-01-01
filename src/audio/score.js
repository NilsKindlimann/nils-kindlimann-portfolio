// Notenpapier: kleine Schreibweise für Melodien, Akkorde und Schlagzeug. Ergebnis ist eine nach Zeit sortierte Liste
// von Ereignissen { b: Schlag, i: Instrument, m: Ton, d: Länge in Schlägen, v: Stärke, o: Einstellungen }.
// Kennt weder Browser noch Ton, darum lässt sich die Musik auch mit node --test prüfen.
import { midi } from './dsp.js';

const DRUMS = new Set(['kick', 'snare', 'rim', 'hat', 'ride', 'shaker', 'snap']);
const SWEEPS = new Set(['brush', 'gust']); // Geräusche mit Länge

export function createScore() {
  const ev = [];
  const s = {
    ev,
    note(i, b, m, d, v = 0.6, o) { ev.push({ b, i, m: typeof m === 'string' ? midi(m) : m, d, v, o }); return s; },
    /** Melodie: 'D5/.5 F5/1 -/2' = Ton/Schläge, - = Pause, ein ! dahinter betont */
    line(i, b, text, v = 0.6, o) {
      let at = b;
      for (const tok of text.trim().split(/\s+/)) {
        if (tok === '|') continue;
        const [n, len] = tok.replace('!', '').split('/');
        const d = Number(len);
        if (!(d > 0)) throw new Error(`Länge fehlt: ${tok}`);
        if (n !== '-') s.note(i, at, n, d * 0.94, v * (tok.endsWith('!') ? 1.2 : 1), o);
        at += d;
      }
      return at;
    },
    /** Akkord 'Bb3 D4 F4' an mehreren Stellen: hits = [[Schlag, Länge, Stärke], …]. roll = Sekunden zwischen den Tönen */
    chord(i, b, notes, hits, o) {
      const ns = typeof notes === 'string' ? notes.split(' ') : notes;
      for (const [at, d, v = 0.6] of hits) ns.forEach((n, k) => s.note(i, b + at, n, d, v * (1 - 0.05 * (ns.length - 1 - k)), { ...o, late: (o?.roll ?? 0.006) * k }));
      return s;
    },
    /** Schlagzeug: 'x.o.' je Zeichen ein Schritt; x laut, o mittel, . Pause, - leise */
    beat(i, b, pattern, step = 0.25, v = 0.7, o) {
      [...pattern.replace(/\s/g, '')].forEach((c, k) => { if (c !== '.') ev.push({ b: b + k * step, i, v: v * ({ x: 1, o: 0.68, '-': 0.38 }[c]), o }); });
      return s;
    },
    sweep(i, b, d, v = 0.5, o) { ev.push({ b, i, d, v, o }); return s; },
  };
  return s;
}

/** Schlag → Schlag mit Swing (unit = 0.5: Achtel, 0.25: Sechzehntel) */
export function swung(b, swing, unit) {
  if (!swing || swing === 0.5) return b;
  const pair = unit * 2;
  const p = Math.floor(b / pair + 1e-6);
  const x = b / pair - p;
  return (p + (x < 0.5 ? x * 2 * swing : swing + (x - 0.5) * 2 * (1 - swing))) * pair;
}

/** Track fertig machen: sortieren, Zeiten in Sekunden. Einmal pro Track, danach gemerkt. */
export function compile(track) {
  if (track.compiled) return track.compiled;
  const s = createScore();
  const beats = track.write(s);
  const spb = 60 / track.bpm;
  const at = (b) => swung(b, track.swing, track.unit ?? 0.5) * spb;
  const notes = s.ev.sort((a, b) => a.b - b.b).map((e) => ({ ...e, t: at(e.b), sec: e.d ? e.d * spb : 0 }));
  track.compiled = { notes, beats, spb, length: beats * spb };
  return track.compiled;
}

/** Ein Ereignis spielen. t0 = Beginn des Stücks im AudioContext */
export function playNote(band, e, t0) {
  const { late = 0, roll, ...o } = e.o ?? {};
  const loose = DRUMS.has(e.i) ? 0.005 : 0.011;
  const t = Math.max(0, t0 + e.t + late + band.human() * loose);
  const v = e.v * (1 + band.human() * 0.14);
  if (DRUMS.has(e.i)) band.play(e.i, t, [v, o]);
  else if (SWEEPS.has(e.i)) band.play(e.i, t, [e.sec, v, o]);
  else band.play(e.i, t, [e.m, e.sec, v, o]);
}
