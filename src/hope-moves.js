// Hopes Bewegungen als reine Rechnung (ohne Szene, darum testbar): aus einem Weg wird ein Zeitplan, und
// sample(t) sagt für jeden Moment, wo Rumpf, Kopf und die vier Pfoten sind. hope-rig.js stellt die Knochen danach.
//
// Ein Sprung hat fünf Teile, wie bei einer echten Katze:
//   Blick und Gewicht nach hinten · Abstoss aus den Hinterbeinen · Flug (Wurfparabel, gestreckt, Beine angezogen)
//   · Vorderpfoten setzen auf, die Hinterpfoten gleich dahinter · Einfedern
// Regel für alles: Eine Pfote, die steht, bewegt sich nicht. Gedreht wird mit kleinen Schritten.
//
// Masse in Körperlängen «k» (1 = Hope auf ihrer Matte, in Metern). Achsen: y hoch, z nach vorn, x zur Seite.

const G = 7.6; // etwas weniger als echte Schwerkraft, damit man den Sprung lesen kann
export const PAWS = ['FL', 'FR', 'HL', 'HR'];
// Wo die Pfoten im Sitzen stehen (aus der Sitz-Animation gemessen). Alle Bewegungen beginnen und enden genau dort.
export const SIT = { front: 0.091, hind: 0.017, fx: 0.024, hx: 0.036 };
const WALK = { front: 0.112, hind: -0.095, fx: 0.022, hx: 0.027 };
// Rumpfmitte (Knochen spine002) über dem Standpunkt: [Höhe, nach vorn]
const READY = [0.13, 0.012];
const CROUCH = [0.092, -0.012];
const STAND = [0.165, 0.008];

export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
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
const LAND = 0.2; // Einfedern
const HIND_LATE = 0.085; // so viel später setzen die Hinterpfoten auf
/** Flugbahn der Rumpfmitte in der Sprungebene (s = Weg, y = Höhe). apex = Scheitel über dem höheren Ende */
export function arc(from, to, apex) {
  const D = Math.hypot(to.p[0] - from.p[0], to.p[2] - from.p[2]);
  const c0 = [from.k * CROUCH[1], from.p[1] + from.k * CROUCH[0]];
  const c1 = [D + to.k * 0.004, to.p[1] + to.k * 0.1];
  const m2 = [c1[0] - 0.115 * to.k, c1[1] + 0.075 * to.k];
  let v = [1.5, 1];
  let m1 = c0;
  let T = 0.4;
  for (let i = 0; i < 8; i++) { // Absprungpunkt und Tempo hängen voneinander ab: ein paar Runden genügen
    m1 = [c0[0] + (v[0] * PUSH) / 2, c0[1] + (v[1] * PUSH) / 2];
    const top = Math.max(m1[1], m2[1]) + apex;
    T = Math.sqrt((2 * (top - m1[1])) / G) + Math.sqrt((2 * (top - m2[1])) / G);
    v = [(m2[0] - m1[0]) / T, (m2[1] - m1[1]) / T + (G * T) / 2];
  }
  return { D, T, v, c0, m1, m2, c1, v2: [v[0], v[1] - G * T], at: (t) => [m1[0] + v[0] * t, m1[1] + v[1] * t - (G * t * t) / 2] };
}
const hermite = (a, va, b, vb, T, t) => {
  const u = clamp(t / T);
  const u2 = u * u;
  const u3 = u2 * u;
  return a * (2 * u3 - 3 * u2 + 1) + va * T * (u3 - 2 * u2 + u) + b * (3 * u2 - 2 * u3) + vb * T * (u3 - u2);
};

function hopPhase(from, to, apex, load, next) {
  const A = arc(from, to, apex);
  const yaw = from.yaw;
  const dir = [Math.sin(yaw), Math.cos(yaw)];
  const T = load + PUSH + A.T + LAND + (next ? 0 : 0.2);
  const tPush = load;
  const tAir = load + PUSH;
  const tLand = tAir + A.T;
  const up = clamp(Math.atan2(A.v[1], A.v[0]) * 0.8 + 0.06, 0.05, 0.95);
  const down = clamp(Math.atan2(A.v2[1], A.v2[0]) * 0.55, -0.72, -0.1);
  const plants = [stance(from), stance({ ...to, yaw })];
  const drop = clamp((from.p[1] - to.p[1]) * 1.2, 0, 0.5);
  function body(t) {
    const k = mix(from.k, to.k, smooth((t - tAir) / A.T));
    let s;
    let y;
    let pitch;
    let arch;
    if (t < tPush) { // Gewicht nach hinten und unten
      const u = smooth(t / load);
      s = from.k * mix(READY[1], CROUCH[1], u);
      y = from.p[1] + from.k * mix(READY[0], CROUCH[0], u);
      pitch = mix(0.06, 0.17, u);
      arch = mix(0.18, 0.34, u);
    } else if (t < tAir) { // gleichmässig beschleunigt bis zur Absprunggeschwindigkeit
      const u = (t - tPush) / PUSH;
      s = mix(A.c0[0], A.m1[0], u * u);
      y = mix(A.c0[1], A.m1[1], u * u);
      pitch = mix(0.17, up, smooth(u * 0.9));
      arch = mix(0.34, -0.2, u);
    } else if (t < tLand) {
      const u = (t - tAir) / A.T;
      [s, y] = A.at(t - tAir);
      pitch = mix(mix(0.17, up, smooth(0.9)), down, smooth(u));
      arch = mix(-0.2, 0.3, smooth((u - 0.35) / 0.65)) ;
    } else {
      const u = clamp((t - tLand) / LAND);
      s = hermite(A.m2[0], A.v2[0] * 0.62, A.c1[0], 0, LAND, t - tLand);
      y = hermite(A.m2[1], A.v2[1] * 0.45, A.c1[1], 0, LAND, t - tLand);
      pitch = mix(down, 0.1, smooth(u * 1.1));
      arch = mix(0.3, 0.36, u);
      if (!next) { // aufrichten
        const r = smooth((t - tLand - LAND) / 0.2);
        s = mix(s, A.D + to.k * READY[1], r);
        y = mix(y, to.p[1] + to.k * READY[0], r);
        pitch = mix(pitch, 0.06, r);
        arch = mix(arch, 0.18, r);
      }
    }
    return { k, pitch, arch, m: [from.p[0] + dir[0] * s, y, from.p[2] + dir[1] * s] };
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
  const yawAt = (t) => from.yaw + d * smooth(t / T);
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
        if (j === n && n % 2 !== PAIR[i]) was = n - 1;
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

// ---------- Gehen: jede Pfote steht zwei Drittel der Zeit fest auf ihrem Platz ----------
const STRIDE = 0.17;
const BEAT = [0.25, 0.75, 0, 0.5]; // Reihenfolge der Pfoten: hinten links, vorn links, hinten rechts, vorn rechts
function walkPhase(from, to, speed = 0.34) {
  const D = Math.hypot(to.p[0] - from.p[0], to.p[2] - from.p[2]);
  const yaw = from.yaw;
  const cyc = (STRIDE * from.k) / speed;
  const SWING = 0.34;
  const run = D / speed;
  const T = run + cyc * 0.55;
  const go = (t) => clamp((t - 0.05) / run) * D; // Weg des Rumpfs
  const at = (s) => ({ ...from, p: mix3(from.p, to.p, D ? clamp(s / D) : 1) });
  const spread = (s) => { const q = smooth((s - (D - STRIDE * 0.8)) / (STRIDE * 0.8)); return Object.fromEntries(Object.keys(SIT).map((x) => [x, mix(WALK[x], SIT[x], q)])); };
  // n-ter Stand einer Pfote: dort, wo der Rumpf in der Mitte der Standzeit ist
  const plant = (i, n) => { const s = clamp(go((n + BEAT[i] + SWING + (1 - SWING) / 2) * cyc), 0, D); return stance(at(s), spread(s))[i]; };
  return {
    T,
    end: 'ready',
    from: WALK,
    sample(t) {
      const s = go(t);
      const o = at(s);
      const q = smooth((s - D * 0.55) / (D * 0.45));
      const feet = PAWS.map((_, i) => {
        const ph = t / cyc - BEAT[i];
        const n = Math.floor(ph);
        const u = ph - n;
        const a = plant(i, n - 1);
        const b = plant(i, n);
        if (u >= SWING) return { p: b, tip: 0, down: true };
        const p = mix3(a, b, smooth(u / SWING));
        const far = Math.hypot(b[0] - a[0], b[2] - a[2]);
        const lift = Math.sin((Math.PI * u) / SWING);
        p[1] += lift * Math.min(0.026 * from.k, far * 0.4);
        return { p, tip: lift * 0.5 * clamp(far * 12), down: far < 1e-5 };
      });
      const bob = Math.cos((t / cyc) * Math.PI * 4) * 0.0025 * (1 - q);
      return {
        k: from.k, yaw, m: place(o.p, yaw, from.k, [0, mix(STAND[0], READY[0], q) + bob, mix(STAND[1], READY[1], q)]),
        pitch: mix(0.0, 0.06, q), arch: mix(0.04, 0.18, q), w: 1, feet, head: 0, neck: mix(-0.12, 0, q), tail: { base: mix(1.0, 0.75, q), curl: -0.12, sway: Math.sin((t / cyc) * Math.PI * 2) * 0.1 },
      };
    },
  };
}

// ---------- Zeitplan ----------
/**
 * start { p, yaw, k }, steps [{ type: 'hop', to: {p, k}, apex } | { type: 'turn', yaw } | { type: 'walk', to: {p} }]
 * stand: Hope steht schon (kommt aus dem Bild gelaufen), kein Aufstehen am Anfang
 * Ergebnis { T, sample(t), marks: [{ t, type: 'leave' | 'land', i }], end: { p, yaw, k } }
 */
export function buildMoves(start, steps, { stand = false } = {}) {
  const parts = [];
  const marks = [];
  let at = { ...start };
  let t = 0;
  let low = false;
  const add = (ph) => { parts.push({ t0: t, ...ph }); t += ph.T; low = ph.end === 'crouch'; };
  const still = (T, w0, w1) => { // sitzen ↔ bereit: Pfoten bleiben, der Rumpf hebt oder senkt sich
    const o = { ...at };
    const feet = stance(o).map((p) => ({ p, tip: 0, down: true }));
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
    turnTo(yawTo(at.p, s.to.p));
    const to = { p: s.to.p, yaw: at.yaw, k: s.to.k ?? at.k };
    if (s.type === 'walk') add(walkPhase(at, to, s.speed));
    else {
      const next = steps[i + 1]?.type === 'hop';
      const t0 = t;
      const ph = hopPhase(at, to, s.apex ?? 0.12, low ? 0.1 : 0.22, next);
      add(ph);
      marks.push({ t: t0 + ph.leave, type: 'leave', i }, { t: t0 + ph.land, type: 'land', i });
    }
    at = to;
  });
  still(0.38, 1, 0);
  const last = parts.at(-1);
  // Übergänge zwischen den Teilen weich machen: Haltung (nicht die Pfoten) über 70 ms überblenden
  const SOFT = 0.07;
  function sample(time) {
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
    for (const key of ['pitch', 'arch', 'head', 'neck', 'headYaw']) r[key] = (r[key] ?? 0) + ((e[key] ?? 0) - (n[key] ?? 0)) * f;
    r.m = r.m.map((v, i) => v + (e.m[i] - n.m[i]) * f);
    r.tail = Object.fromEntries(Object.keys(r.tail).map((key) => [key, r.tail[key] + (e.tail[key] - n.tail[key]) * f]));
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
