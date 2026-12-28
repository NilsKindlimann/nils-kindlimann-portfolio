// Die Platten in der Jukebox. Eigene kleine Stücke, Note für Note hier aufgeschrieben und live gespielt (band.js).
// Titel sind frei erfunden. trim = Lautstärke, damit alle Platten gleich laut sind (mit OfflineAudioContext gemessen).
// Noten prüfen: test/music.test.js

const each = (list, fn) => list.forEach((x, i) => fn(x, i));

// ---------- 1: Lo-Fi, Dorisch bis F-Dur, 74 bpm ----------
const lofi = {
  id: 'nacht',
  title: 'Halb zwei',
  mood: 'Lo-Fi, spät nachts',
  label: '#d9772f',
  bpm: 74, swing: 0.58, unit: 0.25, trim: 0.92,
  band: { seed: 21, room: 1.5, dark: 0.7, wet: 0.45, echo: 0.608, echoBack: 0.3, wow: 7 },
  vinyl: 1,
  write(s) {
    const A = ['Bb3 D4 F4 A4', 'Bb3 D4 E4 A4', 'A3 C4 E4 G4', 'F3 A3 C4 E4'];
    const Ab = ['G2', 'C2', 'F2', 'D2'];
    const B = [['A3 C4 D4 F4', 0], ['G3 B3 C4 E4', 0], ['F3 A3 Bb3 D4', 0], ['Bb3 D4 F4 A4', 0]];
    const comp = [[0, 1.7, 0.62], [2.5, 1.1, 0.46]];
    const comp2 = [[0, 1.2, 0.58], [1.75, 0.6, 0.38], [2.5, 1.2, 0.5]];
    const drums = (b, fill) => {
      s.beat('kick', b, fill ? 'x......- ..x..x..' : 'x......- ..x.....', 0.25, 0.85);
      s.beat('snare', b, fill ? '....x... ....x.-o' : '....x..- ....x...', 0.25, 0.6, { tone: 170, bright: 2100 });
      s.beat('hat', b, 'x.o.x.o- x.o.x.oo', 0.25, 0.42, { cut: 6200 });
    };
    const bass = (b, root, next, busy) => {
      s.note('sub', b, root, 1.55, 0.8, { cut: 300 });
      s.note('sub', b + 1.75, root, 0.5, 0.55, { cut: 300 });
      s.line('sub', b + 2.5, busy ? `${up5(root)}/.75 ${root}/.25 ${next}/.5` : `${up5(root)}/1.25`, 0.62, { cut: 300 });
    };
    const melody = [
      '-/.5 D5/.5 F5/.5 A5/.75! G5/.25 F5/.5 D5/1',
      '-/.5 E5/.5 D5/.5 C5/.5 A4/1.5 -/.5',
      '-/.5 C5/.5 E5/.5 G5/1! E5/.5 C5/1',
      'D5/2 -/2',
      '-/.5 D5/.5 F5/.5 A5/.75! G5/.25 F5/.5 D5/1',
      'E5/.5 D5/.5 E5/.5 G5/.5 A5/1.5! -/.5',
      'G5/.5 E5/.5 C5/1 A4/.5 C5/.5 E5/1',
      'D5/1.5 C5/.5 A4/1 -/1',
    ];
    const bridge = ['D5/1.5 F5/.5 A5/2!', 'G5/1 E5/1 Eb5/1 C5/1', 'D5/1.5 Bb4/.5 A4/2', 'F5/1 D5/1 Db5/1 C5/1'];
    const verse = (b, { solo = true, answer = false, band = true, inst = 'guitar' } = {}) => {
      for (let k = 0; k < 8; k++) {
        const at = b + k * 4;
        const c = k % 4;
        if (c === 3) { s.chord('ep', at, A[3], [[0, 1.8, 0.56]]); s.chord('ep', at, 'F#3 C4 F4 A4', [[2, 1.6, 0.52]]); } else s.chord('ep', at, A[c], k % 2 ? comp2 : comp);
        if (band) { drums(at, k === 7); bass(at, Ab[c], Ab[(c + 1) % 4], k % 2 === 1); }
        if (solo) s.line(inst, at, melody[k], 0.62, inst === 'guitar' ? { dly: 0.22, rev: 0.3 } : { rev: 0.5 });
        if (answer && c === 3) s.line('vibes', at + 2, 'A5/.5 F5/.5 D5/1', 0.36, { pan: 0.35 });
        if (answer && c === 1) s.line('vibes', at + 2.5, 'E5/.5 G5/1', 0.32, { pan: 0.35 });
      }
      return b + 32;
    };
    // Vorspiel: E-Piano allein, der Beat kommt erst nach vier Takten
    each(A, (c, k) => s.chord('ep', k * 4, c, [[0, 3.4, 0.5]], { roll: 0.05 }));
    s.line('guitar', 12, '-/2 A4/.5 C5/.5 D5/1', 0.5, { dly: 0.3 });
    let b = verse(16);
    b = verse(b, { answer: true });
    for (let r = 0; r < 2; r++) each(B, ([c], k) => {
      const at = b + (r * 4 + k) * 4;
      if (k === 1) { s.chord('ep', at, c, [[0, 1.8, 0.56]]); s.chord('ep', at, 'F#3 C4 Eb4 A4', [[2, 1.7, 0.52]]); }
      else if (k === 3) { s.chord('ep', at, c, [[0, 1.8, 0.54]]); s.chord('ep', at, 'Bb3 Db4 E4 G4', [[2, 1.7, 0.52]]); }
      else s.chord('ep', at, c, comp);
      drums(at, k === 3);
      if (k === 1) s.line('sub', at, 'A1/1.5 E2/.5 D2/1.5 F#2/.5', 0.75, { cut: 300 });
      else if (k === 3) s.line('sub', at, 'C2/1.5 G2/.5 C2/1.5 E2/.5', 0.75, { cut: 300 });
      else bass(at, ['Bb1', '', 'G2'][k], ['A2', '', 'C2'][k], true);
      s.line(r ? 'guitar' : 'vibes', at, bridge[k], r ? 0.6 : 0.5, { rev: 0.45, dly: 0.15 });
      const two = { 1: 'F#3 C4 Eb4 A4', 3: 'Bb3 Db4 E4 G4' }[k]; // zweite Takthälfte wechselt den Akkord
      s.chord('pad', at, c, [[0, two ? 1.9 : 4, 0.42]], { cut: 700, rel: 0.4 });
      if (two) s.chord('pad', at, two, [[2, 2, 0.42]], { cut: 700, att: 0.4, rel: 0.4 });
    });
    b += 32;
    // Atempause ohne Schlagzeug
    each(A, (c, k) => { s.chord('ep', b + k * 4, c, [[0, 3.4, 0.5]], { roll: 0.06 }); s.line('vibes', b + k * 4, melody[k], 0.42, { rev: 0.6 }); });
    b = verse(b + 16, { answer: true });
    each(A, (c, k) => { s.chord('ep', b + k * 4, c, [[0, 3.6, 0.5 - k * 0.05]], { roll: 0.06 }); if (k < 3) drums(b + k * 4); });
    s.note('sub', b + 12, 'D2', 3, 0.6, { cut: 300 });
    return b + 18;
  },
};
const up5 = (n) => ({ G2: 'D2', C2: 'G2', F2: 'C2', D2: 'A2', Bb1: 'F2' })[n];

// ---------- 2: Jazzballade in B-Dur, 84 bpm ----------
const jazz = {
  id: 'bar',
  title: 'Letzte Runde',
  mood: 'Jazz, langsam',
  label: '#7a2f3a',
  bpm: 84, swing: 0.64, unit: 0.5, trim: 1.04,
  band: { seed: 34, room: 2.1, dark: 0.55, wet: 0.55, wow: 4 },
  vinyl: 0.8,
  write(s) {
    const A = [
      ['Eb3 G3 Bb3 D4', 'C2 Eb2 G2 E2'], ['Eb3 G3 A3 D4', 'F2 A2 C3 C#3'], ['F3 A3 C4 E4', 'D3 A2 F2 F#2'], ['F3 Ab3 B3 E4', 'G2 B2 D3 Db3'],
      ['Eb3 G3 Bb3 D4', 'C3 Bb2 G2 F#2'], ['Eb3 A3 Db4 F#4', 'F2 Eb2 C2 A1'], ['D3 G3 C4 F4', 'Bb1 D2 F2 Ab2'], ['F3 B3 Eb4 G4', 'G2 F2 D2 B1'],
    ];
    const B = [
      ['G3 Bb3 D4 F4', 'Eb2 G2 Bb2 A2'], ['F#3 Bb3 C4 F4', 'Ab2 C3 Eb3 E3'], ['F3 A3 C4 E4', 'D3 C3 A2 Ab2'], ['F3 Ab3 B3 E4', 'G2 D3 B2 Db3'],
      ['Eb3 G3 Bb3 D4', 'C3 G2 Eb2 Db2'], ['E3 Bb3 D4 G4', 'C2 E2 G2 F#2'], ['Eb3 G3 Bb3 D4', 'F2 G2 A2 Bb2'], ['Eb3 F#3 A3 C4', 'F2 Eb2 C2 B1'],
    ];
    const mA = [
      '-/1 G4/.5 Bb4/.5 D5/1! Eb5/.5 D5/.5', 'C5/1.5 A4/.5 D5/2', '-/.5 F5/.5 E5/.5 C5/.5 A4/1 C5/1', 'B4/1.5 Ab4/.5 F4/1 -/1',
      '-/1 Eb5/.5 D5/.5 Bb4/.5 G4/.5 Bb4/1', 'A4/1 Db5/.5 C5/.5 F#4/1 A4/1', 'Bb4/.5 C5/.5 D5/2 -/1', '-/2 B4/.5 D5/.5 F5/.5 Ab5/.5',
    ];
    const mA2 = [
      'G5/1.5! Eb5/.5 D5/1 Bb4/1', '-/.5 A4/.5 C5/.5 D5/.5 A5/1! G5/1', 'E5/1 D5/.5 C5/.5 A4/2', '-/1 Ab4/.5 B4/.5 D5/.5 F5/.5 E5/1',
      'G5/1 Eb5/.5 C5/.5 D5/1! C5/.5 D5/.5', 'Db5/1 A4/.5 C5/.5 Eb5/1 C5/1', 'D5/2 Bb4/1 -/1', '-/4',
    ];
    const mB = [
      'G5/2 F5/1 D5/1', 'F5/1.5 Eb5/.5 C5/2', '-/.5 D5/.5 F5/.5 A5/.5 C6/1! A5/1', 'Ab5/1 F5/.5 D5/.5 B4/2',
      'D5/1.5 C5/.5 G5/2', 'E5/1.5 D5/.5 Bb4/1 G4/1', 'Bb4/1 C5/1 D5/1 Eb5/1', 'C5/1.5 A4/.5 F#4/1 -/1',
    ];
    const drums = (b, k, soft) => {
      for (const [at, v] of [[0, 0.7], [1, 0.9], [1.5, 0.5], [2, 0.7], [3, 0.9], [3.5, 0.5]]) s.ev.push({ b: b + at, i: 'ride', v: v * (soft ? 0.55 : 0.85) });
      s.sweep('brush', b, 0.95, 0.55); s.sweep('brush', b + 1, 0.8, 0.95); s.sweep('brush', b + 2, 0.95, 0.55); s.sweep('brush', b + 3, 0.8, 0.95);
      s.beat('hat', b, '.x.x', 1, 0.45, { tau: 0.016, cut: 5200 });
      s.beat('kick', b, k % 2 ? 'o..-' : 'o.-.', 1, 0.4, { tau: 0.09 });
      if (k === 7) s.beat('snare', b + 3, '-o', 0.5, 0.4, { tone: 200, bright: 1900 });
    };
    // Begleitung wechselt den Rhythmus, damit sie atmet
    const HITS = [[[0, 1.4, 0.44], [2.5, 1.2, 0.36]], [[0.5, 1.2, 0.4], [3, 0.8, 0.34]], [[0, 2.6, 0.42]], [[1.5, 0.4, 0.36], [2.5, 1.3, 0.42]]];
    const chorus = (b, form, mel, { inst = 'vibes', v = 0.6, soft = false, drum = true, o } = {}) => {
      each(form, ([c, bass], k) => {
        const at = b + k * 4;
        s.chord('ep', at, c, HITS[(k * 3 + (soft ? 2 : 0)) % 4], { trem: 0.12 });
        bass.split(' ').forEach((n, q) => s.note('upright', at + q, n, 0.9, q % 2 ? 0.66 : 0.8));
        if (drum) drums(at, k, soft);
        if (mel) s.line(inst, at, mel[k], v, o);
      });
      return b + form.length * 4;
    };
    chorus(0, A.slice(4), null, { soft: true, drum: false });
    let b = chorus(16, A, mA);
    b = chorus(b, A, mA2, { inst: 'clar', v: 0.5, soft: true, o: { rev: 0.4, pan: -0.12 } });
    b = chorus(b, B, mB);
    b = chorus(b, A, mA, { v: 0.55 });
    s.chord('ep', b, 'D3 A3 C4 F4', [[0, 3.6, 0.46]], { roll: 0.07, trem: 0.12 });
    s.note('upright', b, 'Bb1', 3.4, 0.75);
    s.line('vibes', b, '-/1 D5/.33 F5/.33 A5/.34 D6/2', 0.4);
    s.beat('ride', b, 'x', 1, 0.5);
    return b + 6;
  },
};

// ---------- 3: Ambient, D-Dur, 60 bpm ----------
const snow = {
  id: 'schnee',
  title: 'Erster Schnee',
  mood: 'Ruhig, weit',
  label: '#8fb0c4',
  bpm: 60, trim: 0.9,
  band: { seed: 55, room: 3.4, dark: 0.45, wet: 0.8, echo: 0.75, echoBack: 0.42, wow: 5 },
  vinyl: 0.45,
  write(s) {
    // je 8 Schläge: Fläche, Grundton, Vorrat für die Eiskristalle
    const H = [
      ['D3 A3 C#4 E4 F#4', 'D2', 'F#5 A5 C#6 E6'], ['B2 F#3 A3 D4 E4', 'B1', 'E5 F#5 A5 D6'], ['G2 D3 B3 F#4 A4', 'G1', 'B5 D6 F#6 A5'], ['A2 E3 B3 D4 E4', 'A1', 'E5 A5 B5 D6'],
      ['E3 B3 D4 F#4 G4', 'E2', 'G5 B5 D6 F#6'], ['F#3 A3 C#4 E4 A4', 'F#2', 'A5 C#6 E6 F#5'], ['G2 D3 B3 D4 F#4', 'G1', 'F#5 B5 D6 A5'], ['A2 E3 A3 C#4 E4', 'A1', 'C#6 E6 A5 E5'],
    ];
    const M = [
      'F#5/2 E5/1 C#5/1 A4/3 -/1', '-/1 D5/1 E5/1 F#5/1 E5/1.5 D5/.5 B4/2', 'D5/2 F#5/1 A5/1 B5/1 F#5/1 D5/2', 'E5/3 -/1 B4/1 D5/1 E5/2',
      'B5/2 F#5/1 E5/1 B4/3 -/1', '-/1 A4/1 C#5/1 E5/1 A5/2 F#5/2', 'F#5/1.5 E5/.5 D5/2 B4/2 A4/2', 'E5/4 C#5/2 -/2',
    ];
    const M2 = [
      '-/2 A5/1 F#5/1 E5/2 C#5/2', 'D5/1 E5/1 F#5/2 A5/2 F#5/2', 'B5/2 A5/1 F#5/1 D5/3 -/1', 'E5/1 D5/1 B4/2 -/4',
      '-/1 B4/1 E5/1 B5/1 F#5/2 E5/2', 'C#5/3 E5/1 F#5/4', 'D5/1 F#5/1 A5/2 B5/1 A5/1 F#5/2', 'E5/6 -/2',
    ];
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const pass = (b, mel, { ice = 5, inst = 'felt', v = 0.55, only = 8 } = {}) => {
      for (let k = 0; k < only; k++) {
        const [pad, root, pool] = H[k];
        const at = b + k * 8;
        s.chord('pad', at, pad, [[0, 7.6, 0.62]], { cut: 760, att: 2.6, rel: 1.1, roll: 0.03 });
        s.note('sub', at, root, 6.5, 0.42, { cut: 170 });
        s.note('sub', at + 4, root, 3, 0.2, { cut: 170 });
        const P = pool.split(' ');
        for (let i = 0; i < ice; i++) s.note('glass', at + 0.5 * Math.floor(rnd() * 15) + 0.5, P[Math.floor(rnd() * P.length)], 1, 0.22 + rnd() * 0.3, { dly: 0.35 });
        if (mel) s.line(inst, at, mel[k], v, { dly: 0.18, rev: 0.7 });
        if (k % 2 === 0) s.sweep('gust', at + 1, 6, 0.5);
      }
      return b + only * 8;
    };
    let b = pass(0, null, { ice: 4, only: 2 });
    b = pass(b, M);
    b = pass(b, M2, { ice: 7, v: 0.6 });
    s.chord('pad', b, 'D3 A3 C#4 E4 F#4', [[0, 7, 0.55]], { cut: 700, att: 2, rel: 1.4 });
    s.line('felt', b, 'F#5/1 A4/1 F#4/5', 0.45, { rev: 0.8 });
    s.note('sub', b, 'D2', 6, 0.4, { cut: 170 });
    return b + 11;
  },
};

// ---------- 4: Synthesizer, a-Moll, 98 bpm ----------
const synth = {
  id: 'neon',
  title: 'Warmes Neon',
  mood: 'Synth, unterwegs',
  label: '#c9417a',
  bpm: 98, trim: 1.0,
  band: { seed: 89, room: 2.2, dark: 0.5, wet: 0.55, echo: 0.459, echoBack: 0.36, wow: 0 },
  vinyl: 0.3,
  write(s) {
    const A = [['A3 C4 E4 A4', 'A1', 'A3 E4 A4 C5'], ['A3 C4 F4 G4', 'F1', 'F3 C4 A4 C5'], ['G3 C4 E4 G4', 'C2', 'G3 E4 G4 C5'], ['G3 B3 D4 G4', 'G1', 'G3 D4 G4 B4']];
    const B = [['F3 A3 C4 D4', 'D2', 'F3 C4 F4 A4'], ['G3 B3 D4 E4', 'E2', 'G3 D4 G4 B4'], ['A3 C4 E4 G4', 'F1', 'A3 E4 G4 C5'], ['G3 C4 D4 F4', 'G1', 'G3 D4 F4 C5']];
    const mA = ['E5/1.5! D5/.5 C5/1 B4/1', 'A4/1 C5/1 F5/1.5 E5/.5', 'G5/2! E5/1 C5/1', 'D5/3 -/1', 'E5/1.5! D5/.5 C5/1 E5/1', 'A5/2! G5/.5 F5/.5 E5/1', 'G5/1 E5/1 D5/.5 C5/.5 D5/1', 'B4/3 -/1'];
    const mB = ['F5/1.5 E5/.5 D5/1 A4/1', 'B4/1 D5/1 G5/2!', 'A5/1.5! G5/.5 E5/1 C5/1', 'D5/1 F5/1 D5/1 G4/1', 'F5/1.5 E5/.5 F5/1 A5/1', 'G5/2! E5/1 D5/1', 'C5/1 E5/1 A5/1 C6/1', 'B5/2! G5/1 D5/1'];
    const drums = (b, k, half) => {
      s.beat('kick', b, half ? 'x...' : 'x.x.', 1, 0.85, { deep: 50 });
      if (!half) s.beat('kick', b + 1.5, '-', 1, 0.8);
      s.beat('snare', b, '.x.x', 1, 0.62, { rev: 0.55, tone: 190, bright: 1900, tau: 0.09 });
      s.beat('hat', b, 'x-o- x-o- x-o- x-o-', 0.25, 0.4);
      if (k % 8 === 7) s.beat('snare', b + 3, 'oxox', 0.25, 0.4, { rev: 0.4, tone: 165 });
    };
    const part = (b, form, mel, { drum = true, bass = true, arp = true, half = false, v = 0.85, cut = 1500 } = {}) => {
      for (let k = 0; k < 8; k++) {
        const at = b + k * 4;
        const [pad, root, ar] = form[k % 4];
        s.chord('pad', at, pad, [[0, 3.9, 0.55]], { cut: 950, att: 0.25, rel: 0.35 });
        if (bass) for (let i = 0; i < 8; i++) s.note('sub', at + i * 0.5, root, 0.4, i % 4 === 0 ? 0.78 : i % 2 ? 0.6 : 0.5, { cut: 340 + 40 * (k % 4) });
        if (arp) { const n = ar.split(' '); [0, 1, 2, 3, 2, 1, 2, 3, 0, 2, 3, 1, 2, 3, 2, 1].forEach((q, i) => s.note('blip', at + i * 0.25, n[q], 0.2, (i % 4 === 0 ? 0.62 : 0.42), { cut: cut + 90 * k, pan: i % 2 ? 0.3 : -0.3 })); }
        if (drum) drums(at, k, half);
        if (mel) s.line('lead', at, mel[k], v);
      }
      return b + 32;
    };
    each([...A, ...A], ([pad, root, ar], k) => { // Aufbau
      const at = k * 4;
      s.chord('pad', at, pad, [[0, 3.9, 0.6]], { cut: 500 + k * 80, att: 0.6, rel: 0.4 });
      if (k >= 2) { const n = ar.split(' '); [0, 1, 2, 3, 2, 1, 2, 3].forEach((q, i) => s.note('blip', at + i * 0.5, n[q], 0.3, 0.42, { cut: 700 + k * 110, pan: i % 2 ? 0.3 : -0.3 })); }
      if (k >= 4) s.beat('kick', at, 'x.x.', 1, 0.65, { deep: 50 });
      if (k >= 4) s.note('sub', at, root, 3.6, 0.6, { cut: 260 });
      if (k === 7) s.beat('snare', at + 2, '-o-ooxxx', 0.25, 0.4, { rev: 0.4 });
    });
    let b = part(32, A, mA);
    b = part(b, B, mB);
    b = part(b, A, null, { half: true, cut: 1000 });
    b = part(b, B, mB, { v: 0.9 });
    b = part(b, A, mA, { v: 0.9 });
    each(A, ([pad, root], k) => { s.chord('pad', b + k * 4, pad, [[0, 3.9, 0.6 - k * 0.08]], { cut: 900 - k * 130, att: 0.3, rel: 0.6 }); s.note('sub', b + k * 4, root, 3.6, 0.55 - k * 0.06, { cut: 260 }); });
    s.chord('pad', b + 16, 'A3 C4 E4 B4', [[0, 4, 0.5]], { cut: 520, att: 0.4, rel: 1 });
    s.note('sub', b + 16, 'A1', 3.8, 0.5, { cut: 220 });
    return b + 22;
  },
};

// ---------- 5: Katzenstück, d-Moll, 112 bpm ----------
const cat = {
  id: 'katze',
  title: 'Auf leisen Pfoten',
  mood: 'Verspielt, mit Katze',
  label: '#e0b04a',
  bpm: 112, swing: 0.62, unit: 0.5, trim: 1.13,
  band: { seed: 144, room: 1.2, dark: 0.55, wet: 0.45, wow: 3 },
  vinyl: 0.7,
  write(s) {
    const A = [['F4 A4 D5', 'D2', 'A2'], ['F4 A4 D5', 'D2', 'A2'], ['G4 Bb4 D5', 'G2', 'D2'], ['G4 A4 C#5', 'A2', 'E2'], ['F4 A4 D5', 'D2', 'A2'], ['F4 Ab4 D5', 'Bb1', 'F2'], ['G4 Bb4 C#5', 'E2', 'A1'], ['F4 A4 D5', 'D2', 'A1']];
    const B = [['F4 A4 C5', 'F2', 'C2'], ['F4 Bb4 D5', 'Bb1', 'F2'], ['E4 Bb4 C5', 'C2', 'G2'], ['F4 A4 C5', 'F2', 'C2'], ['F4 A4 D5', 'D2', 'A2'], ['F4 B4 D5', 'G2', 'D2'], ['E4 Bb4 C5', 'C2', 'G2'], ['G4 A4 C#5', 'A2', 'E2']];
    const mA = [
      'D4/.5 F4/.5 A4/.5 G#4/.5 A4/.5 -/1.5', '-/1 A4/.5 C5/.5 A4/.5 G4/.5 F4/.5 -/.5', 'G4/.5 Bb4/.5 D5/.5 C#5/.5 D5/.5 -/1.5', '-/1 C#5/.5 Bb4/.5 G4/.5 E4/.5 C#4/.5 -/.5',
      'D4/.5 F4/.5 A4/.5 G#4/.5 A4/.5 C5/.5 D5/1!', 'D5/.5 Ab4/.5 F4/.5 Ab4/.5 Bb4/1 -/1', 'Bb4/.5 A4/.5 G4/.5 E4/.5 C#4/.5 E4/.5 G4/.5 E4/.5', 'D4/1 -/3',
    ];
    const mB = [
      'C6/.5 A5/.5 F5/.5 A5/.5 C6/1! -/1', 'D6/.5 Bb5/.5 F5/1 -/2', 'Bb5/.5 G5/.5 E5/.5 G5/.5 C6/1! -/1', 'A5/.5 C6/.5 F5/1 -/2',
      'D6/.5 A5/.5 F5/.5 A5/.5 D6/1! -/1', 'B5/.5 D6/.5 G5/1 -/2', 'Bb5/.5 G5/.5 E5/.5 C5/.5 D5/.5 E5/.5 G5/.5 Bb5/.5', 'A5/1 -/1 C#5/.5 E5/.5 G5/.5 -/.5',
    ];
    const groove = (b, [c, lo, hi], k, { snap = true, hat = true } = {}) => {
      s.note('upright', b, lo, 0.7, 0.85);
      s.note('upright', b + 2, hi, 0.7, 0.75);
      if (k % 4 === 3) s.note('upright', b + 3.5, hi, 0.4, 0.55);
      s.chord('pizz', b, c, [[1, 0.3, 0.44], [3, 0.3, 0.46]], { roll: 0.003 });
      if (snap) s.beat('snap', b, '.x.x', 1, 0.5);
      if (hat) { s.beat('hat', b, 'o.-.o.--', 0.5, 0.32, { tau: 0.014 }); s.beat('shaker', b, 'x-x-x-x-', 0.5, 0.45); }
    };
    // Vorspiel: nur Schritte
    for (let k = 0; k < 4; k++) groove(k * 4, A[k % 2 ? 7 : 0], k, { hat: k > 1 });
    s.note('mew', 14, 'A4', 0.9, 0.5, { pan: 0.4 });
    let b = 16;
    const theme = (inst, v, mews, o) => {
      each(A, (c, k) => { groove(b + k * 4, c, k); s.line(inst, b + k * 4, mA[k], v, o); });
      for (const [k, at, n, d] of mews) s.note('mew', b + k * 4 + at, n, d, 0.52, { pan: 0.35 });
      s.beat('rim', b + 28, '..x.', 1, 0.6);
      b += 32;
    };
    theme('clar', 0.62, [[0, 2.5, 'D5', 0.8], [2, 2.5, 'G5', 0.8], [7, 1.5, 'D5', 1.1]]);
    each(B, (c, k) => { groove(b + k * 4, c, k); s.line('bell', b + k * 4, mB[k], 0.62); });
    b += 32;
    theme('clar', 0.62, [[2, 2.5, 'Bb5', 0.7], [5, 3, 'F5', 0.8], [7, 1.5, 'A4', 1.2]]);
    // Zwischenspiel: Kontrabass schleicht allein, die Katze antwortet
    for (let k = 0; k < 4; k++) {
      s.line('upright', b + k * 4, ['D2/.5 F2/.5 A2/.5 G#2/.5 A2/1 -/1', 'D3/.5 C3/.5 A2/.5 F2/.5 D2/1 -/1', 'G2/.5 Bb2/.5 D3/.5 C#3/.5 D3/1 -/1', 'A2/.5 G2/.5 E2/.5 C#2/.5 A1/1 -/1'][k], 0.85);
      s.beat('snap', b + k * 4, '.x.x', 1, 0.42);
      s.note('mew', b + k * 4 + 3, ['A4', 'F4', 'D5', 'E5'][k], 0.8, 0.5, { pan: k % 2 ? -0.35 : 0.35 });
    }
    b += 16;
    each(B, (c, k) => { groove(b + k * 4, c, k); s.line('bell', b + k * 4, mB[k], 0.6); });
    b += 32;
    theme('pizz', 0.95, [[0, 2.5, 'A4', 0.8], [2, 2.5, 'D5', 0.8]], { tone: 3200 });
    s.line('clar', b, 'A4/.5 G4/.5 F4/.5 E4/.5 D4/1 -/1', 0.6);
    s.chord('pizz', b, 'D4 F4 A4 D5', [[4, 0.4, 0.6]]);
    s.note('upright', b + 4, 'D2', 1.6, 0.9);
    s.note('mew', b + 5.5, 'D5', 1.3, 0.55);
    return b + 10;
  },
};

// ---------- 6: Bossa Nova in G-Dur, 128 bpm ----------
const bossa = {
  id: 'fenster',
  title: 'Platz am Fenster',
  mood: 'Bossa, Sonntag',
  label: '#4f8a5b',
  bpm: 128, trim: 1.02,
  band: { seed: 233, room: 1.6, dark: 0.5, wet: 0.45, wow: 3 },
  vinyl: 0.6,
  write(s) {
    const A = [['B3 D4 F#4 A4', 'G2', 'D2'], ['B3 D4 F#4 A4', 'G2', 'D2'], ['G3 A3 C4 E4', 'A2', 'E2'], ['F#3 B3 C4 E4', 'D2', 'A2'], ['A3 B3 D4 F#4', 'B2', 'F#2'], ['G#3 B3 D4 F4', 'E2', 'B2'], ['G3 A3 C4 E4', 'A2', 'E2'], ['F#3 A3 C4 Eb4', 'D2', 'A2']];
    const B = [['E3 G3 B3 D4', 'C2', 'G2'], ['Eb3 G3 Bb3 D4', 'C2', 'G2'], ['F#3 A3 B3 D4', 'B1', 'F#2'], ['G#3 B3 D4 F4', 'E2', 'B2'], ['G3 A3 C4 E4', 'A2', 'E2'], ['G3 A3 C#4 E4', 'A2', 'E2'], ['G3 A3 C4 E4', 'D2', 'A2'], ['F#3 A3 C4 Eb4', 'D2', 'A2']];
    const mA = ['D5/1.5 B4/.5 A4/.5 B4/1.5', '-/.5 D5/.5 F#5/1 A5/1.5! F#5/.5', 'E5/1.5 C5/.5 B4/.5 C5/1.5', '-/.5 B4/.5 E5/1 D5/2', 'F#5/1.5 D5/.5 B4/.5 A4/1.5', 'G#4/.5 B4/.5 D5/1 F5/1.5 E5/.5', 'E5/1 C5/.5 E5/.5 G5/1! E5/1', 'Eb5/1.5 C5/.5 A4/2'];
    const mB = ['G5/2 E5/1 B4/1', 'G5/1.5 F5/.5 D5/1 C5/1', 'F#5/2 D5/1 A4/1', 'B4/.5 D5/.5 F5/1 G#5/2!', 'A5/1.5 G5/.5 E5/1 C5/1', 'C#5/1 E5/1 G5/1 A5/1', 'E5/1.5 D5/.5 C5/1 A4/1', 'C5/.5 Eb5/.5 F#5/1 A5/2'];
    const GTR = [[[0, 1.3, 0.6], [1.5, 0.9, 0.5], [3, 0.9, 0.55]], [[0.5, 0.9, 0.5], [2, 0.9, 0.56], [3.5, 0.5, 0.46]]];
    const comp = (b, [c, r, f], k, perc = true) => {
      s.chord('guitar', b, c, GTR[k % 2], { roll: 0.009, pan: -0.2 });
      s.note('upright', b, r, 1.4, 0.74); s.note('upright', b + 1.5, f, 0.45, 0.5);
      s.note('upright', b + 2, f, 1.4, 0.66); s.note('upright', b + 3.5, r, 0.45, 0.46);
      if (!perc) return;
      s.beat('shaker', b, 'x-o-x-o-', 0.5, 0.75);
      s.beat('rim', b, k % 2 ? '..x.x...' : 'x..x..x.', 0.5, 0.5);
      s.beat('kick', b, 'o..-o..-', 0.5, 0.42, { tau: 0.1 });
    };
    const part = (b, form, mel, inst, v, o) => { each(form, (c, k) => { comp(b + k * 4, c, k); if (mel) s.line(inst, b + k * 4, mel[k], v, o); }); return b + 32; };
    for (let k = 0; k < 4; k++) comp(k * 4, A[k], k, k > 1);
    let b = part(16, A, mA, 'flute', 0.6);
    b = part(b, A, mA, 'vibes', 0.55, { pan: 0.2 });
    b = part(b, B, mB, 'flute', 0.62);
    // Gitarrensolo
    const solo = ['D5/.5 E5/.5 F#5/.5 A5/1 F#5/.5 E5/.5 D5/.5', 'B4/.5 D5/.5 E5/.5 F#5/.5 D5/2', 'C5/.5 E5/.5 G5/.5 B5/1! G5/.5 E5/1', 'F#5/.5 E5/.5 C5/.5 B4/.5 A4/2', 'B4/.5 D5/.5 F#5/.5 A5/1 F#5/.5 D5/1', 'E5/.5 F5/.5 D5/.5 B4/.5 G#4/2', 'A4/.5 C5/.5 E5/.5 G5/.5 E5/.5 C5/.5 B4/1', 'C5/.5 A4/.5 F#4/.5 Eb5/.5 D5/2'];
    b = part(b, A, solo, 'guitar', 0.8, { pan: 0.2, tone: 4200, rev: 0.3 });
    b = part(b, B, mB, 'vibes', 0.5, { pan: 0.2 });
    b = part(b, A, mA, 'flute', 0.62);
    each([A[2], A[7]], (c, k) => comp(b + k * 4, c, k));
    s.chord('guitar', b + 8, 'G3 B3 D4 F#4 A4', [[0, 4.5, 0.62]], { roll: 0.045, pan: -0.2 });
    s.note('upright', b + 8, 'G2', 4, 0.75);
    s.line('flute', b + 8, 'D5/1 F#5/3.5', 0.45);
    return b + 14;
  },
};

export const TRACKS = [lofi, jazz, snow, synth, cat, bossa];
