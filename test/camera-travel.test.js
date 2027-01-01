// Fahrten der Kamera: Verlauf und Umwege (src/film-camera.js)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { travel, bow, blocked } from '../src/film-camera.js';

test('Verlauf: beginnt und endet genau, holt aus, schwingt über, der Blick geht voraus', () => {
  assert.deepEqual(travel(0), { body: 0, gaze: 0 });
  assert.ok(Math.abs(travel(1).body - 1) < 1e-9 && travel(1).gaze === 1);
  const all = Array.from({ length: 101 }, (_, i) => travel(i / 100));
  assert.ok(Math.min(...all.map((x) => x.body)) < -0.005);
  assert.ok(Math.max(...all.map((x) => x.body)) > 1.005 && Math.max(...all.map((x) => x.body)) < 1.03);
  assert.ok(travel(0.4).gaze > travel(0.4).body + 0.1);
  for (let i = 1; i < 101; i++) assert.ok(Math.abs(all[i].body - all[i - 1].body) < 0.03, 'kein Sprung');
});

test('Bogen: fährt um einen Kasten herum, ohne Hindernis nur ein Hauch', () => {
  const [a, b] = [[0, 0.45, 1.16], [0.008, 0.043, 0.312]];
  const cat = { min: [-0.15, 0, 0.55], max: [0.15, 0.3, 0.85] };
  const path = (arc) => Array.from({ length: 41 }, (_, i) => { const k = 0.05 + i * 0.0225; return a.map((v, j) => v + (b[j] - v) * k + arc[j] * 4 * k * (1 - k)); });
  assert.ok(blocked(path([0, 0, 0]), [cat]) > 0);
  assert.equal(blocked(path(bow(a, b, [cat])), [cat], 0.02), 0);
  assert.ok(Math.hypot(...bow(a, b)) < 0.05);
});
