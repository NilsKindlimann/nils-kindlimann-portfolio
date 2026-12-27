import test from 'node:test';
import assert from 'node:assert/strict';
import { createSwivel, seatWeight, seatFov, wrap, SWIVEL } from '../src/swivel.js';
import { deskFree } from '../src/story-clock.js';

const D = Math.PI / 180;
const H = 1 / 60;
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} ≠ ${b}`);
const run = (s, sec) => { for (let i = 0; i < sec / H; i++) s.tick(H); };
/** ziehen: grad pro Bild, n Bilder */
const drag = (s, deg, n, idle = 0) => { s.grab(); for (let i = 0; i < n; i++) s.pull(deg * D, 0, H); s.release(idle); };

test('Gewicht: vor dem Tisch genau 0, ganz abgewandt 1, ohne Knick und symmetrisch', () => {
  assert.equal(seatWeight(0), 0);
  assert.equal(seatWeight(Math.PI), 1);
  near(seatWeight(Math.PI * 2), 0);
  near(seatWeight(0.5), seatWeight(-0.5));
  assert.ok(seatWeight(1 * D) < 1e-4);
  let last = 0;
  for (let a = 1; a <= 180; a++) { const w = seatWeight(a * D); assert.ok(w >= last && w - last < 0.03); last = w; }
});

test('Bildwinkel im Stuhl: rund 78° breit, nie Fischauge', () => {
  for (const a of [1, 4 / 3, 16 / 10, 16 / 9, 21 / 9]) {
    const v = seatFov(a);
    const h = 2 * Math.atan(Math.tan((v * D) / 2) * a) / D;
    assert.ok(v >= 36 && v <= 58 && h <= 80, `${a}: ${v} / ${h}`);
  }
});

test('Schwung: läuft weiter, wird langsamer und steht ganz still', () => {
  const s = createSwivel();
  drag(s, 1.5, 20);
  const at = s.yaw;
  let prev = Infinity;
  let y = s.yaw;
  for (let i = 0; i < 600 && s.moving; i++) { s.tick(H); const d = wrap(s.yaw - y); assert.ok(d >= 0 && d <= prev + 1e-9); prev = d; y = s.yaw; }
  assert.ok(!s.moving);
  assert.ok(wrap(s.yaw - at) > 20 * D && wrap(s.yaw - at) < 70 * D, `${wrap(s.yaw - at) / D}`);
});

test('kein Schwung: vor dem Loslassen angehalten, oder Bewegung reduzieren', () => {
  const a = createSwivel();
  drag(a, 1.5, 20, 0.2);
  assert.ok(!a.moving);
  const b = createSwivel({ calm: () => true });
  drag(b, 1.5, 20);
  assert.ok(!b.moving);
  b.step(1);
  run(b, 0.4);
  assert.ok(!b.moving);
});

test('Tasten: 60° pro Druck, mehrmals drücken zählt, sechsmal ist wieder genau vor dem Tisch', () => {
  const s = createSwivel();
  s.step(1);
  run(s, 3);
  near(s.yaw, 60 * D);
  s.step(1); s.step(1);
  run(s, 3);
  near(Math.abs(s.yaw), 180 * D);
  s.step(1); s.step(1); s.step(1);
  assert.ok(!s.turned); // Ziel ist der Tisch
  run(s, 3);
  assert.equal(s.yaw, 0);
  assert.equal(s.pitch, 0);
});

test('Tasten nach freiem Ziehen: nie ein Mini-Schritt', () => {
  for (const deg of [50, 59, 61, 23, -23, -119]) for (const dir of [1, -1]) {
    const s = createSwivel();
    s.grab(); s.pull(deg * D, 0, H); s.release(1);
    s.step(dir);
    let sum = 0;
    let y = s.yaw;
    for (let i = 0; i < 200; i++) { s.tick(H); sum += wrap(s.yaw - y); y = s.yaw; }
    assert.ok(Math.sign(sum) === dir && Math.abs(sum) >= 19 * D && Math.abs(sum) <= 81 * D, `${deg} ${dir}: ${sum / D}`);
  }
});

test('zurück zum Tisch: auf dem kurzen Weg, genau auf null, ohne Tempo-Sprung', () => {
  for (const deg of [170, 190, -100, 45]) {
    const s = createSwivel();
    s.grab(); s.pull(deg * D, 0.2, H); s.release(1);
    s.home();
    let way = 0;
    let y = s.yaw;
    let speed = 0;
    for (let i = 0; i < 200; i++) { s.tick(H); const d = wrap(s.yaw - y); assert.ok(Math.abs(d - speed) < 1.2 * D, 'Ruck'); speed = d; way += Math.abs(d); y = s.yaw; }
    near(way, Math.abs(wrap(deg * D)), 1e-6);
    assert.equal(s.yaw, 0);
    assert.equal(s.pitch, 0);
    assert.ok(!s.moving && !s.turned);
  }
});

test('zurück aus dem Schwung: das Tempo geht stetig über', () => {
  const s = createSwivel();
  drag(s, 2, 20);
  s.tick(H);
  const y0 = s.yaw;
  s.tick(H);
  const v = wrap(s.yaw - y0);
  const y1 = s.yaw;
  s.home();
  s.tick(H);
  near(wrap(s.yaw - y1), v, 0.25 * D);
});

test('rastet vor dem Tisch ein, aber nicht während das Trackpad noch rollt', () => {
  const s = createSwivel();
  s.roll(6 * D);
  run(s, 0.2);
  near(s.yaw, 6 * D);
  run(s, 2);
  assert.equal(s.yaw, 0);
  s.roll(40 * D);
  run(s, 2);
  near(s.yaw, 40 * D);
});

test('Nicken bleibt begrenzt, auch mit Schwung', () => {
  const s = createSwivel();
  s.grab();
  for (let i = 0; i < 60; i++) s.pull(0, 0.05, H);
  s.release();
  run(s, 2);
  near(s.pitch, SWIVEL.pitch);
});

test('eine Szene wartet, solange der Stuhl dreht', () => {
  assert.equal(deskFree({}), true);
  assert.equal(deskFree({ turn: true }), false);
});
