// Geräusche des Schreibtischs: kurz, leise, alle berechnet (keine Audiofiles).
// Jeder Effekt: (A, out, t, o, r) → Länge in Sekunden. r = Zufall 0…1, damit nie zweimal genau dasselbe klingt.
import { noise, noiseBuffer, osc, filt, amp, strike, shape, chain, cached, seeded } from './dsp.js';

/** Papierknistern: viele winzige Körner statt gleichmässigem Rauschen */
export function paperBuffer(A) {
  return cached(A, 'paper', () => {
    const r = seeded(99);
    const n = Math.ceil(A.sampleRate * 1.6);
    const b = A.createBuffer(1, n, A.sampleRate);
    const d = b.getChannelData(0);
    for (let g = 0; g < 900; g++) {
      const at = Math.floor(r() * n);
      const len = Math.floor(A.sampleRate * (0.0006 + r() * r() * 0.012));
      const a = 0.12 + r() ** 3;
      for (let i = 0; i < len; i++) d[(at + i) % n] += (r() * 2 - 1) * a * (1 - i / len) ** 2;
    }
    let max = 0;
    for (const v of d) max = Math.max(max, Math.abs(v));
    for (let i = 0; i < n; i++) d[i] /= max;
    return b;
  });
}
function paper(A, t, dur, r, rate = 1) {
  const s = A.createBufferSource();
  s.buffer = paperBuffer(A);
  s.loop = true;
  s.playbackRate.value = rate;
  s.start(t, r() * 1.4);
  s.stop(t + dur);
  return s;
}
// dumpfer Schlag: Sinus, der schnell fällt
function thud(A, out, t, f, peak, tau, drop = 2.2) {
  const o = osc(A, 'sine', f * drop, t, t + tau * 7);
  o.frequency.setTargetAtTime(f, t, tau * 0.28);
  chain(o, strike(A, t, peak, tau, 0.0015), out);
}
function tick(A, out, t, f, peak, tau, Q = 1.4) {
  chain(noise(A, t, Math.max(0.03, tau * 8), { offset: f % 1 + peak }), filt(A, 'bandpass', f, Q), strike(A, t, peak, tau, 0.0006), out);
}
function ping(A, out, t, f, peak, tau) { chain(osc(A, 'sine', f, t, t + tau * 7), strike(A, t, peak, tau, 0.002), out); }

export const EFFECTS = {
  // ---------- Papier ----------
  /** Seite umblättern: anheben, rauschen, weich auflegen */
  page(A, out, t, { k = 1 } = {}, r) {
    const d = 0.3 + r() * 0.05;
    const f = filt(A, 'bandpass', 1300, 0.6);
    f.frequency.setValueAtTime(1100, t);
    f.frequency.linearRampToValueAtTime(3600 + r() * 600, t + d * 0.7);
    f.frequency.linearRampToValueAtTime(1500, t + d + 0.1);
    chain(paper(A, t, d + 0.12, r, 0.9 + r() * 0.3), f, shape(A, t, [[0, 0], [0.05, 0.16 * k], [d * 0.7, 0.3 * k], [d + 0.1, 0]]), out);
    chain(noise(A, t, d + 0.1, { offset: r() }), filt(A, 'bandpass', 1900, 0.5), shape(A, t, [[0, 0], [d * 0.6, 0.03 * k], [d + 0.05, 0]]), out);
    EFFECTS.pageLand(A, out, t + d, { k }, r);
    return d + 0.3;
  },
  pageLand(A, out, t, { k = 1 } = {}, r) {
    chain(noise(A, t, 0.16, { tint: 0.75, offset: r() }), filt(A, 'lowpass', 900), strike(A, t, 0.16 * k, 0.028, 0.006), out);
    chain(paper(A, t, 0.12, r, 1.2), filt(A, 'highpass', 1500), strike(A, t, 0.14 * k, 0.02, 0.002), out);
    return 0.25;
  },
  /** Klebestreifen löst sich */
  peel(A, out, t, o, r) {
    const f = filt(A, 'bandpass', 1800, 0.9);
    f.frequency.setValueAtTime(1500, t);
    f.frequency.linearRampToValueAtTime(4200, t + 0.17);
    chain(paper(A, t, 0.22, r, 1.5 + r() * 0.3), f, shape(A, t, [[0, 0], [0.02, 0.3], [0.15, 0.2], [0.2, 0]]), out);
    return 0.25;
  },
  /** Zettel angedrückt: Fingerkuppe auf Papier auf Kork */
  stick(A, out, t, o, r) {
    thud(A, out, t, 120 + r() * 15, 0.2, 0.03, 1.5);
    chain(paper(A, t, 0.1, r, 1), filt(A, 'bandpass', 2200, 0.6), strike(A, t, 0.24, 0.02, 0.002), out);
    return 0.25;
  },
  /** Karte: Karton schnippt */
  card(A, out, t, o, r) {
    tick(A, out, t, 2900 + r() * 300, 0.18, 0.007);
    chain(noise(A, t + 0.01, 0.14, { offset: r() }), filt(A, 'bandpass', 1500, 0.8), shape(A, t, [[0, 0], [0.04, 0.05], [0.13, 0]]), out);
    return 0.2;
  },

  // ---------- Schalter und Tasten ----------
  /** Druckknopf der Lampe: Klick hinein, leiserer Klick heraus */
  lamp(A, out, t, { on = true } = {}, r) {
    const f = on ? 1 : 0.86;
    tick(A, out, t, 2500 * f, 0.26, 0.0035);
    thud(A, out, t, 190 * f, 0.17, 0.014, 1.8);
    tick(A, out, t + 0.085, 3300 * f, 0.14, 0.003);
    ping(A, out, t + 0.002, 1240 * f, 0.018, 0.04);
    return 0.3;
  },
  /** Taste: Anschlag auf Blech, jede etwas anders. big = Leertaste und Enter */
  key(A, out, t, { big = false } = {}, r) {
    const p = 0.9 + r() * 0.22;
    tick(A, out, t, 2600 * p, 0.13, 0.004);
    tick(A, out, t + 0.004, 900 * p, 0.12, 0.008, 1);
    thud(A, out, t, (big ? 115 : 170) * p, big ? 0.17 : 0.1, big ? 0.022 : 0.014, 1.4);
    return 0.15;
  },
  /** Maustaste: runter und wieder hoch */
  click(A, out, t, o, r) {
    const p = 0.95 + r() * 0.1;
    tick(A, out, t, 3400 * p, 0.17, 0.0022, 2);
    thud(A, out, t, 260 * p, 0.06, 0.007, 1.3);
    tick(A, out, t + 0.07, 4300 * p, 0.09, 0.0018, 2);
    return 0.15;
  },
  /** Finger auf Glas */
  tap(A, out, t, o, r) {
    const p = 0.94 + r() * 0.12;
    thud(A, out, t, 300 * p, 0.12, 0.011, 1.5);
    tick(A, out, t, 1900 * p, 0.07, 0.003);
    return 0.12;
  },
  /** iPhone entsperrt */
  unlock(A, out, t) {
    tick(A, out, t, 2300, 0.14, 0.004);
    thud(A, out, t, 210, 0.1, 0.016, 1.5);
    tick(A, out, t + 0.055, 3100, 0.1, 0.003);
    return 0.2;
  },
  /** Vibration: das Telefon brummt auf dem Holz */
  buzz(A, out, t, o, r) {
    for (const at of [0, 0.13]) {
      const g = shape(A, t + at, [[0, 0], [0.012, 0.16], [0.065, 0.15], [0.085, 0]]);
      const s = osc(A, 'sawtooth', 158, t + at, t + at + 0.1);
      chain(s, filt(A, 'lowpass', 420, 2), g, out);
      chain(noise(A, t + at, 0.09, { tint: 0.8, offset: r() }), filt(A, 'bandpass', 240, 2), amp(A, 0.5), g);
    }
    return 0.35;
  },
  shutter(A, out, t) {
    tick(A, out, t, 3000, 0.22, 0.004);
    tick(A, out, t + 0.03, 1700, 0.16, 0.009, 1);
    tick(A, out, t + 0.075, 3900, 0.18, 0.004);
    return 0.25;
  },

  // ---------- MacBook ----------
  winOpen(A, out, t) {
    ping(A, out, t, 520, 0.05, 0.04);
    ping(A, out, t + 0.035, 780, 0.04, 0.06);
    return 0.35;
  },
  winClose(A, out, t) {
    ping(A, out, t, 640, 0.045, 0.03);
    ping(A, out, t + 0.03, 430, 0.04, 0.05);
    return 0.3;
  },
  /** Fenster fliesst ins Dock (back: heraus) */
  genie(A, out, t, { back = false } = {}, r) {
    const f = filt(A, 'bandpass', 700, 2.4);
    const [a, b] = back ? [420, 1700] : [1700, 380];
    f.frequency.setValueAtTime(a, t);
    f.frequency.exponentialRampToValueAtTime(b, t + 0.4);
    chain(noise(A, t, 0.46, { tint: 0.4, offset: r() }), f, shape(A, t, [[0, 0], [0.12, 0.13], [0.42, 0]]), out);
    if (!back) thud(A, out, t + 0.38, 210, 0.07, 0.02, 1.4);
    return 0.55;
  },

  // ---------- Dinge auf dem Tisch ----------
  /** Keramik auf Holz */
  cup(A, out, t, { k = 1 } = {}) {
    thud(A, out, t, 165, 0.17 * k, 0.026, 1.5);
    [1480, 2370, 3920].forEach((f, i) => ping(A, out, t, f, (0.05 * k) / (i + 1), 0.035 / (1 + i * 0.4)));
    return 0.3;
  },
  /** ein leiser Schluck */
  sip(A, out, t, o, r) {
    const f = filt(A, 'bandpass', 1400, 3);
    f.frequency.setValueAtTime(1100, t);
    f.frequency.linearRampToValueAtTime(2300, t + 0.3);
    chain(noise(A, t, 0.36, { offset: r() }), f, shape(A, t, [[0, 0], [0.08, 0.06], [0.26, 0.085], [0.34, 0]]), out);
    const g = osc(A, 'sine', 210, t + 0.42, t + 0.6);
    g.frequency.linearRampToValueAtTime(390, t + 0.5);
    chain(g, shape(A, t + 0.42, [[0, 0], [0.03, 0.09], [0.11, 0]]), out);
    return 0.65;
  },
  /** Vorhangringe auf der Stange */
  rings(A, out, t, o, r) {
    for (let i = 0; i < 7; i++) {
      const at = t + i * 0.055 + r() * 0.03;
      ping(A, out, at, 2300 + r() * 1700, 0.018 + r() * 0.016, 0.03);
      tick(A, out, at, 3600, 0.035, 0.003);
    }
    return 0.65;
  },

  // ---------- Spiele ----------
  eat(A, out, t, { n = 0 } = {}) { // Tonleiter steigt mit den Punkten
    const f = 392 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][n % 8] / 12);
    ping(A, out, t, f, 0.11, 0.05);
    ping(A, out, t + 0.045, f * 1.5, 0.08, 0.07);
    return 0.4;
  },
  bonus(A, out, t) {
    [523, 659, 784, 1047].forEach((f, i) => { ping(A, out, t + i * 0.055, f, 0.09, 0.09); ping(A, out, t + i * 0.055, f * 2, 0.025, 0.05); });
    return 0.7;
  },
  crash(A, out, t, o, r) {
    thud(A, out, t, 70, 0.32, 0.06, 2.6);
    chain(noise(A, t, 0.3, { tint: 0.6, offset: r() }), filt(A, 'lowpass', 1100), strike(A, t, 0.16, 0.05), out);
    ping(A, out, t + 0.12, 233, 0.06, 0.12);
    ping(A, out, t + 0.24, 175, 0.06, 0.16);
    return 0.9;
  },
  /** Auswertung bei Easy Ease: je besser, desto heller. k = 0…1 */
  score(A, out, t, { k = 0.5 } = {}) {
    const n = k > 0.85 ? [0, 4, 7, 12] : k > 0.5 ? [0, 4, 7] : [0, 3];
    n.forEach((s, i) => ping(A, out, t + i * 0.07, 440 * 2 ** (s / 12), 0.09, 0.12));
    return 0.8;
  },

  // ---------- Jukebox ----------
  /** Wahltaste rastet ein */
  select(A, out, t, o, r) {
    tick(A, out, t, 1900 + r() * 200, 0.26, 0.005);
    thud(A, out, t, 135, 0.24, 0.024, 1.6);
    tick(A, out, t + 0.06, 2700, 0.12, 0.004);
    ping(A, out, t + 0.004, 820, 0.02, 0.05);
    return 0.3;
  },
  /** Plattenwechsler: Motor läuft an, Platte gleitet, rastet ein */
  changer(A, out, t, { d = 1.15 } = {}, r) {
    const g = shape(A, t, [[0, 0], [0.1, 0.05], [d - 0.12, 0.045], [d, 0]]);
    const m = osc(A, 'sawtooth', 62, t, t + d);
    m.frequency.linearRampToValueAtTime(96, t + 0.25);
    m.frequency.linearRampToValueAtTime(72, t + d);
    chain(m, filt(A, 'bandpass', 310, 1.4), g, out);
    chain(noise(A, t, d, { tint: 0.5, offset: r() }), filt(A, 'bandpass', 900, 1.2), amp(A, 0.5), g);
    for (const [at, f] of [[0.02, 170], [d * 0.48, 210], [d - 0.03, 125]]) { thud(A, out, t + at, f, 0.18, 0.018, 1.5); tick(A, out, t + at, 2100 + f * 3, 0.12, 0.005); }
    return d + 0.2;
  },
  /** Nadel setzt auf */
  needle(A, out, t, o, r) {
    thud(A, out, t, 62, 0.2, 0.05, 1.7);
    for (let i = 0; i < 9; i++) tick(A, out, t + 0.03 + r() * 0.5, 1800 + r() * 3000, 0.03 + r() * 0.09, 0.0014);
    return 0.7;
  },
  needleUp(A, out, t) {
    tick(A, out, t, 1500, 0.09, 0.006);
    thud(A, out, t, 95, 0.09, 0.03, 1.5);
    return 0.3;
  },

  // ---------- Hope ----------
  /** Miauen: Tonhöhe hoch und wieder runter, durch einen «Mund»-Filter. soft = von weit weg */
  meow(A, out, t, { soft = false } = {}, r) {
    const k = soft ? 0.35 : 1;
    const p = 0.96 + r() * 0.08;
    const o = osc(A, 'sawtooth', 520 * p, t, t + 0.7);
    o.frequency.linearRampToValueAtTime(900 * p, t + 0.18);
    o.frequency.linearRampToValueAtTime(640 * p, t + 0.55);
    const f = filt(A, 'bandpass', 900, 3);
    f.frequency.setValueAtTime(900, t);
    f.frequency.linearRampToValueAtTime(1700, t + 0.2);
    f.frequency.linearRampToValueAtTime(800, t + 0.6);
    chain(o, f, filt(A, 'lowpass', 4200), shape(A, t, [[0, 0], [0.06, 0.32 * k], [0.4, 0.22 * k], [0.65, 0]]), out);
    return 0.75;
  },
  /** Schnurren: 25 Schläge pro Sekunde, ein- und ausgeatmet verschieden */
  purr(A, out, t, { sec = 2.6 } = {}, r) {
    const pts = [[0, 0]];
    for (let x = 0.4, hi = true; x < sec - 0.35; x += 0.75, hi = !hi) pts.push([x, hi ? 0.62 : 0.38]);
    pts.push([sec, 0]);
    const am = amp(A, 0.5);
    const lfo = osc(A, 'sine', 25, t, t + sec);
    lfo.frequency.linearRampToValueAtTime(23, t + sec);
    chain(lfo, amp(A, 0.5), am.gain);
    chain(noise(A, t, sec, { tint: 0.7, offset: r() }), filt(A, 'lowpass', 330), am, shape(A, t, pts), out);
    return sec;
  },
  /** Leckerli in der Blechdose */
  rattle(A, out, t, o, r) {
    for (let i = 0; i < 6; i++) tick(A, out, t + i * 0.06 + r() * 0.025, 2600 + r() * 1800, 0.3, 0.014, 5);
    return 0.5;
  },
  /** Vier Pfoten landen auf Holz */
  thump(A, out, t) {
    thud(A, out, t, 52, 0.3, 0.05, 2.5);
    thud(A, out, t + 0.045, 60, 0.16, 0.04, 2.2);
    return 0.35;
  },
  /** kleiner Metallklang (Anhänger) */
  tink(A, out, t) {
    [2350, 3720, 5480].forEach((f, i) => ping(A, out, t, f, 0.05 / (i + 1), 0.16 - i * 0.04));
    return 0.9;
  },
};

// ---------- Reiben: ein Geräusch, das der Bewegung folgt (Seite, Stift, Stoff) ----------
const RUBS = {
  page: { f: [900, 3200], Q: 0.6, level: 0.2, paper: true },
  pen: { f: [1700, 3600], Q: 1.1, level: 0.09, paper: true },
  cloth: { f: [350, 1100], Q: 0.5, level: 0.13 },
  leaf: { f: [1500, 3800], Q: 0.8, level: 0.07, paper: true },
};
export function createRub(A, out, kind) {
  const R = RUBS[kind];
  const s = A.createBufferSource();
  s.buffer = R.paper ? paperBuffer(A) : noiseBuffer(A, 2, 0.5);
  s.loop = true;
  const f = filt(A, 'bandpass', R.f[0], R.Q);
  const g = amp(A, 0);
  chain(s, f, g, out);
  s.start(A.currentTime);
  return {
    /** Tempo 0…1; hört von selbst auf, wenn nichts mehr kommt */
    move(speed, t = A.currentTime) {
      const k = Math.min(1, Math.max(0, speed));
      f.frequency.setTargetAtTime(R.f[0] + (R.f[1] - R.f[0]) * k, t, 0.04);
      s.playbackRate.setTargetAtTime(0.7 + 0.7 * k, t, 0.05);
      g.gain.cancelScheduledValues(t);
      g.gain.setTargetAtTime(R.level * k ** 0.8, t, 0.025);
      g.gain.setTargetAtTime(0, t + 0.07, 0.05);
    },
    stop() { try { s.stop(); } catch { /* schon aus */ } g.disconnect(); },
  };
}
