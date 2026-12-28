// Raumton: fast unhörbar, folgt dem echten Wetter. Regen an der Scheibe, Wind ums Haus, bei Schnee wird es stiller.
import { noise, osc, filt, amp, chain, cached, seeded } from './dsp.js';

// Tropfen auf Glas als Schleife
function dropsBuffer(A) {
  return cached(A, 'drops', () => {
    const r = seeded(303);
    const sr = A.sampleRate;
    const n = Math.ceil(sr * 5);
    const b = A.createBuffer(1, n, sr);
    const d = b.getChannelData(0);
    for (let k = 0; k < 420; k++) {
      const at = Math.floor(r() * n);
      const f = 900 + r() * r() * 4200;
      const a = 0.08 + r() ** 5;
      const tau = sr * (0.0012 + r() * 0.004);
      for (let i = 0; i < tau * 6; i++) d[(at + i) % n] += Math.sin((i * f * 6.283) / sr) * a * Math.exp(-i / tau) * Math.min(1, i / 12);
    }
    let max = 0;
    for (const v of d) max = Math.max(max, Math.abs(v));
    for (let i = 0; i < n; i++) d[i] /= max;
    return b;
  });
}

export function createAmbience(A, out, t0 = A.currentTime) {
  const mix = amp(A, 1);
  mix.connect(out);
  const layer = (src, ...fx) => { const g = amp(A, 0); chain(src, ...fx, g, mix); return g; };
  const wob = (f, depth, target) => chain(osc(A, 'sine', f, t0), amp(A, depth), target);

  const air = layer(noise(A, t0, 0, { sec: 3, tint: 0.96 }), filt(A, 'lowpass', 240)); // Zimmer
  const city = layer(noise(A, t0, 0, { sec: 5, tint: 0.93 }), filt(A, 'bandpass', 150, 0.6)); // Stadt weit weg
  const windF = filt(A, 'bandpass', 480, 1.6);
  const gustG = amp(A, 0.6);
  wob(0.07, 170, windF.frequency);
  wob(0.11, 0.25, gustG.gain);
  wob(0.031, 0.15, gustG.gain);
  const wind = layer(noise(A, t0, 0, { sec: 4, tint: 0.5 }), windF, gustG);
  const pane = filt(A, 'lowpass', 2600); // offener Vorhang: heller
  const drops = A.createBufferSource();
  drops.buffer = dropsBuffer(A);
  drops.loop = true;
  drops.start(t0);
  const drip = layer(drops, pane);
  const rain = layer(noise(A, t0, 0, { sec: 3.5, tint: 0.2 }), filt(A, 'highpass', 500), pane);

  return {
    /** w = Wetter (weather.js), curtain 0…1 offen, day 0…1 */
    set(w = {}, { curtain = 1, day = 0, t = A.currentTime, tau = 1.6 } = {}) {
      const open = 0.45 + 0.55 * curtain;
      const wet = w.state === 'rain' || w.state === 'storm';
      const hard = wet ? Math.min(1, 0.45 + (w.precipitation ?? 0.5) * 0.25 + (w.state === 'storm' ? 0.4 : 0)) : 0;
      const quiet = w.state === 'snow' ? 0.35 : w.state === 'fog' ? 0.6 : 1; // Schnee schluckt den Schall
      const blow = Math.min(1, (w.wind ?? 5) / 45);
      const go = (g, v) => g.gain.setTargetAtTime(v, t, tau);
      go(air, 0.012);
      go(city, 0.016 * quiet * open * (0.5 + 0.5 * day));
      go(wind, 0.004 + 0.035 * blow * open);
      go(rain, 0.011 * hard * open);
      go(drip, 0.035 * hard * open);
      pane.frequency.setTargetAtTime(1500 + 3200 * curtain, t, 0.4);
    },
  };
}
