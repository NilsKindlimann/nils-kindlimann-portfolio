import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildMoves } from '../src/hope-moves.js';
import { PLACES, LEAF, route, ground, leanFor, clearOfFixed } from '../src/hope-ways.js';
import { tapNearest, spring, createLift } from '../src/hope-clues.js';

const MAT = { desktop: { p: [-0.874, 0.004, 0.11], k: 1, yaw: 0.35, edge: -1.07 }, handy: { p: [-0.21, 0.004, 0.15], k: 0.76, yaw: 0.35, edge: -0.625 } };
const start = (id, mat) => (id === 'mat' ? { p: mat.p, yaw: mat.yaw, k: mat.k } : { p: PLACES[id].p, yaw: PLACES[id].yaw, k: 1 });
const plan = (name, from, { wide = false, mat = MAT.desktop } = {}) => {
  const s = start(from, mat);
  return buildMoves(s, route(name, { from: [s.p[0], s.p[2]], wide, mat }), { stand: from === 'out' });
};
const WAYS = [['in', 'out', 'gap'], ['out', 'gap', 'out'], ['sill', 'gap', 'sill'], ['door', 'gap', 'door'], ['gap', 'door', 'gap'], ['desk', 'gap', 'mat'], ['desk', 'out', 'mat'], ['leap', 'mat', null]];
const all = Object.values(MAT).flatMap((mat) => [false, true].flatMap((wide) => WAYS.map(([name, from, to]) => ({ name, from, to, wide, mat, plan: plan(name, from, { wide, mat }) }))));

test('Jeder Weg endet an seinem Platz', () => {
  for (const { name, to, mat, plan: { end } } of all) {
    if (!to) { assert.ok(end.p[0] < mat.edge && end.p[1] < -0.7, 'leap: am Boden neben dem Tisch'); continue; }
    const goal = start(to, mat);
    for (const i of [0, 2]) assert.ok(Math.abs(end.p[i] - goal.p[i]) < 1e-6, `${name}: Ort`);
    if (to !== 'out') assert.ok(Math.abs(Math.sin((end.yaw - goal.yaw) / 2)) < 0.01, `${name}: Richtung`);
    assert.equal(end.k, goal.k, `${name}: Grösse`);
  }
});

test('Stehende Pfoten rutschen nie und stehen auf dem Boden unter ihnen', () => {
  for (const { name, plan: p } of all) {
    let last = null;
    for (let t = 0; t <= p.T; t += 1 / 60) {
      const s = p.sample(t);
      s.feet.forEach((f, i) => {
        const was = last?.feet[i];
        if (f.down && was?.down) assert.ok(Math.hypot(...f.p.map((x, j) => x - was.p[j])) < 5e-4, `${name}: Pfote ${i} rutscht bei ${t.toFixed(2)} s`);
        if (f.down && f.p[1] < -0.2) assert.ok(Math.abs(f.p[1] - ground(f.p[0])) < 0.013, `${name}: Pfote ${i} schwebt bei ${t.toFixed(2)} s`);
      });
      last = s;
    }
  }
});

test('Durch den Spalt: der Flügel gibt höchstens bis 18° nach, der feste bleibt frei', () => {
  for (const [name, from] of [['in', 'out'], ['out', 'gap'], ['desk', 'out']]) {
    const p = plan(name, from);
    let need = 0;
    let free = Infinity;
    for (let t = 0; t <= p.T; t += 1 / 60) {
      const s = p.sample(t);
      if (s.m[0] > -4.4) break; // vorbei
      need = Math.max(need, leanFor(s));
      free = Math.min(free, clearOfFixed(s));
    }
    assert.ok(need > LEAF.rest && need <= LEAF.give, `${name}: ${need.toFixed(1)}°`);
    assert.ok(free > 0.06, `${name}: ${(free * 100).toFixed(1)} cm`);
  }
});

test('Auf der Schwelle: Vorderpfoten auf dem Stein, Hinterpfoten auf dem Holz', () => {
  const p = plan('sill', 'gap');
  const { feet } = p.sample(p.T);
  const [hl, vl, hr, vr] = feet.map((f) => f.p[1]);
  const [low, high] = [ground(0), ground(-4.85)];
  assert.deepEqual([hl, vl, hr, vr].sort((a, b) => a - b), [low, low, high, high]);
});

test('Tür → Tisch: rund 0.6 m/s, sieben bis zehn Sekunden mit dem Sprung', () => {
  const p = plan('desk', 'gap');
  assert.ok(p.T > 7 && p.T < 10, `${p.T}`);
  assert.deepEqual(p.marks.map((m) => m.type), ['leave', 'land']);
  let v = 0;
  for (let t = 1.5; t < p.marks[0].t - 1.5; t += 0.05) { const [a, b] = [p.sample(t).m, p.sample(t + 0.05).m]; v = Math.max(v, Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.05); }
  assert.ok(v > 0.5 && v < 0.75, `${v}`);
});

test('Unbekannter Weg fällt auf', () => assert.throws(() => route('dach', { from: [0, 0] })));

test('Antippen: das nächste kleine Ding, nichts hinter der Kamera', () => {
  const cam = new THREE.PerspectiveCamera(40, 1, 0.01, 10);
  cam.updateMatrixWorld();
  const size = { w: 400, h: 400 };
  const a = { p: new THREE.Vector3(0, 0, -1), r: 0.02 };
  const b = { p: new THREE.Vector3(0.1, 0, -1), r: 0.02 };
  const c = { p: new THREE.Vector3(0, 0, 1), r: 0.02 };
  assert.equal(tapNearest([a, b, c], cam, 203, 200, 14, size), a);
  assert.equal(tapNearest([a, b, c], cam, 255, 200, 14, size), b);
  assert.equal(tapNearest([a, b, c], cam, 20, 20, 14, size), null);
  assert.equal(tapNearest([c], cam, 200, 200, 14, size), null);
});

test('Hochheben und Zurücklegen: das Ding liegt danach genau, wo es lag', () => {
  const camera = new THREE.PerspectiveCamera(40, 1, 0.01, 10);
  const g = new THREE.Group();
  g.position.set(0.2, 0, -0.6);
  const lift = createLift({ camera });
  lift.up(g);
  for (let i = 0; i < 120; i++) lift.tick(1 / 60);
  assert.equal(lift.held, g);
  assert.ok(Math.abs(g.position.x) < 0.01);
  lift.putBack();
  for (let i = 0; i < 200; i++) lift.tick(1 / 60);
  assert.deepEqual(g.position.toArray(), [0.2, 0, -0.6]);
  assert.equal(lift.held, null);
  const s = spring(0); s.to = 1; for (let i = 0; i < 120; i++) s.tick(1 / 60);
  assert.ok(Math.abs(s.x - 1) < 0.01);
});
