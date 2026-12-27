import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arc, buildMoves, planRoute, roomAt, clearApex, stance, yawTo } from '../src/hope-moves.js';
import { solve, twoBone } from '../src/hope-rig.js';

const dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
const shelf = { p: [0.97, 0.45, -0.72], yaw: -Math.PI / 2, k: 0.72 };
const mat = { p: [-0.87, 0.002, 0.11], k: 1 };
const area = { min: [-0.96, -0.43], max: [0.96, 0.43] };
const boxes = [
  { min: [0.01, 0.01, -0.43], max: [0.63, 0.49, -0.27] }, // Monitor
  { min: [-0.68, 0.02, -0.28], max: [-0.31, 0.25, 0.04] }, // MacBook
  { min: [-0.32, 0, 0.05], max: [-0.2, 0.01, 0.23] }, // iPhone
  { min: [0.52, 0, 0.09], max: [0.8, 0.08, 0.41] }, // Skizzenbücher
  { min: [0.29, 0, 0.23], max: [0.35, 0.135, 0.3] }, // Stifte
  { min: [0.11, 0.01, -0.14], max: [0.53, 0.024, -0.03] }, // Tastatur
];
const route = () => planRoute({ from: shelf, to: mat, boxes, area, leave: { yaw: 0, max: 0.95 } });

test('Weg nach Hause: jeder Sprung ist machbar, landet frei und fliegt über alles hinweg', () => {
  const hops = route();
  assert.ok(hops.length >= 2, 'kein Riesensatz vom Regal auf die Matte');
  let at = shelf;
  for (const h of hops) {
    const d = Math.hypot(h.to.p[0] - at.p[0], h.to.p[2] - at.p[2]);
    assert.ok(d < 1, `Weite ${d}`);
    if (h !== hops.at(-1)) assert.notEqual(roomAt(h.to.p[0], h.to.p[2], h.to.k, boxes), null, 'Landeplatz ist frei');
    const A = arc(at, h.to, h.apex);
    for (let i = 0; i <= 40; i++) {
      const [s, y] = A.at((A.T * i) / 40);
      const x = at.p[0] + ((h.to.p[0] - at.p[0]) / d) * s;
      const z = at.p[2] + ((h.to.p[2] - at.p[2]) / d) * s;
      assert.ok(!boxes.some((b) => x > b.min[0] && x < b.max[0] && z > b.min[2] && z < b.max[2] && y - 0.1 * h.to.k < b.max[1]), 'fliegt durch einen Gegenstand');
    }
    at = h.to;
  }
  assert.deepEqual(hops.at(-1).to.p, mat.p);
});

test('steht der Tisch voll, meldet die Planung das', () => {
  assert.equal(planRoute({ from: shelf, to: mat, boxes: [{ min: [-2, 0, -2], max: [2, 2, 2] }], area }), null);
  assert.equal(clearApex({ p: [0, 0, 0], k: 1 }, { p: [0.8, 0, 0], k: 1 }, [{ min: [0.3, 0, -0.1], max: [0.5, 1, 0.1] }]), null);
});

test('stehende Pfoten rutschen nie, nichts springt, Anfang und Ende stimmen', () => {
  const plan = buildMoves(shelf, [...route(), { type: 'turn', yaw: 0 }]);
  assert.ok(plan.T < 5, `Dauer ${plan.T}`);
  const dt = 1 / 120;
  let was = plan.sample(0);
  assert.equal(was.w, 0);
  for (let t = dt; t <= plan.T; t += dt) {
    const s = plan.sample(t);
    assert.ok(dist(s.m, was.m) < 4.5 * dt, `Rumpf springt bei ${t.toFixed(2)} s`);
    assert.ok(Math.abs(s.pitch - was.pitch) < 0.16, `Neigung springt bei ${t.toFixed(2)} s`);
    s.feet.forEach((f, i) => {
      if (f.down && was.feet[i].down) assert.ok(dist(f.p, was.feet[i].p) < 1e-6, `Pfote ${i} rutscht bei ${t.toFixed(2)} s`);
      else assert.ok(dist(f.p, was.feet[i].p) < 0.09, `Pfote ${i} springt bei ${t.toFixed(2)} s`);
    });
    was = s;
  }
  const end = plan.sample(plan.T);
  assert.ok(end.w < 1e-6);
  stance({ ...mat, yaw: 0 }).forEach((p, i) => assert.ok(dist(p, end.feet[i].p) < 1e-6));
});

test('Vorderpfoten landen zuerst, geflogen wird in Blickrichtung', () => {
  const plan = buildMoves({ p: [0, 0, 0], yaw: 0, k: 1 }, [{ type: 'hop', to: { p: [0.7, 0, 0.2] }, apex: 0.12 }]);
  const leave = plan.marks.find((m) => m.type === 'leave').t;
  const land = plan.marks.find((m) => m.type === 'land').t;
  const touch = [0, 1, 2, 3].map((i) => { let t = (leave + land) / 2; while (!plan.sample(t).feet[i].down) t += 0.002; return t; });
  assert.ok(Math.max(touch[0], touch[1]) < Math.min(touch[2], touch[3]));
  assert.ok(Math.abs(plan.sample(leave).yaw - yawTo([0, 0, 0], [0.7, 0, 0.2])) < 1e-9);
  const mid = plan.sample((leave + land) / 2);
  assert.ok(mid.air && mid.feet.every((f) => f.p[1] > 0.02), 'Beine sind angezogen');
});

test('Gehen: Pfoten stehen fest und enden im Sitz', () => {
  const plan = buildMoves({ p: [0.36, 0, 0], yaw: -Math.PI / 2, k: 0.72 }, [{ type: 'walk', to: { p: [0, 0, 0] } }], { stand: true });
  let was = plan.sample(0);
  for (let t = 1 / 120; t <= plan.T; t += 1 / 120) {
    const s = plan.sample(t);
    assert.ok(s.feet.filter((f) => f.down).length >= 2, 'mindestens zwei Pfoten tragen');
    s.feet.forEach((f, i) => { if (f.down && was.feet[i].down) assert.ok(dist(f.p, was.feet[i].p) < 1e-6, `Pfote ${i} rutscht bei ${t.toFixed(2)} s`); });
    was = s;
  }
});

test('Beine: Zweiglied erreicht das Ziel, Zehen stehen genau auf ihrem Platz', () => {
  const { knee, end } = twoBone([0, 0], [-0.12, 0.03], 0.08, 0.08, 1);
  assert.ok(Math.abs(Math.hypot(...knee) - 0.08) < 1e-9);
  assert.ok(Math.hypot(end[0] + 0.12, end[1] - 0.03) < 1e-9);
  // Gelenke der Grundhaltung (aus dem Modell, in Metern)
  const S = 0.26;
  const raw = { spine: [0, 0.253, -0.368], spine001: [0, 0.172, -0.129], spine002: [0, 0.162, 0.036], spine003: [0, 0.172, 0.259], spine004: [0, 0.218, 0.515], spine005: [0, 0.281, 0.623], spine006: [0, 0.344, 0.738], tail001: [0, 0.239, -0.523], tail002: [0, 0.124, -0.622], tail003: [0, -0.006, -0.669], tail004: [0, -0.16, -0.766], tail005: [0, -0.256, -0.868], tail006: [0, -0.326, -0.998] };
  for (const [s, x] of [['L', 1], ['R', -1]]) Object.assign(raw, { [`thigh${s}`]: [0.078 * x, 0.243, -0.311], [`shin${s}`]: [0.103 * x, -0.029, -0.245], [`foot${s}`]: [0.103 * x, -0.271, -0.414], [`r_toe${s}`]: [0.097 * x, -0.468, -0.347], [`upper_arm${s}`]: [0.084 * x, 0.078, 0.52], [`forearm${s}`]: [0.084 * x, -0.059, 0.404], [`hand${s}`]: [0.09 * x, -0.421, 0.445], [`f_toe${s}`]: [0.09 * x, -0.476, 0.477] });
  const bind = Object.fromEntries(Object.entries(raw).map(([n, [x, y, z]]) => [n, [x * S, (y + 0.496) * S, z * S]]));
  const plan = buildMoves(shelf, [...route(), { type: 'turn', yaw: 0 }]);
  for (let t = 0.25; t < plan.T - 0.4; t += 0.02) {
    const s = plan.sample(t);
    const c = Math.cos(s.yaw);
    const n = Math.sin(s.yaw);
    const paws = s.feet.map((f, i) => { const [x, y, z] = f.p.map((v, k) => (v - s.m[k]) / s.k); return { p: [x * c - z * n, y + bind[i < 2 ? 'f_toeL' : 'r_toeL'][1], z * c + x * n], tip: f.tip }; });
    const j = solve(bind, { ...s, paws });
    ['f_toeL', 'f_toeR', 'r_toeL', 'r_toeR'].forEach((name, i) => { if (s.feet[i].down) assert.ok(dist(j[name].p, paws[i].p) < 0.002, `${name} hebt bei ${t.toFixed(2)} s ab`); });
  }
});
