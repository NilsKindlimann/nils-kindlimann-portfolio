// Endstufe: Begrenzer und weiche Kante. Live und in der Offline-Prüfung dieselbe Kette.
import { amp, chain, cached, seeded, filt } from './dsp.js';
import { createBand } from './band.js';
import { compile, playNote } from './score.js';

const KNEE = 0.6;
const TOP = 0.9; // höher geht das Signal nie
export function createMaster(A, dest) {
  const input = amp(A, 1);
  const lim = A.createDynamicsCompressor();
  lim.threshold.value = -9;
  lim.knee.value = 6;
  lim.ratio.value = 12;
  lim.attack.value = 0.002;
  lim.release.value = 0.14;
  const level = amp(A, 0.58); // der Kompressor hebt von sich aus an, hier wieder abgezogen
  const soft = A.createWaveShaper();
  const N = 2049;
  const c = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const x = (i / (N - 1)) * 2 - 1;
    const a = Math.abs(x);
    c[i] = Math.sign(x) * (a < KNEE ? a : KNEE + (TOP - KNEE) * Math.tanh((a - KNEE) / (TOP - KNEE)));
  }
  soft.curve = c;
  const end = amp(A, 1);
  chain(input, lim, level, soft, end, dest);
  return { input, end };
}

/** Knistern und Rillenrauschen der Platte */
function vinylBuffer(A) {
  return cached(A, 'vinyl', () => {
    const r = seeded(77);
    const sr = A.sampleRate;
    const n = Math.ceil(sr * 7.3);
    const b = A.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      let y = 0;
      for (let i = 0; i < n; i++) { const w = r() * 2 - 1; y += (w - y) * 0.25; d[i] = y * 0.05 + w * 0.012; }
      for (let i = 0; i < 1500; i++) { const k = i / 1500; d[n - 1500 + i] = d[n - 1500 + i] * (1 - k) + d[i] * k; }
    }
    const [L, R] = [b.getChannelData(0), b.getChannelData(1)];
    for (let k = 0; k < 95; k++) {
      const at = Math.floor(r() * (n - 900));
      const a = 0.1 + 0.9 * r() ** 6;
      const len = 14 + r() * 90;
      const p = r();
      for (let i = 0; i < len * 5; i++) { const v = (r() * 2 - 1) * a * Math.exp(-i / len) * 0.8; L[at + i] += v * (1 - p * 0.6); R[at + i] += v * (0.4 + p * 0.6); }
    }
    return b;
  });
}

/** Eine Platte: Band, Klangfarbe des Lautsprechers und Knistern. schedule(bis) legt alle Töne bis zur Zeit «bis» an. */
export function createRecord(A, out, track, t0, from = 0) {
  const { notes, length } = compile(track);
  const gain = amp(A, track.trim ?? 1);
  const box = filt(A, 'highpass', 42, 0.6);
  const warm = filt(A, 'peaking', 260, 0.8, 1.5);
  const top = filt(A, 'highshelf', 6500, 0.7, -3);
  chain(gain, box, warm, top, out);
  const band = createBand(A, gain, track.band);
  const hiss = A.createBufferSource();
  hiss.buffer = vinylBuffer(A);
  hiss.loop = true;
  const hg = amp(A, 0.085 * (track.vinyl ?? 1));
  chain(hiss, filt(A, 'lowpass', 7000), hg, box);
  hiss.start(Math.max(0, t0 - 0.35));
  let k = notes.findIndex((n) => n.t >= from - 1e-4);
  if (k < 0) k = notes.length;
  const base = t0 - from;
  return {
    length,
    /** Stelle im Stück (Sekunden) zur Zeit t */
    pos: (t) => t - base,
    schedule(until) {
      for (; k < notes.length && base + notes[k].t < until; k++) {
        if (base + notes[k].t < A.currentTime - 0.12) continue; // zu spät (Rechner hing): auslassen statt nachholen
        playNote(band, notes[k], Math.max(base, A.currentTime - notes[k].t));
      }
    },
    stop(t, fade = 0.12) {
      gain.gain.setTargetAtTime(0, t, fade / 3);
      hg.gain.setTargetAtTime(0, t, fade / 2);
      hiss.stop(t + fade * 3);
      hiss.onended = () => { band.stop(); top.disconnect(); };
    },
  };
}

/** Prüfen und Messen: Musik, Geräusch oder beides durch die ganze Kette rechnen */
export async function renderOffline(sec, build, rate = 44100) {
  const A = new OfflineAudioContext(2, Math.ceil(sec * rate), rate);
  const m = createMaster(A, A.destination);
  const more = build(A, m.input); // Musik wird wie live in Portionen angelegt, sonst rechnet er an tausend wartenden Tönen
  if (more && A.suspend) for (let t = 0; t < sec; t += 0.5) A.suspend(t).then(() => { more(t + 1.2); A.resume(); });
  else more?.(1e9);
  return A.startRendering();
}
