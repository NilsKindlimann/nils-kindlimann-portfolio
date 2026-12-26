// Spiele auf dem Monitor: Regeln von Snake und Rechnung von Easy Ease
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSnake, autopilot, DIRS } from '../src/games/snake-core.js';
import { ease, rate, makeRounds, limit, ROUNDS } from '../src/games/ease-core.js';

const make = (o = {}) => createSnake({ cols: 12, rows: 8, rand: () => 0.99, ...o });

test('Snake: frisst, wächst um ein Feld und zählt', () => {
  const s = make();
  const n = s.cells.length;
  s.food = { x: s.cells[0].x + 1, y: s.cells[0].y };
  assert.equal(s.step(), 'eat');
  assert.equal(s.score, 1);
  assert.equal(s.cells.length, n + 1);
  assert.equal(s.step(), 'move');
  assert.equal(s.cells.length, n + 1);
});

test('Snake: goldener Keyframe zählt drei und verschwindet nach einer Weile', () => {
  const s = make();
  s.bonus = { x: s.cells[0].x + 1, y: s.cells[0].y, left: 9, total: 9 };
  assert.equal(s.step(), 'bonus');
  assert.equal(s.score, 3);
  s.bonus = { x: 0, y: 0, left: 1, total: 9 };
  s.step();
  assert.equal(s.bonus, null);
});

test('Snake: merkt zwei Kurven vor, aber nie die Gegenrichtung', () => {
  const s = make();
  assert.equal(s.turn(DIRS.left), false);
  assert.equal(s.turn(DIRS.up), true);
  assert.equal(s.turn(DIRS.down), false);
  assert.equal(s.turn(DIRS.left), true);
  assert.equal(s.turn(DIRS.down), false);
  s.step();
  s.step();
  assert.equal(s.dir, DIRS.left);
});

test('Snake: Wand beendet das Spiel, der eigene Schwanz macht Platz', () => {
  const s = make();
  s.food = { x: 0, y: 0 };
  let r;
  for (let i = 0; i < 20 && r !== 'dead'; i++) r = s.step();
  assert.equal(r, 'dead');
  assert.equal(s.alive, false);
  const k = make();
  k.food = { x: 0, y: 0 };
  k.cells = [{ x: 5, y: 5 }, { x: 5, y: 6 }, { x: 6, y: 6 }, { x: 6, y: 5 }]; // Kreis aus vier Feldern
  k.dir = DIRS.up;
  k.turn(DIRS.right);
  assert.equal(k.step(), 'move');
});

test('Snake: Autopilot kommt an Futter', () => {
  let seed = 7;
  const s = make({ rand: () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646 });
  for (let i = 0; i < 400 && s.score < 8; i++) { s.turn(autopilot(s)); s.step(); }
  assert.ok(s.score >= 8);
});

test('Easy Ease: Kurve wie in CSS, gleiche Kurve gibt 100 Punkte', () => {
  assert.ok(Math.abs(ease([0.25, 0.25, 0.75, 0.75], 0.3) - 0.3) < 1e-3);
  assert.ok(Math.abs(ease([0.42, 0, 0.58, 1], 0.5) - 0.5) < 1e-3);
  assert.ok(ease([0.34, 1.42, 0.64, 1], 0.6) > 1);
  const c = [0.42, 0, 0.58, 1];
  assert.equal(rate(c, c), 100);
  assert.ok(rate(c, [0.44, 0.02, 0.58, 1]) > 90);
  assert.ok(rate(c, [0, 1, 0.1, 1]) < 30);
  const r = makeRounds();
  assert.equal(r.length, ROUNDS);
  for (const { curve } of r) assert.deepEqual(curve, limit(curve));
});
