// Geräusche der Quest «Wo ist Hope?», alle synthetisch (keine Audiofiles) und leise.
function play(sec, build) {
  try {
    const A = new (window.AudioContext || window.webkitAudioContext)();
    build(A, A.currentTime);
    setTimeout(() => A.close(), sec * 1000 + 200);
  } catch { /* kein Audio */ }
}
// Hüllkurve: [[Zeit, Pegel], …]
function env(A, t, pts) {
  const g = A.createGain();
  g.gain.setValueAtTime(pts[0][1], t);
  for (const [dt, v] of pts.slice(1)) g.gain.linearRampToValueAtTime(v, t + dt);
  g.connect(A.destination);
  return g;
}
function noise(A, sec) {
  const b = A.createBuffer(1, Math.ceil(A.sampleRate * sec), A.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const n = A.createBufferSource();
  n.buffer = b;
  return n;
}
const filter = (A, type, f, Q = 1) => { const x = A.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = Q; return x; };

/** Miauen: Tonhöhe hoch und wieder runter, durch einen «Mund»-Filter. soft = von weit weg */
export function meow(soft = false) {
  play(0.8, (A, t) => {
    const k = soft ? 0.35 : 1;
    const o = A.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(520, t);
    o.frequency.linearRampToValueAtTime(900, t + 0.18);
    o.frequency.linearRampToValueAtTime(640, t + 0.55);
    const f = filter(A, 'bandpass', 900, 3);
    f.frequency.linearRampToValueAtTime(1700, t + 0.2);
    f.frequency.linearRampToValueAtTime(800, t + 0.6);
    o.connect(f).connect(env(A, t, [[0, 0], [0.06, 0.32 * k], [0.4, 0.22 * k], [0.65, 0]]));
    o.start(t);
    o.stop(t + 0.7);
  });
}
/** Schnurren: tiefes Rauschen, das im Atemtakt an- und abschwillt */
export function purr(sec = 5) {
  play(sec, (A, t) => {
    const pts = [[0, 0]];
    for (let x = 0.5, hi = true; x < sec - 0.4; x += 0.75, hi = !hi) pts.push([x, hi ? 0.3 : 0.17]);
    pts.push([sec, 0]);
    const out = env(A, t, pts);
    const am = A.createGain(); // 25 Schläge pro Sekunde machen aus Rauschen ein Schnurren
    am.gain.value = 0.5;
    const lfo = A.createOscillator();
    lfo.frequency.value = 25;
    const depth = A.createGain();
    depth.gain.value = 0.5;
    lfo.connect(depth).connect(am.gain);
    const n = noise(A, sec);
    n.connect(filter(A, 'lowpass', 260)).connect(am).connect(out);
    n.start(t);
    lfo.start(t);
    lfo.stop(t + sec);
  });
}
/** Leckerli in der Blechdose */
export function rattle() {
  play(0.5, (A, t) => {
    for (let i = 0; i < 6; i++) {
      const at = t + i * 0.06 + Math.random() * 0.025;
      const n = noise(A, 0.05);
      n.connect(filter(A, 'bandpass', 2600 + Math.random() * 1800, 5)).connect(env(A, at, [[0, 0.16], [0.045, 0]]));
      n.start(at);
    }
  });
}
/** Vier Pfoten landen auf Holz */
export function thump() {
  play(0.3, (A, t) => {
    const o = A.createOscillator();
    o.frequency.setValueAtTime(130, t);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.14);
    o.connect(env(A, t, [[0, 0.3], [0.18, 0]]));
    o.start(t);
    o.stop(t + 0.2);
  });
}
/** kleiner Metallklang (Anhänger) */
export function tink() {
  play(0.9, (A, t) => {
    [2350, 3720, 5480].forEach((f, i) => {
      const o = A.createOscillator();
      o.frequency.value = f;
      o.connect(env(A, t, [[0, 0], [0.004, 0.05 / (i + 1)], [0.7 - i * 0.18, 0]]));
      o.start(t);
      o.stop(t + 0.8);
    });
  });
}
