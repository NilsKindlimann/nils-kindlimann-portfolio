// Bausteine für alle Klänge. Jede Funktion bekommt ihren AudioContext übergeben, damit dieselben Klänge
// live und offline (OfflineAudioContext, zum Prüfen) entstehen.

/** fester Zufall: gleiche Zahl, gleicher Klang */
export function seeded(seed) {
  let s = seed % 2147483647 || 1;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

const NAMES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** 'Bb3' → MIDI-Nummer (B = deutsches H) */
export function midi(name) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) throw new Error(`Unbekannter Ton: ${name}`);
  return NAMES[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) + 1) * 12;
}
export const hz = (m) => 440 * 2 ** ((m - 69) / 12);

// Puffer pro Kontext merken (Rauschen, gezupfte Saiten, Hall)
const caches = new WeakMap();
export function cached(A, key, make) {
  if (!caches.has(A)) caches.set(A, new Map());
  const c = caches.get(A);
  if (!c.has(key)) c.set(key, make());
  return c.get(key);
}

export function noiseBuffer(A, sec = 2, tint = 0) { // tint 0 = weiss … 0.98 = dunkel
  return cached(A, `noise-${sec}-${tint}`, () => {
    const r = seeded(4711 + Math.round(tint * 100));
    const n = Math.ceil(A.sampleRate * sec);
    const b = A.createBuffer(1, n, A.sampleRate);
    const d = b.getChannelData(0);
    let y = 0;
    const g = Math.sqrt((1 + tint) / (1 - tint)); // gleiche Lautstärke trotz Tiefpass
    for (let i = 0; i < n; i++) d[i] = (y = tint * y + (1 - tint) * (r() * 2 - 1)) * g * 0.8;
    // Naht überblenden, damit die Schleife nicht knackt
    const x = Math.min(2000, n >> 2);
    for (let i = 0; i < x; i++) { const k = i / x; d[n - x + i] = d[n - x + i] * (1 - k) + d[i] * k; }
    return b;
  });
}
export function noise(A, t, dur, { sec = 2, tint = 0, loop = true, offset = 0 } = {}) {
  const s = A.createBufferSource();
  s.buffer = noiseBuffer(A, sec, tint);
  s.loop = loop;
  if (loop) s.loopEnd = s.buffer.duration - Math.min(2000, s.buffer.length >> 2) / A.sampleRate;
  s.start(t, offset % (sec * 0.6));
  if (dur) s.stop(t + dur);
  return s;
}
export function osc(A, type, f, t, end) {
  const o = A.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  o.start(t);
  if (end) o.stop(end);
  return o;
}
export function filt(A, type, f, Q = 0.7, gain = 0) {
  const x = A.createBiquadFilter();
  x.type = type;
  x.frequency.value = f;
  x.Q.value = Q;
  if (gain) x.gain.value = gain;
  return x;
}
export function amp(A, v = 1) { const g = A.createGain(); g.gain.value = v; return g; }
/** Hüllkurve aus Punkten [[Sekunden, Pegel], …], linear */
export function shape(A, t, pts) {
  const g = A.createGain();
  g.gain.setValueAtTime(pts[0][1], t + pts[0][0]);
  for (const [dt, v] of pts.slice(1)) g.gain.linearRampToValueAtTime(v, t + dt);
  return g;
}
/** Anschlag und natürliches Ausklingen (tau = Zeitkonstante) */
export function strike(A, t, peak, tau, attack = 0.002) {
  const g = A.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + attack);
  g.gain.setTargetAtTime(0, t + attack, tau);
  return g;
}
export function chain(...n) { for (let i = 1; i < n.length; i++) n[i - 1].connect(n[i]); return n.at(-1); }

/** Gezupfte Saite nach Karplus-Strong. damp = Höhenverlust, ring = Nachklang in Sekunden, pick = Zupfstelle 0…0.5 */
export function pluckBuffer(A, m, { ring = 2, bright = 0.6, pick = 0.18, len = 2.4 } = {}) {
  return cached(A, `pluck-${m}-${ring}-${bright}-${pick}`, () => {
    const sr = A.sampleRate;
    const f = hz(m);
    const N = Math.floor(sr / f + 0.5);
    const exact = sr / (N - 0.5); // Tonhöhe der Schleife; der Rest wird über die Abspielgeschwindigkeit gestimmt
    const r = seeded(m * 97 + 11);
    const line = new Float32Array(N);
    let lp = 0;
    for (let i = 0; i < N; i++) line[i] = lp += (r() * 2 - 1 - lp) * bright;
    const p = Math.max(1, Math.floor(N * pick)); // Kammfilter der Zupfstelle
    const ex = line.map((v, i) => v - line[(i - p + N) % N]);
    let mean = 0;
    for (const v of ex) mean += v / N;
    let max = 0;
    for (let i = 0; i < N; i++) max = Math.max(max, Math.abs(ex[i] -= mean));
    const n = Math.ceil(sr * len);
    const b = A.createBuffer(1, n, sr);
    const d = b.getChannelData(0);
    const loss = 10 ** (-3 / (ring * f)); // −60 dB nach «ring» Sekunden
    let k = 0;
    for (let i = 0; i < n; i++) {
      const v = ex[k];
      const nx = ex[(k + 1) % N];
      d[i] = v / max;
      ex[k] = (v + nx) * 0.5 * loss;
      k = (k + 1) % N;
    }
    const fade = Math.floor(sr * 0.05);
    for (let i = 0; i < fade; i++) d[n - 1 - i] *= i / fade;
    b.tune = f / exact;
    return b;
  });
}

/** Hall: weiches, dunkler werdendes Rauschen */
export function roomBuffer(A, sec = 1.8, dark = 0.6) {
  return cached(A, `room-${sec}-${dark}`, () => {
    const n = Math.ceil(A.sampleRate * sec);
    const b = A.createBuffer(2, n, A.sampleRate);
    for (let c = 0; c < 2; c++) {
      const r = seeded(31 + c * 977);
      const d = b.getChannelData(c);
      let y = 0;
      let sum = 0;
      for (let i = 0; i < n; i++) {
        const k = i / n;
        const a = Math.max(0.03, (1 - dark) * (1 - k) ** 1.5); // Höhen verschwinden zuerst
        y += (r() * 2 - 1 - y) * a;
        d[i] = y * Math.exp(-k * 6.2) * Math.min(1, i / (A.sampleRate * 0.006)) / Math.sqrt(a);
        sum += d[i] * d[i];
      }
      const g = 1 / Math.sqrt(sum);
      for (let i = 0; i < n; i++) d[i] *= g;
    }
    return b;
  });
}
