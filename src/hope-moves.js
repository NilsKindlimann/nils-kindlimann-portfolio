// Hopes Bewegungen als reine Rechnung (ohne Szene, darum testbar): aus einem Weg wird ein Zeitplan, und
// sample(t) sagt für jeden Moment, wo Rumpf, Kopf und die vier Pfoten sind. hope-rig.js stellt die Knochen danach.
//
// Ein Sprung hat fünf Teile, wie bei einer echten Katze:
//   Blick und Gewicht nach hinten · Abstoss aus den Hinterbeinen · Flug (Wurfparabel, gestreckt, Beine angezogen)
//   · Vorderpfoten setzen auf, die Hinterpfoten gleich dahinter · Einfedern
// Regel für alles: Eine Pfote, die steht, bewegt sich nicht. Gedreht wird mit kleinen Schritten.
//
// Animationsprinzipien, klein genug für eine echte Katze:
//   Ausholen: vor jedem Sprung tief und nach hinten, das Hinterteil wackelt · Stauchen und Strecken: len (Länge der
//   Wirbelsäule) · Überschwingen: nach der Landung tief einfedern, kurz zu hoch, dann ruhig · Nachziehen: Schwanz und Kopf
//   folgen dem Rumpf verspätet (drag) · Bogen: der Rumpf wiegt beim Gehen, beim Anhalten geht er etwas zu weit
//
// Masse in Körperlängen «k» (1 = Hope auf ihrer Matte, in Metern). Achsen: y hoch, z nach vorn, x zur Seite.

const G = 7.6; // etwas weniger als echte Schwerkraft, damit man den Sprung lesen kann
export const PAWS = ['FL', 'FR', 'HL', 'HR'];
// Wo die Pfoten im Sitzen stehen (aus der Sitz-Animation gemessen). Alle Bewegungen beginnen und enden genau dort.
export const SIT = { front: 0.091, hind: 0.017, fx: 0.024, hx: 0.036 };
// Liegend, Kopf oben: Vorderpfoten vor der Brust, Hinterpfoten unter den Flanken
const LIE = { front: 0.18, hind: -0.055, fx: 0.018, hx: 0.05 };
const WALK = { front: 0.13, hind: -0.095, fx: 0.022, hx: 0.027 };
// Rumpfmitte (Knochen spine002) über dem Standpunkt: [Höhe, nach vorn]
const READY = [0.13, 0.012];
const CROUCH = [0.092, -0.012];
const DEEP = [0.076, -0.03]; // vor dem ersten Absprung: tiefer und weiter hinten
const DIP = 0.074; // so tief federt sie nach der letzten Landung ein
const STAND = [0.165, 0.008];

export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
/** von 0 auf 1, kurz über das Ziel hinaus (over) und weich zurück. Anfang und Ende ruhen */
export const settle = (x, over = 0.12) => { const k = clamp(x); return smooth(k / 0.62) + over * Math.sin(Math.PI * clamp((k - 0.4) / 0.6)) ** 2; };
/** Ein Ausschlag und zurück: 0 → 1 → 0, Anfang und Ende ruhen */
export const bump = (x) => Math.sin(Math.PI * clamp(x)) ** 2;
export const smooth = (x) => { const k = clamp(x); return k * k * (3 - 2 * k); };
export const mix = (a, b, k) => a + (b - a) * k;
const mix3 = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const yawTo = (a, b) => Math.atan2(b[0] - a[0], b[2] - a[2]);

/** Punkt p (Körper: [x zur Seite, y, z nach vorn]) am Ort o, gedreht um yaw, Grösse k */
export function place(o, yaw, k, p) {
  const s = Math.sin(yaw);
  const c = Math.cos(yaw);
  return [o[0] + k * (p[0] * c + p[2] * s), o[1] + k * p[1], o[2] + k * (p[2] * c - p[0] * s)];
}
/** Die vier Pfoten eines Stands ([x, y, z] in der Welt) */
export function stance(at, spread = SIT) {
  return PAWS.map((n) => {
    const side = n[1] === 'L' ? 1 : -1;
    const front = n[0] === 'F';
    return place(at.p, at.yaw, at.k, [side * (front ? spread.fx : spread.hx), 0, front ? spread.front : spread.hind]);
  });
}

// ---------- Ein Sprung ----------
const PUSH = 0.13; // Abstoss: so lange drücken die Hinterbeine
const REACHED = 0.2; // so weit (in k) streckt sich der Körper dabei höchstens hoch: ein hoher Satz geht darum schneller weg
const LAND = 0.2; // Einfedern
const RISE = 0.34; // aufrichten, kurz zu hoch, ruhig
const HIND_LATE = 0.085; // so viel später setzen die Hinterpfoten auf
/** Flugbahn der Rumpfmitte in der Sprungebene (s = Weg, y = Höhe). apex = Scheitel über dem höheren Ende */
export function arc(from, to, apex, low = CROUCH, soft = 0.1) {
  const D = Math.hypot(to.p[0] - from.p[0], to.p[2] - from.p[2]);
  const c0 = [from.k * low[1], from.p[1] + from.k * low[0]];
  const c1 = [D + to.k * 0.004, to.p[1] + to.k * soft];
  const rise = clamp((to.p[1] - from.p[1]) / 0.5); // hinauf: die Vorderpfoten setzen kurz nach dem Scheitel auf, der Körper fast waagrecht
  const m2 = [c1[0] - mix(0.115, 0.1, rise) * to.k, c1[1] + mix(0.075, 0.035, rise) * to.k];
  let v = [1.5, 1];
  let m1 = c0;
  let T = 0.4;
  let push = PUSH;
  for (let i = 0; i < 8; i++) { // Absprungpunkt und Tempo hängen voneinander ab: ein paar Runden genügen
    push = Math.min(PUSH, (2 * REACHED * from.k) / Math.max(0.1, v[1]));
    m1 = [c0[0] + (v[0] * push) / 2, c0[1] + (v[1] * push) / 2];
    const top = Math.max(m1[1], m2[1]) + apex;
    T = Math.sqrt((2 * (top - m1[1])) / G) + Math.sqrt((2 * (top - m2[1])) / G);
    v = [(m2[0] - m1[0]) / T, (m2[1] - m1[1]) / T + (G * T) / 2];
  }
  return { D, T, v, push, rise, c0, m1, m2, c1, v2: [v[0], v[1] - G * T], at: (t) => [m1[0] + v[0] * t, m1[1] + v[1] * t - (G * t * t) / 2] };
}
const hermite = (a, va, b, vb, T, t) => {
  const u = clamp(t / T);
  const u2 = u * u;
  const u3 = u2 * u;
  return a * (2 * u3 - 3 * u2 + 1) + va * T * (u3 - 2 * u2 + u) + b * (3 * u2 - 2 * u3) + vb * T * (u3 - u2);
};

function hopPhase(from, to, apex, load, next, first) {
  const low = first ? DEEP : CROUCH;
  const A = arc(from, to, apex, low, next ? 0.1 : DIP);
  const PUSH = A.push;
  const yaw = from.yaw;
  const dir = [Math.sin(yaw), Math.cos(yaw)];
  const T = load + PUSH + A.T + LAND + (next ? 0 : RISE);
  const tPush = load;
  const tAir = load + PUSH;
  const tLand = tAir + A.T;
  const up = clamp(Math.atan2(A.v[1], A.v[0]) * 0.8 + 0.06, 0.05, mix(1.15, 0.16, clamp((from.p[1] - to.p[1]) / 0.5))); // hinunter bäumt sie sich nicht auf, sie lässt sich nach vorn fallen
  const down = clamp(Math.atan2(A.v2[1], A.v2[0]) * 0.55, mix(-0.72, -0.16, A.rise), -0.1);
  const plants = [stance(from), stance({ ...to, yaw })];
  const drop = clamp((from.p[1] - to.p[1]) * 1.2, -0.5, 0.5); // Blick vor dem Sprung: hinunter (+) oder hinauf (−)
  function body(t) {
    const k = mix(from.k, to.k, smooth((t - tAir) / A.T));
    let s;
    let y;
    let pitch;
    let arch;
    let len = 0; // gestreckt (+) oder gestaucht (−)
    let side = 0;
    if (t < tPush) { // Gewicht nach hinten und unten
      const u = smooth(t / (load * (first ? 0.72 : 1))); // erster Sprung: unten kurz halten und zielen
      s = from.k * mix(READY[1], low[1], u);
      y = from.p[1] + from.k * mix(READY[0], low[0], u);
      len = (first ? -0.06 : -0.035) * u;
      if (first) side = Math.sin((t / load) * Math.PI * 5) * 0.007 * from.k * bump((t / load - 0.3) / 0.7); // das Wackeln vor dem Absprung
      pitch = mix(0.06, 0.17, u);
      arch = mix(0.18, 0.34, u);
    } else if (t < tAir) { // gleichmässig beschleunigt bis zur Absprunggeschwindigkeit
      const u = (t - tPush) / PUSH;
      s = mix(A.c0[0], A.m1[0], u * u);
      y = mix(A.c0[1], A.m1[1], u * u);
      pitch = mix(0.17, up, smooth(u * 0.9));
      arch = mix(0.34, -0.2, u);
      len = mix(first ? -0.06 : -0.035, 0.07, smooth(u));
    } else if (t < tLand) {
      const u = (t - tAir) / A.T;
      [s, y] = A.at(t - tAir);
      pitch = mix(mix(0.17, up, smooth(0.9)), down, smooth(u));
      arch = mix(-0.2, 0.3, smooth((u - 0.35) / 0.65));
      len = mix(0.07, 0.02, smooth(u)) - 0.05 * bump((u - 0.15) / 0.7); // am Scheitel rund, vor der Landung wieder lang
    } else {
      const u = clamp((t - tLand) / LAND);
      s = hermite(A.m2[0], A.v2[0] * 0.62, A.c1[0], 0, LAND, t - tLand);
      y = hermite(A.m2[1], A.v2[1] * 0.45, A.c1[1], 0, LAND, t - tLand);
      pitch = mix(down, 0.1, smooth(u * 1.1));
      arch = mix(0.3, next ? 0.36 : 0.44, smooth(u));
      len = mix(0.02, next ? -0.035 : -0.07, smooth(u * 1.15));
      if (!next) { // aufrichten, etwas zu weit, dann ruhig
        const r = settle((t - tLand - LAND) / RISE, 0.16);
        len *= 1 - r;
        s = mix(s, A.D + to.k * READY[1], r);
        y = mix(y, to.p[1] + to.k * READY[0], r);
        pitch = mix(pitch, 0.06, r);
        arch = mix(arch, 0.18, r);
      }
    }
    return { k, pitch, arch, len, m: [from.p[0] + dir[0] * s + dir[1] * side, y, from.p[2] + dir[1] * s - dir[0] * side] };
  }
  // Pfote in der Luft: Lage zur Rumpfmitte [vorn, hoch], kippt mit dem Körper
  const rel = (b, side, [z, y], half) => {
    const c = Math.cos(b.pitch);
    const n = Math.sin(b.pitch);
    return place(b.m, yaw, b.k, [side * half, y * c + z * n, z * c - y * n]);
  };
  function feet(t, b) {
    return PAWS.map((name, i) => {
      const side = name[1] === 'L' ? 1 : -1;
      const front = name[0] === 'F';
      const lag = side > 0 ? 0 : 0.022; // links und rechts nicht genau gleichzeitig
      const u = (x) => tAir + A.T * x;
      const keys = front
        ? [[tPush + PUSH * 0.2 + lag, plants[0][i], 0], [u(0.16) + lag, [0.15, -0.105], 0.9], [u(0.56) + lag, [0.235, -0.085], 0.25], [tLand + lag * 0.6, plants[1][i], 0]]
        : [[tAir - 0.012 + lag * 0.5, plants[0][i], 0], [u(0.24) + lag, [-0.23, -0.075], 1.15], [u(0.72) + lag, [-0.045, -0.115], 0.5], [tLand + HIND_LATE + lag, plants[1][i], 0]];
      const at = (key) => (key[1].length === 3 ? key[1] : rel(b, side, key[1], front ? 0.024 : 0.03));
      let j = 0;
      while (j < keys.length && t >= keys[j][0]) j++;
      if (j === 0) return { p: keys[0][1], tip: 0, down: true };
      if (j === keys.length) return { p: keys[j - 1][1], tip: 0, down: true };
      const q = smooth((t - keys[j - 1][0]) / (keys[j][0] - keys[j - 1][0]));
      const p = mix3(at(keys[j - 1]), at(keys[j]), q);
      return { p, tip: mix(keys[j - 1][2], keys[j][2], q), down: false };
    });
  }
  return {
    T,
    land: tLand,
    leave: tAir,
    end: next ? 'crouch' : 'ready',
    sample(t) {
      const b = body(t);
      const u = clamp((t - tPush) / (tLand - tPush));
      const flying = smooth((t - tPush) / 0.12) * (1 - smooth((t - tLand) / 0.2));
      return {
        ...b, yaw, w: 1, feet: feet(t, b), air: t > tAir && t < tLand,
        // Blick zum Ziel: vor dem Sprung dorthin, im Flug auf die Landestelle, danach geradeaus
        head: mix(0.02 - drop * smooth(t / load), -0.28, smooth((u - 0.25) / 0.6)) * (1 - smooth((t - tLand) / 0.25)),
        neck: mix(0.05, -0.1, flying),
        tail: { base: mix(0.78, 1.05, flying), curl: mix(0.12, -0.1, flying), sway: t < tPush ? Math.sin(t * 26) * 0.16 * smooth(t / load) : 0 },
      };
    },
  };
}

// ---------- Drehen auf der Stelle: Pfoten versetzen, immer zwei gleichzeitig (über Kreuz) ----------
const PAIR = [0, 1, 1, 0]; // FL + HR, dann FR + HL
function turnPhase(from, to, low) {
  const d = wrap(to.yaw - from.yaw);
  const n = Math.max(1, Math.ceil(Math.abs(d) / 0.75));
  const S = 0.105;
  const T = S * (n + 1);
  const yawAt = (t) => from.yaw + d * settle(t / T, Math.min(0.06, 0.03 / Math.max(0.3, Math.abs(d))));
  const standAt = (i) => stance({ ...from, yaw: from.yaw + d * clamp(i / n) });
  return {
    T,
    end: low ? 'crouch' : 'ready',
    sample(t) {
      const a = low ? CROUCH : READY;
      const yaw = yawAt(t);
      const y = mix(a[0], READY[0], Math.sin(Math.PI * clamp(t / T)) * 0.6);
      const feet = PAWS.map((_, i) => {
        // Schritt j dauert S; die Paare wechseln sich ab
        const j = Math.min(n, Math.floor(t / S));
        let was = 0;
        for (let q = 0; q < j; q++) if (q % 2 === PAIR[i]) was = q + 1;
        const moves = j % 2 === PAIR[i];
        const a0 = standAt(was)[i];
        if (!moves) return { p: a0, tip: 0, down: true };
        const u = clamp((t - j * S) / S);
        const p = mix3(a0, standAt(Math.min(n, j + 1))[i], smooth(u));
        p[1] += Math.sin(Math.PI * u) * 0.02 * from.k;
        return { p, tip: Math.sin(Math.PI * u) * 0.4, down: u <= 0 || u >= 1 };
      });
      return { k: from.k, yaw, m: place(from.p, yaw, from.k, [0, y, a[1]]), pitch: 0.08, arch: 0.22, w: 1, feet, head: 0, neck: 0, headYaw: clamp(wrap(to.yaw - yaw), -0.7, 0.7), tail: { base: 0.8, curl: 0.1, sway: 0 } };
    },
  };
}

// ---------- Hinlegen: sie steht, wartet, lässt sich hinten zuerst nieder. Die Pfoten bleiben, wo sie sind ----------
const DOWN = 1.7;
/** Ruhige Haltung zwischen Stehen (u = 0) und Liegen (u = 1) am Ort o, jede Pfote auf der Höhe ihres Bodens */
export function lying(o, ground = FLAT_FLOOR, u = 1) {
  const feet = stance(o, LIE).map((p) => ({ p: [p[0], ground(p[0], p[2]) ?? p[1], p[2]], tip: 0, down: true }));
  const y = feet.reduce((a, f) => a + f.p[1], 0) / 4;
  const step = Math.atan2(feet[0].p[1] - feet[2].p[1], (LIE.front - LIE.hind) * o.k); // auf einer Stufe liegt sie leicht schräg
  const a = smooth(u);
  const rear = Math.sin(Math.PI * smooth(u * 1.05)) * 0.13; // die Hüfte sinkt vor den Schultern
  return {
    lie: a, k: o.k, yaw: o.yaw, w: 1, feet, m: place([o.p[0], y, o.p[2]], o.yaw, o.k, [0, mix(STAND[0], 0.066, a) + 0.007 * bump(u / 0.3) - 0.006 * bump((u - 0.72) / 0.28), mix(STAND[1], 0.002, a)]),
    len: -0.05 * bump((u - 0.6) / 0.4), pitch: mix(0, 0.05, a) + rear + step * 0.8, arch: mix(0.04, 0.24, a), neck: mix(-0.12, 0.16, a) - rear * 0.5, head: 0, headYaw: mix(0, -0.4, a), // schaut halb zurück ins Zimmer: ihr Gesicht bleibt von innen lesbar
    tail: { base: mix(1, 0.55, a), curl: mix(-0.12, 0.05, a), sway: mix(0, -0.2, a) },
  };
}
function liePhase(o, ground, wait) {
  return { T: wait + DOWN, end: 'lie', sample: (t) => lying(o, ground, clamp((t - wait) / DOWN)) };
}

// ---------- Gehen: jede Pfote steht rund zwei Drittel der Zeit fest auf ihrem Platz ----------
const BEAT = [0.25, 0.75, 0, 0.5]; // Reihenfolge der Pfoten: hinten links, vorn links, hinten rechts, vorn rechts
const swingAt = (v) => clamp(0.34 + (v - 0.34) * 0.3, 0.34, 0.42); // Anteil des Schritts in der Luft
const ROLL = 0.72; // danach rollt die stehende Pfote über die Zehen ab
const FLAT_FLOOR = () => null; // ohne Boden: Höhe gleitet vom Anfang zum Ende
/** Schrittlänge (in k): schneller heisst vor allem längere Schritte, nicht nur schnellere */
export const strideAt = (v) => clamp(0.2 * (v / 0.34) ** 0.7, 0.13, 0.3);

/**
 * Weg durch Punkte [x, z], Ecken gerundet (Radius r). at(s) → { x, z, yaw }, auch vor dem Anfang und nach dem Ende.
 * Der Körper ist lang: seine Richtung ist die Verbindung zwischen Schultern und Hüfte (± half), darum dreht er weich.
 */
export function makePath(pts, r = 0.3, half = 0.09) {
  const line = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]];
    const [la, lc] = [Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(c[0] - b[0], c[1] - b[1])];
    const cut = Math.min(r, la / 2, lc / 2);
    const p = [0, 1].map((k) => b[k] + ((a[k] - b[k]) * cut) / la);
    const q = [0, 1].map((k) => b[k] + ((c[k] - b[k]) * cut) / lc);
    for (let j = 0; j <= 14; j++) { const u = j / 14; line.push([0, 1].map((k) => (1 - u) ** 2 * p[k] + 2 * u * (1 - u) * b[k] + u * u * q[k])); }
  }
  line.push(pts.at(-1));
  const len = [0];
  for (let i = 1; i < line.length; i++) len.push(len[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const D = len.at(-1);
  const point = (s) => {
    let i = 1;
    while (i < line.length - 1 && len[i] < s) i++;
    while (i < line.length - 1 && len[i] - len[i - 1] < 1e-9) i++;
    const u = (s - len[i - 1]) / (len[i] - len[i - 1] || 1); // unter 0 und über 1 geht es geradeaus weiter
    return [0, 1].map((k) => mix(line[i - 1][k], line[i][k], u));
  };
  return {
    D,
    at(s) {
      const [x, z] = point(s);
      const a = point(s - half);
      const b = point(s + half);
      return { x, z, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) };
    },
  };
}
/** Weg in der Zeit t: anlaufen (T0), gleichmässig gehen, auslaufen (T1). Ergebnis { T, at(t) } */
export function pace(D, v, T0 = 0.45, T1 = 0.5) {
  const k = Math.min(1, D / ((v * (T0 + T1)) / 2)); // kurzer Weg: kürzer anlaufen
  const [a, b] = [T0 * k, T1 * k];
  const T = D / v + (a + b) / 2;
  return { T, at: (t) => { const x = clamp(t, 0, T); return x < a ? (v * x * x) / (2 * a) : x > T - b ? D - (v * (T - x) ** 2) / (2 * b) : v * (x - a / 2); } };
}

/** opts: speed (m/s), via [[x, z], …], ground(x, z) → Höhe oder null, stand: kommt schon im Gang ins Bild, stay: bleibt am Ende stehen */
function walkPhase(from, to, { stay = false, speed = 0.34, via = [], ground = FLAT_FLOOR, stand = false } = {}) {
  const k = from.k;
  const path = makePath([[from.p[0], from.p[2]], ...via, [to.p[0], to.p[2]]], 0.34 * k, 0.09 * k);
  const { D } = path;
  const stride = strideAt(speed / k) * k;
  const cyc = stride / speed;
  const SWING = swingAt(speed / k);
  const tall = STAND[0] - clamp((speed / k - 0.3) * 0.05, 0, 0.015); // schneller: etwas tiefer, sonst reichen die Beine nicht
  const run = pace(D, speed, stand ? 0.01 : 0.5);
  const T = run.T + cyc * 0.6;
  const go = (t) => run.at(t - 0.04);
  const high = (x, z, s) => ground(x, z) ?? mix(from.p[1], to.p[1], D ? clamp(s / D) : 1);
  const at = (s) => { const o = path.at(s); return { p: [o.x, 0, o.z], yaw: o.yaw, k }; };
  // Rumpf: folgt dem Boden gemittelt über seine Länge, an einer Stufe neigt er sich nur leicht
  const lie = (s) => {
    const y = [-0.13, -0.07, 0, 0.07, 0.13].map((d) => { const o = path.at(s + d * k); return high(o.x, o.z, s); });
    return { y: y.reduce((a, b) => a + b) / 5, tilt: Math.atan2((y[3] + y[4] - y[0] - y[1]) / 2, 0.2 * k) };
  };
  const spread = (s) => {
    const q = smooth((s - (D - stride * 0.8)) / (stride * 0.8));
    const u = stand ? 1 : smooth(s / (stride * 0.8));
    const o = Object.fromEntries(Object.keys(SIT).map((x) => [x, mix(mix(SIT[x], WALK[x], u), (stay ? LIE : SIT)[x], q)]));
    // aus dem Sitz: die Hinterpfoten bleiben stehen, bis der Körper über sie hinweg ist, statt rückwärts zu treten
    if (!stand && q === 0) o.hind = Math.max(WALK.hind, SIT.hind - s / k);
    return o;
  };
  // n-ter Stand einer Pfote: dort, wo der Rumpf in der Mitte der Standzeit ist
  const seen = PAWS.map(() => new Map());
  const plant = (i, n) => {
    if (seen[i].has(n)) return seen[i].get(n);
    const s = clamp(go((n + BEAT[i] + SWING + (1 - SWING) / 2) * cyc), 0, D);
    const o = at(s);
    const p = stance(o, spread(s))[i];
    // nie halb auf eine Kante treten: ein wenig davor oder dahinter aufsetzen
    const [sx, sz] = [Math.sin(o.yaw), Math.cos(o.yaw)];
    const even = (d) => { const h = [-0.02, 0, 0.02].map((e) => high(p[0] + sx * (d + e * k), p[2] + sz * (d + e * k), s)); return Math.max(...h) - Math.min(...h) < 0.004; };
    const d = s > 0 && s < D ? ([0, 0.01, -0.01, 0.02, -0.02, 0.03].find(even) ?? 0) : 0;
    p[0] += sx * d;
    p[2] += sz * d;
    p[1] = high(p[0], p[2], s);
    seen[i].set(n, p);
    return p;
  };
  return {
    T,
    end: 'ready',
    yaw: at(D).yaw,
    sample(t) {
      const s = go(t);
      const o = at(s);
      const { y, tilt } = lie(s);
      o.p[1] = y;
      const sit = Math.max(stay ? 0 : smooth((s - (D - stride * 1.6)) / (stride * 1.6)), stand ? 0 : 1 - smooth(s / (stride * 0.9)));
      const feet = PAWS.map((_, i) => {
        const ph = t / cyc - BEAT[i];
        const n = Math.floor(ph);
        const u = ph - n;
        const a = plant(i, n - 1);
        const b = plant(i, n);
        // wie weit sie zum nächsten Stand muss, bestimmt, wie stark sie abrollt
        const gap = (x, y) => clamp((Math.hypot(y[0] - x[0], y[2] - x[2]) / k) * 5);
        const off = (x) => 0.45 * smooth((x - ROLL) / (1 - ROLL));
        if (u >= SWING) return { p: b, tip: off(u) * gap(b, plant(i, n + 1)), down: true };
        const p = mix3(a, b, smooth(u / SWING));
        const far = Math.hypot(b[0] - a[0], b[2] - a[2]);
        const lift = Math.sin((Math.PI * u) / SWING);
        p[1] += lift * (Math.min(0.026 * k, far * 0.4) + Math.abs(b[1] - a[1]) * 0.8);
        return { p, tip: Math.max(lift * 0.5 * clamp((far / k) * 12), 0.45 * gap(a, b) * (1 - smooth((u / SWING) * 3))), down: far < 1e-5 };
      });
      const v = (go(t + 0.02) - go(t - 0.02)) / 0.04 / speed;
      const beat = (t / cyc) * Math.PI * 2;
      // Losgehen: erst das Gewicht zurück. Anhalten: der Rumpf geht etwas zu weit und kommt zurück
      const lean = (stand ? 0 : -0.014 * bump(t / 0.42)) + 0.012 * bump((t - T + 0.5) / 0.5);
      return {
        k, yaw: o.yaw, m: place(o.p, o.yaw, k, [Math.sin(beat) * 0.0055 * v, mix(tall, READY[0], sit) + Math.cos(beat * 2) * 0.0045 * v - 0.007 * bump((t - T + 0.42) / 0.42), mix(STAND[1], READY[1], sit) + lean]),
        len: 0.012 * Math.cos(beat * 2 + 0.8) * v,
        pitch: mix(0.0, 0.06, sit) + tilt * 0.6 + Math.sin(beat * 2) * 0.014 * v, arch: mix(0.04, 0.18, sit), w: 1, feet,
        head: 0, neck: mix(-0.12, 0, sit) + Math.cos(beat * 2 + 1) * 0.015 * v, headYaw: clamp(wrap(path.at(s + 0.24 * k).yaw - o.yaw) * 0.8, -0.6, 0.6),
        tail: { base: mix(1.0, 0.75, sit), curl: -0.12, sway: Math.sin(beat * 0.5) * 0.07 },
      };
    },
  };
}

// ---------- Zeitplan ----------
/**
 * start { p, yaw, k }, steps [{ type: 'hop', to: {p, k}, apex } | { type: 'turn', yaw } | { type: 'walk', to: {p}, speed, via, ground, stay } | { type: 'lie', wait } (nur zuletzt)]
 * stand: Hope steht schon (kommt aus dem Bild gelaufen), kein Aufstehen am Anfang
 * Ergebnis { T, sample(t), marks: [{ t, type: 'leave' | 'land', i }], end: { p, yaw, k } }
 */
export function buildMoves(start, steps, { stand = false } = {}) {
  const parts = [];
  const marks = [];
  let at = { ...start };
  let t = 0;
  let low = false;
  let floor = null; // Boden des letzten Wegs zu Fuss
  const add = (ph) => { parts.push({ t0: t, ...ph }); t += ph.T; low = ph.end === 'crouch'; };
  const still = (T, w0, w1) => { // sitzen ↔ bereit: Pfoten bleiben, der Rumpf hebt oder senkt sich
    const o = { ...at };
    const feet = stance(o).map((p) => ({ p: [p[0], floor?.(p[0], p[2]) ?? p[1], p[2]], tip: 0, down: true })); // an einer Stufe steht jede Pfote auf ihrer Höhe
    add({ T, end: 'ready', sample: (x) => ({ k: o.k, yaw: o.yaw, m: place(o.p, o.yaw, o.k, [0, READY[0], READY[1]]), pitch: 0.06, arch: 0.18, w: mix(w0, w1, smooth(x / T)), feet, head: 0, neck: 0, tail: { base: 0.75, curl: 0.12, sway: 0 } }) });
  };
  const turnTo = (yaw) => {
    if (Math.abs(wrap(yaw - at.yaw)) < 0.02) { at = { ...at, yaw }; return; }
    const to = { ...at, yaw };
    add(turnPhase(at, to, low));
    at = to;
  };
  if (!stand) still(0.24, 0, 1);
  steps.forEach((s, i) => {
    if (s.type === 'turn') return turnTo(s.yaw);
    if (s.type === 'lie') return add(liePhase({ ...at }, floor ?? FLAT_FLOOR, s.wait ?? 1));
    const via = s.type === 'walk' ? s.via ?? [] : [];
    turnTo(via.length ? Math.atan2(via[0][0] - at.p[0], via[0][1] - at.p[2]) : yawTo(at.p, s.to.p));
    const to = { p: s.to.p, yaw: at.yaw, k: s.to.k ?? at.k };
    if (s.type === 'walk') {
      const ph = walkPhase(at, to, { ...s, stand: stand && !parts.length });
      add(ph);
      to.yaw = ph.yaw;
      floor = s.ground;
    } else {
      floor = null;
      const next = steps[i + 1]?.type === 'hop';
      const t0 = t;
      const ph = hopPhase(at, to, s.apex ?? 0.12, low ? 0.1 : 0.4, next, !low);
      add(ph);
      marks.push({ t: t0 + ph.leave, type: 'leave', i }, { t: t0 + ph.land, type: 'land', i });
    }
    at = to;
  });
  if (steps.at(-1)?.type !== 'lie') still(0.38, 1, 0);
  const last = parts.at(-1);
  // Übergänge zwischen den Teilen weich machen: Haltung (nicht die Pfoten) über 70 ms überblenden
  const SOFT = 0.07;
  function pose(time) {
    const x = clamp(time, 0, t);
    const j = parts.findIndex((p) => x < p.t0 + p.T);
    const p = j < 0 ? last : parts[j];
    const r = p.sample(x - p.t0);
    const prev = parts[(j < 0 ? parts.length : j) - 1];
    const q = (x - p.t0) / SOFT;
    if (!prev || q >= 1) return r;
    const e = prev.sample(prev.T);
    const f = 1 - smooth(q);
    const n = p.sample(0);
    for (const key of ['pitch', 'arch', 'head', 'neck', 'headYaw', 'len']) r[key] = (r[key] ?? 0) + ((e[key] ?? 0) - (n[key] ?? 0)) * f;
    r.m = r.m.map((v, i) => v + (e.m[i] - n.m[i]) * f);
    r.tail = Object.fromEntries(Object.keys(r.tail).map((key) => [key, r.tail[key] + (e.tail[key] - n.tail[key]) * f]));
    return r;
  }
  // Nachziehen: der Schwanz zeigt, wo der Rumpf eben noch war, die Spitze noch später. Der Kopf gleicht Nicken und Fall aus
  const LATE = [0.07, 0.13];
  function sample(time) {
    const x = clamp(time, 0, t);
    const r = pose(x);
    const on = Math.min(smooth(x / 0.25), smooth((t - x) / 0.35)); // Anfang und Ende genau wie geplant
    if (on <= 0) return r;
    const [a, b] = LATE.map((d) => pose(x - d));
    const fall = clamp((r.m[1] - a.m[1]) / LATE[0] / r.k, -2, 2); // Körperlängen pro Sekunde, + = steigt
    const spin = clamp(wrap(r.yaw - b.yaw), -0.8, 0.8);
    r.tail = {
      base: mix(r.tail.base, a.tail.base + (a.pitch - r.pitch) * 0.5, on) - fall * 0.11 * on,
      curl: mix(r.tail.curl, b.tail.curl, on) - fall * 0.035 * on,
      sway: mix(r.tail.sway, b.tail.sway, on) - spin * 0.16 * on,
    };
    r.neck += (clamp((r.pitch - a.pitch) * -0.5, -0.16, 0.16) + fall * 0.03) * on;
    return r;
  }
  return { T: t, sample, marks, end: at };
}

// ---------- Weg über den Tisch ----------
const REACH = 0.98; // so weit springt sie höchstens
const APEX = [0.01, 0.05, 0.09, 0.13, 0.18, 0.24, 0.3];
/** Kleinster Scheitel, mit dem der Sprung über alle Kästen kommt, oder null */
export function clearApex(from, to, boxes) {
  const dir = [to.p[0] - from.p[0], to.p[2] - from.p[2]];
  const D = Math.hypot(...dir);
  const hits = boxes.filter((b) => { // nur Kästen nahe der Linie prüfen
    const r = 0.075;
    return Math.max(from.p[0], to.p[0]) > b.min[0] - r && Math.min(from.p[0], to.p[0]) < b.max[0] + r && Math.max(from.p[2], to.p[2]) > b.min[2] - r && Math.min(from.p[2], to.p[2]) < b.max[2] + r;
  });
  for (const apex of APEX) {
    const A = arc(from, to, apex);
    let ok = true;
    for (let i = 0; i <= 16 && ok; i++) {
      const [s, y] = A.at((A.T * i) / 16);
      const k = mix(from.k, to.k, i / 16);
      const x = from.p[0] + (dir[0] / D) * s;
      const z = from.p[2] + (dir[1] / D) * s;
      const low = y - 0.115 * k; // angezogene Pfoten
      const high = y + 0.1 * k;
      const r = 0.07 * k;
      ok = !hits.some((b) => x > b.min[0] - r && x < b.max[0] + r && z > b.min[2] - r && z < b.max[2] + r && low < b.max[1] + 0.008 && high > b.min[1]);
    }
    if (ok) return apex;
  }
  return null;
}
const FLAT = 0.03; // so flach darf etwas sein, damit sie darauf landet (Mappe, Buch), wenn alle Pfoten Platz haben
/** Höhe der Fläche, auf der Hope an dieser Stelle Platz hat, oder null (etwas steht im Weg) */
export function roomAt(x, z, k, boxes, level = 0) {
  const near = (b, r) => x > b.min[0] - r && x < b.max[0] + r && z > b.min[2] - r && z < b.max[2] + r;
  let y = level;
  for (const b of boxes) {
    if (b.max[1] < level + 0.004 || !near(b, 0.1 * k)) continue;
    if (b.max[1] > level + FLAT || !near(b, -0.07 * k)) return null;
    y = Math.max(y, b.max[1]);
  }
  return y;
}

/**
 * Kürzester Weg in Sprüngen von from nach to { p, k }. area = freie Tischfläche { min: [x, z], max: [x, z] },
 * boxes = Gegenstände { min, max }. Zwischenstopps liegen auf freien Stellen des Tischs (y = level).
 * leave { yaw, max }: der erste Sprung darf höchstens so weit von dieser Richtung abweichen (aus dem Regal nur nach vorn).
 * Ergebnis: [{ type: 'hop', to, apex }] oder null, wenn es keinen Weg gibt.
 */
export function planRoute({ from, to, boxes, area, level = 0, grid = 0.085, maxHops = 4, leave = null }) {
  const nodes = [{ ...from, cost: 0, hops: 0 }];
  for (let x = area.min[0]; x <= area.max[0]; x += grid) for (let z = area.min[1]; z <= area.max[1]; z += grid) {
    const y = roomAt(x, z, to.k, boxes, level);
    if (y !== null) nodes.push({ p: [x, y, z], k: 0, cost: Infinity, hops: 0 });
  }
  const goal = { ...to, cost: Infinity, hops: 0 };
  nodes.push(goal);
  const total = Math.hypot(to.p[0] - from.p[0], to.p[2] - from.p[2]) || 1;
  for (const n of nodes) if (!n.k) n.k = mix(to.k, from.k, clamp(Math.hypot(to.p[0] - n.p[0], to.p[2] - n.p[2]) / total) * 0.5); // Grösse gleitet unterwegs mit
  const open = new Set(nodes);
  while (open.size) {
    let a = null;
    for (const n of open) if (!a || n.cost < a.cost) a = n;
    open.delete(a);
    if (a.cost === Infinity) return null;
    if (a === goal) break;
    if (a.hops >= maxHops) continue;
    for (const b of open) {
      const d = Math.hypot(b.p[0] - a.p[0], b.p[2] - a.p[2]);
      if (d < 0.3 || d > REACH) continue;
      // Kosten: jeder Sprung kostet, weite Sprünge mehr, scharfe Kurven auch
      const yaw = yawTo(a.p, b.p);
      if (leave && !a.prev && Math.abs(wrap(yaw - leave.yaw)) > leave.max) continue;
      const bend = a.yaw === undefined ? 0 : Math.abs(wrap(yaw - a.yaw));
      const cost = a.cost + 0.75 + d * 0.6 + d * d * 0.5 + bend * (a.prev ? 0.55 : 0.15);
      if (cost >= b.cost) continue;
      const apex = clearApex(a, b, boxes);
      if (apex === null) continue;
      Object.assign(b, { cost: cost + apex, prev: a, apex: Math.max(apex, a.p[1] - b.p[1] > 0.2 ? 0.01 : d * 0.16), hops: a.hops + 1 });
      b.yaw = yaw;
    }
  }
  if (!goal.prev) return null;
  const out = [];
  for (let n = goal; n.prev; n = n.prev) out.unshift({ type: 'hop', to: { p: n.p, k: n.k }, apex: n.apex });
  return out;
}
