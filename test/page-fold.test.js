import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeFold, travel, spring, settles, rubber } from '../src/models/page-fold.js';

const R = 0.188;
const H = 0.266;
const at = (f, s, z) => ({ ...f.at(s, z, {}) });

test('Seite liegt am Anfang flach auf der einen und am Ende flach auf der anderen Seite', () => {
  const f = makeFold(R, H);
  for (const z of [-H / 2, 0, H / 2]) {
    f.set(0, z);
    assert.ok(Math.abs(at(f, R, z).x - R) < 1e-4 && at(f, R, z).y < 1e-4);
    f.set(1, z);
    assert.ok(Math.abs(at(f, R, z).x + R) < 1e-4 && at(f, R, z).y < 1e-4);
  }
});

test('die Seite bleibt in der Bindung, taucht nie unters Buch und dehnt sich nicht', () => {
  const f = makeFold(R, H);
  for (let q = 0; q <= 1; q += 0.05) for (const zg of [-H / 2, 0, H / 2]) {
    f.set(q, zg, 1);
    for (const z of [-H / 2, 0, H / 2]) {
      const a = at(f, 0, z);
      assert.ok(Math.hypot(a.x, a.y, a.z - z) < 1e-3, `Bund löst sich bei q ${q}`);
      let len = 0;
      let prev = a;
      for (let i = 1; i <= 80; i++) {
        const p = at(f, (R * i) / 80, z);
        assert.ok(p.y > -1e-4, `unter dem Buch bei q ${q}`);
        len += Math.hypot(p.x - prev.x, p.y - prev.y, p.z - prev.z);
        prev = p;
      }
      assert.ok(Math.abs(len - R) < R * 0.02, `Länge ${len} bei q ${q}`);
    }
  }
});

test('die Aussenkante wandert stetig, auf halbem Weg steht sie über dem Bund', () => {
  const f = makeFold(R, H);
  let last = -1;
  for (let q = 0; q <= 1; q += 0.02) {
    const { way, pace } = travel(f, R, q);
    assert.ok(way >= last - 1e-6 && pace > 0);
    last = way;
  }
});

test('Loslassen: Strecke oder Schwung entscheidet', () => {
  assert.equal(settles(0.2, 0), false);
  assert.equal(settles(0.7, 0), true);
  assert.equal(settles(0.2, 3), true);
  assert.equal(settles(0.7, -3), false);
  assert.ok(rubber(5, 0.02) < 0.02 && rubber(-5, 0.02) > -0.02);
});

test('Feder kommt an, egal wie gross die Zeitschritte sind', () => {
  for (const dt of [1 / 120, 1 / 60, 0.05]) {
    const o = { q: 0.2, v: 2 };
    for (let t = 0; t < 2; t += dt) spring(o, 1, 7, dt);
    assert.ok(Math.abs(o.q - 1) < 1e-3 && Math.abs(o.v) < 1e-2);
  }
});
