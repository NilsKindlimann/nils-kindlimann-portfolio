// Die Hausband der Jukebox: Instrumente aus Web Audio. Jedes spielt einen Ton zur Zeit t und räumt sich selbst auf.
// createBand(A, out) baut Raum, Echo und Bandlauf; alle Instrumente gehen durch dieselben Wege wie an einem Mischpult.
import { hz, seeded, noise, osc, filt, amp, strike, shape, chain, pluckBuffer, roomBuffer } from './dsp.js';

export function createBand(A, out, { seed = 1, room = 1.8, dark = 0.6, wet = 0.5, echo = 0, echoBack = 0.35, wow = 4 } = {}) {
  const r = seeded(seed);
  const mix = amp(A, 1);
  mix.connect(out);
  // Hall
  const send = amp(A, wet);
  const conv = A.createConvolver();
  conv.normalize = false;
  conv.buffer = roomBuffer(A, room, dark);
  chain(send, filt(A, 'highpass', 180), conv, mix);
  // Echo, links und rechts versetzt
  const tape = amp(A, 1);
  if (echo) {
    const l = A.createDelay(2);
    const rr = A.createDelay(2);
    l.delayTime.value = echo;
    rr.delayTime.value = echo;
    const fb = amp(A, echoBack);
    const tone = filt(A, 'lowpass', 2400);
    const pl = A.createStereoPanner();
    const pr = A.createStereoPanner();
    pl.pan.value = -0.55;
    pr.pan.value = 0.55;
    chain(tape, tone, l, pl, mix);
    chain(l, rr, pr, mix);
    chain(rr, fb, tone);
  }
  // Gleichlauf: die Platte eiert ein paar Cent
  const drift = amp(A, wow);
  const lfos = [osc(A, 'sine', 0.55, 0), osc(A, 'sine', 5.1, 0)];
  lfos[0].connect(drift);
  chain(lfos[1], amp(A, 0.18), drift);
  const trem = osc(A, 'sine', 4.6, 0); // Tremolo für E-Piano und Vibraphon
  lfos.push(trem);

  // Pfad eines Tons: Pan, trocken, Hall und Echo
  function route(node, { pan = 0, rev = 0.2, dly = 0 } = {}) {
    let n = node;
    if (pan) { n = A.createStereoPanner(); n.pan.value = pan; node.connect(n); }
    n.connect(mix);
    if (rev) chain(n, amp(A, rev), send);
    if (dly && echo) chain(n, amp(A, dly), tape);
  }
  const tune = (o, cents = 0) => { if (cents) o.detune.value = cents; if (wow) drift.connect(o.detune); return o; }; // wow 0 spart viel Rechenzeit

  const I = {
    /** E-Piano: Stimmgabel (Sinus, vom eigenen Ton moduliert) plus heller Anschlag */
    ep(t, m, d, v = 0.7, o = {}) {
      const f = hz(m);
      const end = t + d + 0.5;
      const car = tune(osc(A, 'sine', f, t, end));
      const mod = tune(osc(A, 'sine', f, t, end));
      const mg = A.createGain();
      mg.gain.setValueAtTime(f * (0.5 + 1.5 * v), t);
      mg.gain.setTargetAtTime(f * 0.22, t, 0.35);
      chain(mod, mg, car.frequency);
      const tine = osc(A, 'sine', Math.min(f * 14, 9000), t, t + 0.25);
      const tg = strike(A, t, f * 0.9 * v * v, 0.045);
      chain(tine, tg, car.frequency);
      const g = A.createGain();
      const lvl = 0.2 * v * Math.min(1, 1.25 - (m - 48) / 90);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(lvl, t + 0.004);
      g.gain.setTargetAtTime(lvl * 0.18, t + 0.004, 0.9);
      g.gain.setTargetAtTime(0, t + d, 0.09);
      const p = A.createStereoPanner();
      chain(trem, amp(A, o.trem ?? 0.25), p.pan);
      chain(car, g, p);
      route(p, { rev: 0.25, ...o });
    },
    /** Klavier mit Filz: dumpf, weich, langer Nachklang */
    felt(t, m, d, v = 0.6, o = {}) {
      const f = hz(m);
      const end = t + d + 1.6;
      const lvl = 0.26 * v;
      const out2 = filt(A, 'lowpass', 900 + 2200 * v, 0.3);
      [[1, 1, 1.6], [2.002, 0.34, 0.8], [3.006, 0.14, 0.45], [4.015, 0.06, 0.25]].forEach(([k, a, tau]) => {
        const g = strike(A, t, lvl * a, tau * Math.min(1.3, 60 / m + 0.2), 0.006);
        g.gain.setTargetAtTime(0, t + d, 0.35);
        chain(tune(osc(A, 'sine', f * k, t, end), k * 1.5 - 2), g, out2);
      });
      const n = noise(A, t, 0.06, { tint: 0.9, offset: r() });
      chain(n, strike(A, t, 0.05 * v, 0.014), out2); // Hammer
      route(out2, { rev: 0.5, ...o });
    },
    /** Vibraphon */
    vibes(t, m, d, v = 0.6, o = {}) {
      const f = hz(m);
      const end = t + d + 0.9;
      const g = amp(A, 0.78);
      chain(trem, amp(A, 0.2), g.gain);
      [[1, 1, 1.1], [3.98, 0.16, 0.28], [9.9, 0.05, 0.05]].forEach(([k, a, tau]) => {
        if (f * k > 14000) return;
        const e = strike(A, t, 0.21 * v * a, tau, 0.003);
        e.gain.setTargetAtTime(0, t + d, 0.22);
        chain(tune(osc(A, 'sine', f * k, t, end)), e, g);
      });
      route(g, { rev: 0.45, ...o });
    },
    /** gezupfte Saite: Gitarre, Pizzicato, Kontrabass je nach Einstellung */
    string(t, m, d, v = 0.7, { ring = 1.8, bright = 0.45, pick = 0.18, tone = 3200, body = 0, level = 0.42, off = 0.06, ...o } = {}) {
      const b = pluckBuffer(A, m, { ring, bright, pick });
      const s = A.createBufferSource();
      s.buffer = b;
      s.playbackRate.value = b.tune;
      if (s.detune && wow) drift.connect(s.detune);
      const g = shape(A, t, [[0, level * v], [Math.max(0.01, d), level * v]]);
      g.gain.setTargetAtTime(0, t + d, off);
      const lp = filt(A, 'lowpass', tone * (0.55 + 0.6 * v), 0.4);
      let n = chain(s, lp);
      if (body) n = chain(n, filt(A, 'peaking', body, 1.1, 5));
      n.connect(g);
      s.start(t);
      s.stop(t + Math.min(2.35 / b.tune, d + off * 6));
      route(g, { rev: 0.2, ...o });
    },
    guitar(t, m, d, v, o) { I.string(t, m, d, v, { ring: 2.6, bright: 0.4, pick: 0.22, tone: 3000, body: 210, level: 0.46, off: 0.12, ...o }); },
    pizz(t, m, d, v, o) { I.string(t, m, Math.min(d, 0.26), v, { ring: 0.5, bright: 0.5, pick: 0.3, tone: 2300, body: 420, level: 0.62, off: 0.05, ...o }); },
    /** Kontrabass: Saite plus warmer Grundton */
    upright(t, m, d, v = 0.8, o = {}) {
      I.string(t, m, d, v, { ring: 1.5, bright: 0.32, pick: 0.13, tone: 1100, body: 130, level: 0.5, off: 0.05, rev: 0.05, ...o });
      const g = strike(A, t, 0.3 * v, 0.55, 0.012);
      g.gain.setTargetAtTime(0, t + d, 0.05);
      chain(tune(osc(A, 'sine', hz(m), t, t + d + 0.35)), g);
      route(g, { rev: 0 });
    },
    /** runder Synthbass */
    sub(t, m, d, v = 0.8, { cut = 420, ...o } = {}) {
      const end = t + d + 0.3;
      const f = filt(A, 'lowpass', cut, 1.2);
      f.frequency.setValueAtTime(cut * 2.6, t);
      f.frequency.setTargetAtTime(cut, t, 0.07);
      const g = shape(A, t, [[0, 0], [0.008, 0.3 * v], [Math.max(0.02, d), 0.24 * v]]);
      g.gain.setTargetAtTime(0, t + d, 0.03);
      chain(tune(osc(A, 'triangle', hz(m), t, end)), f);
      chain(tune(osc(A, 'sawtooth', hz(m), t, end), 4), amp(A, 0.3), f);
      chain(f, g);
      route(g, { rev: 0, ...o });
    },
    /** Fläche: verstimmte Sägezähne hinter einem weichen Filter */
    pad(t, m, d, v = 0.5, { cut = 900, open = 1.5, att = 0.8, rel = 0.9, ...o } = {}) {
      const end = t + d + rel * 4;
      const f = filt(A, 'lowpass', cut, 0.5);
      f.frequency.setValueAtTime(cut * 0.6, t);
      f.frequency.linearRampToValueAtTime(cut * open, t + d * 0.6);
      f.frequency.linearRampToValueAtTime(cut * 0.8, t + d);
      const g = shape(A, t, [[0, 0], [Math.min(att, d * 0.8), 0.055 * v], [d, 0.05 * v]]);
      g.gain.setTargetAtTime(0, t + d, rel);
      for (const [type, c, a] of [['sawtooth', -8, 1], ['sawtooth', 7, 1], ['triangle', 0, 1.4]]) chain(tune(osc(A, type, hz(m), t, end), c), amp(A, a), f);
      chain(f, g);
      route(g, { rev: 0.5, pan: (r() - 0.5) * 0.7, ...o });
    },
    /** Glas und Eis: Teiltöne, die nicht ganz harmonisch sind */
    glass(t, m, d, v = 0.5, o = {}) {
      const f = hz(m);
      const g = amp(A, 1);
      [[1, 1, 1.3], [2.76, 0.32, 0.6], [5.4, 0.12, 0.25]].forEach(([k, a, tau]) => {
        if (f * k > 15000) return;
        chain(osc(A, 'sine', f * k, t, t + tau * 6), strike(A, t, 0.13 * v * a, tau, 0.004), g);
      });
      route(g, { rev: 0.9, pan: (r() - 0.5) * 1.2, ...o });
    },
    /** warme Solostimme mit spätem Vibrato */
    lead(t, m, d, v = 0.6, { cut = 1700, from = 0, ...o } = {}) {
      const end = t + d + 0.5;
      const f = filt(A, 'lowpass', cut, 1.4);
      f.frequency.setValueAtTime(cut * 0.5, t);
      f.frequency.linearRampToValueAtTime(cut * (0.8 + 0.5 * v), t + 0.09);
      f.frequency.setTargetAtTime(cut * 0.7, t + 0.09, 0.4);
      const g = shape(A, t, [[0, 0], [0.025, 0.15 * v], [Math.max(0.05, d), 0.11 * v]]);
      g.gain.setTargetAtTime(0, t + d, 0.09);
      const vib = osc(A, 'sine', 5.3, t, end);
      const depth = shape(A, t, [[0, 0], [0.28, 0], [0.7, 13]]);
      vib.connect(depth);
      for (const [type, c, a] of [['sawtooth', -5, 0.55], ['square', 5, 0.4]]) {
        const s = tune(osc(A, type, hz(m), t, end), c);
        if (from) { s.frequency.setValueAtTime(hz(from), t); s.frequency.exponentialRampToValueAtTime(hz(m), t + 0.07); }
        depth.connect(s.detune);
        chain(s, amp(A, a), f);
      }
      chain(f, g);
      route(g, { rev: 0.3, dly: 0.35, ...o });
    },
    /** kurzer Synth-Anschlag für Arpeggien */
    blip(t, m, d, v = 0.5, { cut = 1500, ...o } = {}) {
      const end = t + d + 0.3;
      const f = filt(A, 'lowpass', cut, 3);
      f.frequency.setValueAtTime(cut * (1 + v), t);
      f.frequency.setTargetAtTime(cut * 0.35, t, 0.09);
      const g = strike(A, t, 0.12 * v, 0.16, 0.003);
      g.gain.setTargetAtTime(0, t + d, 0.04);
      chain(tune(osc(A, 'sawtooth', hz(m), t, end), -4), f);
      chain(tune(osc(A, 'square', hz(m), t, end), 5), amp(A, 0.5), f);
      chain(f, g);
      route(g, { rev: 0.18, dly: 0.35, ...o });
    },
    /** Klarinette: hohl, mit etwas Atem */
    clar(t, m, d, v = 0.6, o = {}) {
      const f = hz(m);
      const end = t + d + 0.25;
      const g = shape(A, t, [[0, 0], [0.03, 0.21 * v], [Math.max(0.05, d * 0.7), 0.17 * v], [Math.max(0.06, d), 0.12 * v]]);
      g.gain.setTargetAtTime(0, t + d, 0.035);
      const lp = filt(A, 'lowpass', 900 + 1700 * v, 0.8);
      const depth = shape(A, t, [[0, 0], [0.25, 0], [0.55, 9]]);
      osc(A, 'sine', 5, t, end).connect(depth);
      [[1, 1], [3, 0.42], [5, 0.2], [7, 0.08], [2, 0.05]].forEach(([k, a]) => {
        const s = tune(osc(A, 'sine', f * k, t, end));
        depth.connect(s.detune);
        chain(s, amp(A, a), lp);
      });
      chain(noise(A, t, d + 0.1, { offset: r() }), filt(A, 'bandpass', Math.min(6000, f * 4), 1), amp(A, 0.035), lp);
      chain(lp, g);
      route(g, { rev: 0.28, ...o });
    },
    /** Flöte */
    flute(t, m, d, v = 0.6, o = {}) {
      const f = hz(m);
      const end = t + d + 0.3;
      const g = shape(A, t, [[0, 0], [0.05, 0.19 * v], [Math.max(0.07, d), 0.15 * v]]);
      g.gain.setTargetAtTime(0, t + d, 0.06);
      const depth = shape(A, t, [[0, 2], [0.2, 3], [0.6, 14]]);
      osc(A, 'sine', 4.9, t, end).connect(depth);
      [[1, 1], [2, 0.22], [3, 0.07]].forEach(([k, a]) => { const s = tune(osc(A, 'sine', f * k, t, end)); depth.connect(s.detune); chain(s, amp(A, a), g); });
      const air = noise(A, t, d + 0.12, { offset: r() });
      chain(air, filt(A, 'bandpass', Math.min(9000, f * 2), 2), shape(A, t, [[0, 0], [0.02, 0.16], [0.12, 0.05], [d + 0.1, 0.03]]), g);
      route(g, { rev: 0.4, ...o });
    },
    /** Glockenspiel */
    bell(t, m, d, v = 0.5, o = {}) {
      const f = hz(m);
      const g = amp(A, 1);
      [[1, 1, 0.5], [2.7, 0.35, 0.22], [5.1, 0.12, 0.08]].forEach(([k, a, tau]) => { if (f * k < 15000) chain(osc(A, 'sine', f * k, t, t + tau * 6), strike(A, t, 0.12 * v * a, tau), g); });
      route(g, { rev: 0.35, ...o });
    },
    /** gestimmtes «Miau»: Säge durch zwei wandernde Formanten */
    mew(t, m, d, v = 0.6, o = {}) {
      const f = hz(m);
      const end = t + d + 0.15;
      const s = osc(A, 'sawtooth', f * 0.86, t, end);
      s.frequency.linearRampToValueAtTime(f * 1.03, t + d * 0.3);
      s.frequency.linearRampToValueAtTime(f, t + d * 0.6);
      s.frequency.linearRampToValueAtTime(f * 0.88, t + d);
      const g = shape(A, t, [[0, 0], [d * 0.18, 0.3 * v], [d * 0.6, 0.24 * v], [d, 0]]);
      const sum = amp(A, 1);
      [[420, 950, 620, 4, 1], [2100, 1750, 1000, 5, 0.6]].forEach(([a, b, c, q, k]) => {
        const p = filt(A, 'bandpass', a, q);
        p.frequency.setValueAtTime(a, t);
        p.frequency.linearRampToValueAtTime(b, t + d * 0.4);
        p.frequency.linearRampToValueAtTime(c, t + d);
        chain(s, p, amp(A, k), sum);
      });
      chain(sum, filt(A, 'lowpass', 3400), g);
      route(g, { rev: 0.3, ...o });
    },

    // ---------- Schlagzeug ----------
    kick(t, v = 0.9, { deep = 47, tau = 0.13, ...o } = {}) {
      const s = osc(A, 'sine', deep * 3.4, t, t + tau * 6);
      s.frequency.setTargetAtTime(deep, t, 0.022);
      chain(s, strike(A, t, 0.62 * v, tau, 0.002)).connect(mix);
      const n = noise(A, t, 0.03, { tint: 0.5, offset: r() });
      const c = strike(A, t, 0.09 * v, 0.006, 0.001);
      chain(n, c);
      route(c, { rev: 0, ...o });
    },
    snare(t, v = 0.7, { tone = 182, bright = 2600, tau = 0.075, ...o } = {}) {
      const g = amp(A, 1);
      const s = osc(A, 'triangle', tone * 1.5, t, t + 0.3);
      s.frequency.setTargetAtTime(tone, t, 0.012);
      chain(s, strike(A, t, 0.24 * v, 0.05, 0.001), g);
      chain(noise(A, t, tau * 7, { offset: r() }), filt(A, 'bandpass', bright, 0.5), strike(A, t, 0.34 * v, tau, 0.001), g);
      route(g, { rev: 0.18, ...o });
    },
    /** Schlag auf den Rand */
    rim(t, v = 0.6, o = {}) {
      const g = amp(A, 1);
      chain(osc(A, 'triangle', 1720, t, t + 0.1), strike(A, t, 0.16 * v, 0.011, 0.001), g);
      chain(osc(A, 'sine', 520, t, t + 0.12), strike(A, t, 0.2 * v, 0.018, 0.001), g);
      route(g, { rev: 0.3, pan: -0.2, ...o });
    },
    hat(t, v = 0.5, { tau = 0.022, cut = 7600, ...o } = {}) {
      const g = strike(A, t, 0.13 * v, tau, 0.001);
      chain(noise(A, t, tau * 8, { offset: r() }), filt(A, 'highpass', cut, 0.6), filt(A, 'lowpass', 13500), g);
      route(g, { rev: 0.04, pan: 0.22, ...o });
    },
    /** Ride-Becken: Schlag, Schimmer, Glocke */
    ride(t, v = 0.5, o = {}) {
      const g = amp(A, 1);
      chain(noise(A, t, 1.1, { offset: r() }), filt(A, 'bandpass', 8200, 0.7), strike(A, t, 0.055 * v, 0.2, 0.001), g);
      for (const f of [3140, 4270, 5630]) chain(osc(A, 'sine', f, t, t + 0.8), strike(A, t, 0.012 * v, 0.14, 0.001), g);
      route(g, { rev: 0.2, pan: 0.3, ...o });
    },
    /** Besen auf dem Fell: ein Wischer von d Sekunden */
    brush(t, d, v = 0.5, o = {}) {
      const g = shape(A, t, [[0, 0], [d * 0.35, 0.085 * v], [d * 0.55, 0.06 * v], [d, 0]]);
      const f = filt(A, 'bandpass', 2600, 0.7);
      f.frequency.setValueAtTime(2100, t);
      f.frequency.linearRampToValueAtTime(4300, t + d * 0.5);
      chain(noise(A, t, d + 0.02, { offset: r() }), f, g);
      route(g, { rev: 0.2, pan: -0.15, ...o });
    },
    shaker(t, v = 0.5, o = {}) {
      const g = shape(A, t, [[0, 0], [0.022, 0.06 * v], [0.075, 0]]);
      chain(noise(A, t, 0.09, { offset: r() }), filt(A, 'bandpass', 6900, 0.9), g);
      route(g, { rev: 0.1, pan: -0.35, ...o });
    },
    snap(t, v = 0.6, o = {}) {
      const g = amp(A, 1);
      for (const [dt, a] of [[0, 0.5], [0.011, 1]]) chain(noise(A, t + dt, 0.12, { offset: r() }), filt(A, 'bandpass', 2150, 2.4), strike(A, t + dt, 0.5 * v * a, 0.014, 0.001), g);
      route(g, { rev: 0.45, pan: 0.15, ...o });
    },
    /** Windstoss hinter dem Fenster */
    gust(t, d, v = 0.5, o = {}) {
      const f = filt(A, 'bandpass', 420, 2.2);
      f.frequency.setValueAtTime(320, t);
      f.frequency.linearRampToValueAtTime(760, t + d * 0.5);
      f.frequency.linearRampToValueAtTime(380, t + d);
      const g = shape(A, t, [[0, 0], [d * 0.5, 0.05 * v], [d, 0]]);
      chain(noise(A, t, d + 0.05, { tint: 0.6, offset: r() }), f, g);
      route(g, { rev: 0.5, ...o });
    },
  };
  return {
    play: (inst, t, args) => I[inst](t, ...args),
    has: (inst) => inst in I,
    human: () => r() - 0.5,
    /** Band abbauen (nach dem Ausblenden) */
    stop() { for (const o of lfos) { try { o.stop(); } catch { /* schon gestoppt */ } } mix.disconnect(); },
  };
}
